import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_MODELS = new Set(['gemini-helium', 'gemini-3.5-flash-lite']);
const ALLOWED_THINKING_LEVELS = new Set(['minimal', 'low', 'medium', 'high']);
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

const MAX_HISTORY_MESSAGES = 40;
const MAX_IMAGE_BASE64_LEN = 6_000_000; // ~4.5 MB raw image
const MAX_TEXT_ATTACHMENT_LEN = 220_000;
const MAX_SYSTEM_INSTRUCTION_LEN = 4_000;

interface IncomingAttachment {
  name?: string;
  mimeType?: string;
  kind?: 'image' | 'text';
  data?: string;
}

interface IncomingMessage {
  role?: 'user' | 'assistant';
  content?: string;
  attachments?: IncomingAttachment[];
}

interface ChatStreamBody {
  messages?: IncomingMessage[];
  model?: string;
  thinkingLevel?: string;
  systemInstruction?: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada environment server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function stripDataUrlPrefix(value: string): string {
  const idx = value.indexOf(',');
  if (value.startsWith('data:') && idx !== -1) {
    return value.slice(idx + 1);
  }
  return value;
}

function mapApiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|502|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;

  if (raw.includes('GEMINI_API_KEY belum dikonfigurasi')) {
    return {
      status: 500,
      message: 'Kunci API Gemini belum tersedia di server. Silakan periksa panel Settings > Secrets.',
    };
  }
  if (status === 403 || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Akses Gemini API ditolak atau kunci API tidak valid. Periksa kunci API di panel Settings > Secrets.',
    };
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Batas kuota Gemini API sementara tercapai. Tunggu beberapa saat atau gunakan kunci API dengan kuota lebih tinggi.',
    };
  }
  if (status === 404 || raw.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: 'Model Gemini yang dipilih tidak ditemukan. Coba beralih ke gemini-helium.',
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: raw.length > 300 ? `${raw.slice(0, 300)}...` : raw,
  };
}

function buildInteractionInput(messages: IncomingMessage[]) {
  const trimmed = messages.slice(-MAX_HISTORY_MESSAGES);
  const steps: Array<Record<string, unknown>> = [];

  for (const msg of trimmed) {
    const textContent = typeof msg.content === 'string' ? msg.content.trim() : '';
    const attachments = Array.isArray(msg.attachments) ? msg.attachments.slice(0, 6) : [];

    if (msg.role === 'assistant') {
      if (textContent) {
        steps.push({
          type: 'model_output',
          content: [{ type: 'text', text: textContent }],
        });
      }
      continue;
    }

    const parts: Array<Record<string, unknown>> = [];

    for (const att of attachments) {
      if (!att || typeof att.data !== 'string' || !att.data) continue;
      const safeName = (typeof att.name === 'string' ? att.name : 'lampiran').slice(0, 120);

      if (att.kind === 'image') {
        const mime = typeof att.mimeType === 'string' && ALLOWED_IMAGE_MIMES.has(att.mimeType)
          ? att.mimeType
          : 'image/png';
        const base64 = stripDataUrlPrefix(att.data);
        if (base64.length > MAX_IMAGE_BASE64_LEN) {
          throw new Error(`Ukuran gambar "${safeName}" melebihi batas maksimum 4 MB.`);
        }
        parts.push({
          type: 'image',
          mime_type: mime,
          data: base64,
        });
      } else if (att.kind === 'text') {
        const docText = att.data.slice(0, MAX_TEXT_ATTACHMENT_LEN);
        parts.push({
          type: 'text',
          text: `Lampiran berkas "${safeName}":\n\`\`\`\n${docText}\n\`\`\``,
        });
      }
    }

    if (textContent) {
      parts.push({ type: 'text', text: textContent });
    } else if (parts.length > 0) {
      parts.push({ type: 'text', text: 'Mohon analisis lampiran di atas.' });
    }

    if (parts.length > 0) {
      steps.push({
        type: 'user_input',
        content: parts,
      });
    }
  }

  return steps;
}

const app = express();
app.use(express.json({ limit: '16mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'gemini-desk' });
});

app.post('/api/chat/stream', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as ChatStreamBody;
  const messages = Array.isArray(body.messages) ? body.messages : [];

  if (messages.length === 0) {
    res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
    return;
  }

  const model = typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
    ? body.model
    : 'gemini-helium';

  const thinkingLevel = typeof body.thinkingLevel === 'string' && ALLOWED_THINKING_LEVELS.has(body.thinkingLevel)
    ? body.thinkingLevel
    : 'medium';

  const systemInstruction = typeof body.systemInstruction === 'string'
    ? body.systemInstruction.trim().slice(0, MAX_SYSTEM_INSTRUCTION_LEN)
    : '';

  let inputSteps: Array<Record<string, unknown>>;
  try {
    inputSteps = buildInteractionInput(messages);
  } catch (validationErr) {
    res.status(400).json({
      error: validationErr instanceof Error ? validationErr.message : 'Format pesan tidak valid.',
    });
    return;
  }

  if (inputSteps.length === 0) {
    res.status(400).json({ error: 'Isi pesan atau lampiran harus disediakan.' });
    return;
  }

  let ai: GoogleGenAI;
  try {
    ai = getGeminiClient();
  } catch (initErr) {
    const mapped = mapApiErrorMessage(initErr);
    res.status(mapped.status).json({ error: mapped.message });
    return;
  }

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const sendEvent = (payload: Record<string, unknown>) => {
    if (!clientClosed && !res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  try {
    const params: Record<string, unknown> = {
      model,
      input: inputSteps,
      stream: true,
      store: false,
      generation_config: {
        thinking_level: thinkingLevel,
      },
    };

    if (systemInstruction) {
      params.system_instruction = systemInstruction;
    }

    const stream = await ai.interactions.create(
      params as unknown as Parameters<typeof ai.interactions.create>[0]
    );

    let emittedAny = false;

    for await (const event of stream as AsyncIterable<Record<string, unknown>>) {
      if (clientClosed) break;

      if (event.event_type === 'step.delta') {
        const delta = event.delta as { type?: string; text?: string } | undefined;
        if (delta?.type === 'text' && typeof delta.text === 'string' && delta.text.length > 0) {
          emittedAny = true;
          sendEvent({ type: 'delta', text: delta.text });
        }
      } else if (event.event_type === 'interaction.completed') {
        const interaction = event.interaction as { output_text?: string } | undefined;
        if (!emittedAny && interaction?.output_text) {
          emittedAny = true;
          sendEvent({ type: 'delta', text: interaction.output_text });
        }
      }
    }

    sendEvent({ type: 'done' });
  } catch (err) {
    const mapped = mapApiErrorMessage(err);
    sendEvent({ type: 'error', error: mapped.message });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gemini Desk server berjalan pada http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal memulai server:', err);
  process.exit(1);
});
