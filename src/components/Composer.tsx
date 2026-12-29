import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, FileText, Paperclip, Square, X } from 'lucide-react';
import type { Attachment } from '../types';
import { MAX_ATTACHMENTS_PER_MESSAGE } from '../lib/constants';
import { formatFileSize, parseFileToAttachment } from '../lib/attachments';

interface ComposerProps {
  inputValue: string;
  attachments: Attachment[];
  isStreaming: boolean;
  onChangeInput: (val: string) => void;
  onAddAttachments: (files: Attachment[]) => void;
  onRemoveAttachment: (id: string) => void;
  onSend: () => void;
  onStop: () => void;
}

export function Composer({
  inputValue,
  attachments,
  isStreaming,
  onChangeInput,
  onAddAttachments,
  onRemoveAttachment,
  onSend,
  onStop,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [inputValue]);

  const handleIncomingFiles = async (fileList: FileList | File[]) => {
    setFileError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const remaining = MAX_ATTACHMENTS_PER_MESSAGE - attachments.length;
    if (remaining <= 0) {
      setFileError(`Maksimal ${MAX_ATTACHMENTS_PER_MESSAGE} lampiran per pesan.`);
      return;
    }

    const accepted: Attachment[] = [];
    const errors: string[] = [];

    for (const file of files.slice(0, remaining)) {
      try {
        const parsed = await parseFileToAttachment(file);
        accepted.push(parsed);
      } catch (err) {
        errors.push(err instanceof Error ? err.message : 'Gagal memuat lampiran.');
      }
    }

    if (accepted.length > 0) {
      onAddAttachments(accepted);
    }
    if (errors.length > 0) {
      setFileError(errors[0]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && (inputValue.trim() || attachments.length > 0)) {
        onSend();
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const files: File[] = [];
    for (const item of items) {
      if (item.kind === 'file') {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      void handleIncomingFiles(files);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      void handleIncomingFiles(e.dataTransfer.files);
    }
  };

  const canSend = !isStreaming && (inputValue.trim().length > 0 || attachments.length > 0);

  return (
    <div className="shrink-0 px-4 sm:px-6 pb-4 pt-2 bg-[#FAFAFA] dark:bg-[#1E1E1E]">
      <div className="max-w-3xl mx-auto space-y-2">
        {fileError && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-red-500/25 bg-red-500/[0.08] text-[12.5px] text-red-700 dark:text-red-300">
            <span>{fileError}</span>
            <button
              type="button"
              onClick={() => setFileError(null)}
              aria-label="Tutup pesan error lampiran"
              className="p-0.5 rounded hover:bg-red-500/15"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isDragging) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border transition-colors bg-white dark:bg-[#2E2E2E] ${
            isDragging
              ? 'border-[#3584E4] dark:border-[#62A0EA] bg-[#3584E4]/[0.04]'
              : 'border-black/[0.11] dark:border-white/[0.12] focus-within:border-[#3584E4] dark:focus-within:border-[#62A0EA]'
          }`}
        >
          {/* Attachment preview tray */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-3.5 pt-3">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="group relative flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.1] bg-[#F4F4F6] dark:bg-[#232426] p-1.5 pr-2.5 max-w-[220px]"
                >
                  {att.kind === 'image' && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="w-9 h-9 rounded-md object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-md bg-black/[0.06] dark:bg-white/[0.08] flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-[#5E6068] dark:text-[#A8ABB2]" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-medium text-[#1F2024] dark:text-[#F2F2F4] truncate">
                      {att.name}
                    </p>
                    <p className="text-[11px] text-[#5E6068] dark:text-[#9CA0A9] tabular-nums">
                      {formatFileSize(att.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveAttachment(att.id)}
                    aria-label={`Hapus lampiran ${att.name}`}
                    className="w-5 h-5 rounded flex items-center justify-center text-[#5E6068] dark:text-[#A8ABB2] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] hover:text-[#1F2024] dark:hover:text-white shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Input row */}
          <div className="flex items-end gap-2 p-2.5 pl-3">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,text/*,.md,.json,.yaml,.yml,.toml,.sh,.bash,.py,.ts,.tsx,.js,.jsx,.css,.html,.sql,.log,.conf,.service,.desktop"
              onChange={(e) => {
                if (e.target.files) {
                  void handleIncomingFiles(e.target.files);
                }
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Lampirkan gambar atau file teks/kode"
              aria-label="Lampirkan gambar atau file teks"
              className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5E6068] dark:text-[#A8ABB2] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] hover:text-[#1F2024] dark:hover:text-white transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#3584E4]"
            >
              <Paperclip className="w-4.5 h-4.5" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={inputValue}
              onChange={(e) => onChangeInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={
                isDragging
                  ? 'Lepaskan file untuk melampirkan...'
                  : 'Tulis pesan, tempel gambar, atau jatuhkan file kode...'
              }
              aria-label="Pesan untuk Gemini"
              className="flex-1 resize-none bg-transparent py-2 text-[15px] leading-[1.5] text-[#1F2024] dark:text-[#F2F2F4] placeholder:text-[#7A7D86] dark:placeholder:text-[#8E929B] focus:outline-none max-h-[200px]"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                title="Hentikan respons (Esc)"
                aria-label="Hentikan respons"
                className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#1F2024] dark:bg-[#F2F2F4] text-white dark:text-[#1E1E1E] hover:opacity-90 transition-opacity shrink-0 focus-visible:outline-2 focus-visible:outline-[#3584E4]"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend}
                title="Kirim pesan (Enter)"
                aria-label="Kirim pesan"
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#3584E4] ${
                  canSend
                    ? 'bg-[#3584E4] hover:bg-[#1C71D8] dark:bg-[#62A0EA] dark:hover:bg-[#78B0F0] text-white dark:text-[#111318]'
                    : 'bg-black/[0.06] dark:bg-white/[0.08] text-[#9A9DA6] dark:text-[#6B6E76] cursor-not-allowed'
                }`}
              >
                <ArrowUp className="w-4.5 h-4.5" />
              </button>
            )}
          </div>
        </div>

        <p className="text-[11.5px] text-center text-[#6A6D75] dark:text-[#8E929B]">
          Enter untuk kirim · Shift+Enter baris baru · Lampirkan gambar hingga 4 MB atau file teks hingga 200 KB
        </p>
      </div>
    </div>
  );
}
