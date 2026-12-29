import type { Conversation } from '../types';
import { MODEL_OPTIONS } from './constants';

function slugifyFilename(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return cleaned || 'percakapan-gemini-desk';
}

function formatDateTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString();
  }
}

export function conversationToMarkdown(conv: Conversation): string {
  const modelInfo = MODEL_OPTIONS.find((m) => m.id === conv.model);
  const lines: string[] = [
    `# ${conv.title}`,
    '',
    `- **Model**: ${modelInfo?.label ?? conv.model} (\`${conv.model}\`)`,
    `- **Tingkat Penalaran**: ${conv.thinkingLevel}`,
    `- **Dibuat**: ${formatDateTime(conv.createdAt)}`,
    `- **Diperbarui**: ${formatDateTime(conv.updatedAt)}`,
    '',
  ];

  if (conv.systemInstruction.trim()) {
    lines.push('## Instruksi Sistem', '', conv.systemInstruction.trim(), '');
  }

  lines.push('---', '');

  for (const msg of conv.messages) {
    const speaker = msg.role === 'user' ? 'Pengguna' : 'Gemini';
    lines.push(`## ${speaker} · ${formatDateTime(msg.createdAt)}`, '');

    const attachmentList =
      msg.attachmentNames && msg.attachmentNames.length > 0
        ? msg.attachmentNames
        : (msg.attachments || []).map((a) => `${a.name} (${Math.max(1, Math.round(a.size / 1024))} KB)`);

    if (attachmentList.length > 0) {
      lines.push(`*Lampiran:* ${attachmentList.join(', ')}`, '');
    }

    lines.push(msg.content || (msg.error ? `> Error: ${msg.error}` : '_(kosong)_'), '', '---', '');
  }

  return lines.join('\n');
}

export function downloadConversationMarkdown(conv: Conversation): void {
  const md = conversationToMarkdown(conv);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const datePart = new Date(conv.updatedAt).toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${datePart}-${slugifyFilename(conv.title)}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
