import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  Image as ImageIcon,
  RotateCcw,
} from 'lucide-react';
import type { ChatMessage } from '../types';
import { QUICK_PROMPTS } from '../lib/constants';
import { formatFileSize } from '../lib/attachments';
import { MarkdownRenderer } from './MarkdownRenderer';

function formatMessageTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

function CopyMessageButton({ content }: { content: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[12px] text-[#5E6068] dark:text-[#9CA0A9] hover:text-[#1F2024] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.07] transition-colors whitespace-nowrap"
      aria-label="Salin isi pesan"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-[#1C6B48] dark:text-[#8FF0A4]" />
          <span>Disalin</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" />
          <span>Salin</span>
        </>
      )}
    </button>
  );
}

interface ChatViewProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  onSelectQuickPrompt: (prompt: string) => void;
  onRetryLast: () => void;
}

export function ChatView({
  messages,
  isStreaming,
  onSelectQuickPrompt,
  onRetryLast,
}: ChatViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const shouldAutoScrollRef = useRef(true);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom < 120;
  };

  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      bottomAnchorRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
    }
  }, [messages, isStreaming]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 flex flex-col justify-center">
        <div className="max-w-2xl mx-auto w-full py-10 space-y-8">
          <div className="space-y-2.5 text-center sm:text-left">
            <h1 className="text-[clamp(1.65rem,3vw,2.25rem)] font-semibold tracking-tight text-[#1F2024] dark:text-[#F2F2F4] text-balance leading-tight">
              Siap membantu di Linux Anda.
            </h1>
            <p className="text-[15px] leading-relaxed text-[#5E6068] dark:text-[#A8ABB2] max-w-xl">
              Obrolan tersimpan secara lokal dengan dukungan Markdown penuh, lampiran gambar atau
              file kode, pintasan keyboard, dan sinkronisasi Google opsional.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => onSelectQuickPrompt(item.prompt)}
                className="text-left p-4 rounded-xl border border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-[#27272A] hover:border-[#3584E4]/50 dark:hover:border-[#62A0EA]/50 hover:bg-[#F7F9FC] dark:hover:bg-[#2C2D31] transition-colors flex flex-col gap-1 focus-visible:outline-2 focus-visible:outline-[#3584E4]"
              >
                <span className="text-[14px] font-semibold text-[#1F2024] dark:text-[#F2F2F4]">
                  {item.title}
                </span>
                <span className="text-[12.5px] text-[#5E6068] dark:text-[#A8ABB2] leading-snug">
                  {item.subtitle}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto px-4 sm:px-6"
    >
      <div className="max-w-3xl mx-auto py-6 space-y-6">
        {messages.map((msg, idx) => {
          const isUser = msg.role === 'user';
          const isLast = idx === messages.length - 1;

          if (isUser) {
            return (
              <div key={msg.id} className="flex flex-col items-end gap-1.5">
                {((msg.attachments && msg.attachments.length > 0) ||
                  (msg.attachmentNames && msg.attachmentNames.length > 0)) && (
                  <div className="flex flex-wrap justify-end gap-2 max-w-[85%]">
                    {msg.attachments && msg.attachments.length > 0
                      ? msg.attachments.map((att) =>
                          att.kind === 'image' && att.previewUrl ? (
                            <img
                              key={att.id}
                              src={att.previewUrl}
                              alt={att.name}
                              className="max-h-48 rounded-lg border border-black/[0.08] dark:border-white/[0.1] object-contain bg-white dark:bg-[#2A2A2C]"
                            />
                          ) : (
                            <div
                              key={att.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.1] bg-[#EFEFF2] dark:bg-[#2A2B2E] text-[12px] text-[#2C2E33] dark:text-[#D8DBE2]"
                            >
                              {att.kind === 'image' ? (
                                <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <FileText className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span className="truncate max-w-[180px]">{att.name}</span>
                              <span className="text-[#5E6068] dark:text-[#9CA0A9] tabular-nums">
                                {formatFileSize(att.size)}
                              </span>
                            </div>
                          )
                        )
                      : msg.attachmentNames?.map((label, i) => (
                          <div
                            key={`${msg.id}-att-${i}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-black/[0.08] dark:border-white/[0.1] bg-[#EFEFF2] dark:bg-[#2A2B2E] text-[12px] text-[#2C2E33] dark:text-[#D8DBE2]"
                          >
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[200px]">{label}</span>
                          </div>
                        ))}
                  </div>
                )}

                {msg.content && (
                  <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-[#EBF2FC] dark:bg-[#263447] text-[#17202E] dark:text-[#EEF3FA] px-4 py-2.5 text-[15px] leading-[1.6] whitespace-pre-wrap break-words border border-[#3584E4]/[0.14] dark:border-[#62A0EA]/[0.2]">
                    {msg.content}
                  </div>
                )}

                <span className="text-[11px] text-[#6A6D75] dark:text-[#8E929B] tabular-nums pr-1">
                  Anda · {formatMessageTime(msg.createdAt)}
                </span>
              </div>
            );
          }

          return (
            <article key={msg.id} className="space-y-2 min-w-0">
              <div className="flex items-center gap-2 text-[12px] text-[#5E6068] dark:text-[#9CA0A9] tabular-nums">
                <span className="font-semibold text-[#1F2024] dark:text-[#F2F2F4]">Gemini</span>
                <span aria-hidden="true">·</span>
                <span>{formatMessageTime(msg.createdAt)}</span>
              </div>

              {msg.error ? (
                <div className="rounded-xl border border-red-500/25 bg-red-500/[0.07] px-4 py-3 text-[13.5px] text-red-700 dark:text-red-300 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="leading-relaxed break-words">{msg.error}</p>
                  </div>
                  {isLast && !isStreaming && (
                    <button
                      type="button"
                      onClick={onRetryLast}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium border border-red-500/30 hover:bg-red-500/10 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Coba lagi</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="min-w-0">
                  {msg.content ? (
                    <MarkdownRenderer content={msg.content} />
                  ) : isStreaming && isLast ? (
                    <p className="text-[14px] text-[#5E6068] dark:text-[#A8ABB2]">
                      Menyusun jawaban...
                    </p>
                  ) : null}

                  {isStreaming && isLast && msg.content && (
                    <span
                      aria-hidden="true"
                      className="inline-block w-1.5 h-4 ml-1 align-middle bg-[#3584E4] dark:bg-[#62A0EA] animate-pulse rounded-[1px]"
                    />
                  )}
                </div>
              )}

              {!isStreaming && !msg.error && msg.content && (
                <div className="flex items-center gap-1 pt-0.5">
                  <CopyMessageButton content={msg.content} />
                  {isLast && (
                    <button
                      type="button"
                      onClick={onRetryLast}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[12px] text-[#5E6068] dark:text-[#9CA0A9] hover:text-[#1F2024] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.07] transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Ulangi</span>
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}

        <div ref={bottomAnchorRef} className="h-2" />
      </div>
    </div>
  );
}
