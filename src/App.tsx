import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Download, PanelLeft, Settings, SlidersHorizontal } from 'lucide-react';
import type {
  ActiveModal,
  AppPreferences,
  Attachment,
  ChatMessage,
  Conversation,
  GeminiModelId,
  ThemePreference,
  ThinkingLevel,
} from './types';
import { createSafeId, MODEL_OPTIONS } from './lib/constants';
import {
  loadActiveConversationId,
  loadConversations,
  loadPreferences,
  saveActiveConversationId,
  saveConversations,
  savePreferences,
} from './lib/storage';
import {
  auth,
  getQuotaConsoleUrl,
  isQuotaExceededError,
  signInWithGoogle,
  signOutGoogle,
  testConnection,
} from './lib/firebase';
import {
  deleteConversationFromCloud,
  loadUserProfile,
  pullConversationsFromCloud,
  pushConversationToCloud,
  saveUserProfile,
} from './lib/cloudSync';
import { downloadConversationMarkdown } from './lib/markdownExport';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { ChatView } from './components/ChatView';
import { Composer } from './components/Composer';
import {
  DeleteConfirmDialog,
  LinuxGuideDialog,
  RenameDialog,
  SettingsDialog,
  ShortcutsDialog,
} from './components/Dialogs';

function deriveTitle(text: string, attachments: Attachment[]): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned) {
    return cleaned.length > 52 ? `${cleaned.slice(0, 52).trim()}...` : cleaned;
  }
  if (attachments.length > 0) {
    return `Analisis ${attachments[0].name}`.slice(0, 52);
  }
  return 'Obrolan Baru';
}

function makeEmptyConversation(prefs: AppPreferences): Conversation {
  const now = Date.now();
  return {
    id: createSafeId('conv'),
    title: 'Obrolan Baru',
    messages: [],
    pinned: false,
    model: prefs.defaultModel,
    thinkingLevel: prefs.defaultThinkingLevel,
    systemInstruction: prefs.defaultSystemInstruction,
    createdAt: now,
    updatedAt: now,
  };
}

function GeminiDeskApp() {
  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeId, setActiveId] = useState<string | null>(() => {
    const saved = loadActiveConversationId();
    const list = loadConversations();
    if (saved && list.some((c) => c.id === saved)) return saved;
    return list[0]?.id ?? null;
  });

  const [inputValue, setInputValue] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);

  const [modal, setModal] = useState<ActiveModal>('none');
  const [targetConv, setTargetConv] = useState<Conversation | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const syncDebounceRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Apply light/dark theme to <html>
  useEffect(() => {
    const apply = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark =
        preferences.theme === 'dark' || (preferences.theme === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
    };
    apply();
    savePreferences(preferences);

    if (preferences.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => apply();
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, [preferences]);

  // Persist local history
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveActiveConversationId(activeId);
  }, [activeId]);

  // Startup Firebase connection test & Auth listener
  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser) {
        try {
          const profile = await loadUserProfile(nextUser.uid);
          if (profile) {
            setPreferences((prev) => ({
              ...prev,
              cloudSyncEnabled: profile.cloudSyncEnabled,
            }));
          } else {
            await saveUserProfile({
              uid: nextUser.uid,
              displayName: nextUser.displayName || 'Pengguna Google',
              email: nextUser.email || '',
              photoURL: nextUser.photoURL || undefined,
              cloudSyncEnabled: preferences.cloudSyncEnabled,
            });
          }
        } catch (err) {
          if (isQuotaExceededError(err)) {
            showToast(`Kuota Firestore harian tercapai. Reset besok (${getQuotaConsoleUrl()}).`);
          } else {
            console.error('Gagal memuat profil pengguna:', err);
          }
        }
      }
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const currentModel = activeConversation?.model ?? preferences.defaultModel;
  const currentThinking = activeConversation?.thinkingLevel ?? preferences.defaultThinkingLevel;
  const currentSystem =
    activeConversation?.systemInstruction ?? preferences.defaultSystemInstruction;
  const modelMeta = MODEL_OPTIONS.find((m) => m.id === currentModel);

  // Merge cloud conversations with local conversations cleanly by updatedAt
  const performFullSync = useCallback(
    async (targetUser: User, currentLocal: Conversation[]) => {
      setSyncStatus('syncing');
      try {
        const cloudList = await pullConversationsFromCloud(targetUser.uid);
        const mergedMap = new Map<string, Conversation>();

        for (const c of currentLocal) {
          mergedMap.set(c.id, c);
        }

        for (const cc of cloudList) {
          const local = mergedMap.get(cc.id);
          if (!local || cc.updatedAt > local.updatedAt) {
            mergedMap.set(cc.id, cc);
          }
        }

        const merged = Array.from(mergedMap.values()).sort((a, b) => b.updatedAt - a.updatedAt);
        setConversations(merged);

        // Push local-only or newer conversations (limit to 10 most recent to be quota-friendly)
        const toPush = merged
          .filter((c) => c.messages.length > 0)
          .slice(0, 10)
          .filter((c) => {
            const existingCloud = cloudList.find((cc) => cc.id === c.id);
            return !existingCloud || c.updatedAt > existingCloud.updatedAt;
          });

        for (const conv of toPush) {
          await pushConversationToCloud(targetUser.uid, conv);
        }

        setSyncStatus('synced');
        setLastSyncedAt(Date.now());
      } catch (err) {
        setSyncStatus('error');
        if (isQuotaExceededError(err)) {
          showToast('Kuota Firestore harian tercapai. Data tetap tersimpan lokal.');
        } else {
          showToast('Sinkronisasi cloud gagal. Riwayat lokal tetap aman.');
        }
      }
    },
    [showToast]
  );

  // Auto-sync debounced helper for active conversation updates
  const scheduleCloudPush = useCallback(
    (conv: Conversation) => {
      if (!user || !preferences.cloudSyncEnabled || conv.messages.length === 0) return;
      if (syncDebounceRef.current) window.clearTimeout(syncDebounceRef.current);
      syncDebounceRef.current = window.setTimeout(async () => {
        setSyncStatus('syncing');
        try {
          await pushConversationToCloud(user.uid, conv);
          setSyncStatus('synced');
          setLastSyncedAt(Date.now());
        } catch (err) {
          setSyncStatus('error');
          if (isQuotaExceededError(err)) {
            showToast('Kuota Firestore harian tercapai.');
          }
        }
      }, 1500);
    },
    [user, preferences.cloudSyncEnabled, showToast]
  );

  const handleNewChat = useCallback(() => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    const fresh = makeEmptyConversation(preferences);
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setInputValue('');
    setAttachments([]);
  }, [isStreaming, preferences]);

  const handleExportActive = useCallback(() => {
    if (!activeConversation || activeConversation.messages.length === 0) {
      showToast('Belum ada pesan untuk diekspor.');
      return;
    }
    downloadConversationMarkdown(activeConversation);
    showToast('Percakapan diekspor ke berkas Markdown (.md).');
  }, [activeConversation, showToast]);

  const handleToggleTheme = useCallback(() => {
    setPreferences((prev) => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const currentlyDark =
        prev.theme === 'dark' || (prev.theme === 'system' && prefersDark);
      const next: ThemePreference = currentlyDark ? 'light' : 'dark';
      showToast(next === 'dark' ? 'Mode gelap aktif' : 'Mode terang aktif');
      return { ...prev, theme: next };
    });
  }, [showToast]);

  const handleStopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  }, []);

  // Stream Gemini response from server-side Express route
  const streamResponse = useCallback(
    async (convSnapshot: Conversation, historyForApi: ChatMessage[]) => {
      const assistantMsgId = createSafeId('msg');
      const placeholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      const withPlaceholder: Conversation = {
        ...convSnapshot,
        messages: [...historyForApi, placeholder],
        updatedAt: Date.now(),
      };

      setConversations((prev) =>
        prev.map((c) => (c.id === convSnapshot.id ? withPlaceholder : c))
      );

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);

      let accumulated = '';
      let streamError = '';

      try {
        const res = await fetch('/api/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            model: convSnapshot.model,
            thinkingLevel: convSnapshot.thinkingLevel,
            systemInstruction: convSnapshot.systemInstruction,
            messages: historyForApi
              .filter((m) => !m.error)
              .map((m) => ({
                role: m.role,
                content: m.content,
                attachments: (m.attachments || [])
                  .filter((a) => !a.syncedOnlyMeta && a.data)
                  .map((a) => ({
                    name: a.name,
                    mimeType: a.mimeType,
                    kind: a.kind,
                    data: a.data,
                  })),
              })),
          }),
        });

        if (!res.ok) {
          let message = `Permintaan gagal (HTTP ${res.status}).`;
          try {
            const data = await res.json();
            if (data?.error) message = String(data.error);
          } catch {
            // Keep default HTTP message
          }
          throw new Error(message);
        }

        if (!res.body) {
          throw new Error('Server tidak mengembalikan aliran respons.');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const jsonStr = trimmed.slice(5).trim();
            if (!jsonStr) continue;

            try {
              const event = JSON.parse(jsonStr) as {
                type?: string;
                text?: string;
                error?: string;
              };
              if (event.type === 'delta' && typeof event.text === 'string') {
                accumulated += event.text;
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === convSnapshot.id
                      ? {
                          ...c,
                          updatedAt: Date.now(),
                          messages: c.messages.map((m) =>
                            m.id === assistantMsgId ? { ...m, content: accumulated } : m
                          ),
                        }
                      : c
                  )
                );
              } else if (event.type === 'error' && event.error) {
                streamError = event.error;
              }
            } catch {
              // Ignore malformed SSE chunk
            }
          }
        }

        if (streamError) {
          throw new Error(streamError);
        }

        const finalConv: Conversation = {
          ...convSnapshot,
          updatedAt: Date.now(),
          messages: [
            ...historyForApi,
            {
              ...placeholder,
              content: accumulated,
            },
          ],
        };
        scheduleCloudPush(finalConv);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          if (accumulated) {
            scheduleCloudPush({
              ...convSnapshot,
              updatedAt: Date.now(),
              messages: [...historyForApi, { ...placeholder, content: accumulated }],
            });
          } else {
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convSnapshot.id
                  ? { ...c, messages: c.messages.filter((m) => m.id !== assistantMsgId) }
                  : c
              )
            );
          }
        } else {
          const message =
            err instanceof Error ? err.message : 'Gagal menghubungi server Gemini.';
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convSnapshot.id
                ? {
                    ...c,
                    updatedAt: Date.now(),
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId
                        ? { ...m, content: accumulated, error: message }
                        : m
                    ),
                  }
                : c
            )
          );
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [scheduleCloudPush]
  );

  const sendPrompt = useCallback(
    (overrideText?: string) => {
      if (isStreaming) return;
      const textToSend = (overrideText ?? inputValue).trim();
      const pendingAttachments = overrideText ? [] : attachments;
      if (!textToSend && pendingAttachments.length === 0) return;

      let conv = activeConversation;
      const isNew = !conv;
      if (!conv) {
        conv = makeEmptyConversation(preferences);
      }

      const userMsg: ChatMessage = {
        id: createSafeId('msg'),
        role: 'user',
        content: textToSend,
        attachments: pendingAttachments.length > 0 ? pendingAttachments : undefined,
        attachmentNames: pendingAttachments.map(
          (a) => `${a.name} (${Math.max(1, Math.round(a.size / 1024))} KB)`
        ),
        createdAt: Date.now(),
      };

      const nextTitle =
        conv.messages.length === 0 ? deriveTitle(textToSend, pendingAttachments) : conv.title;
      const nextMessages = [...conv.messages, userMsg];
      const updatedConv: Conversation = {
        ...conv,
        title: nextTitle,
        messages: nextMessages,
        updatedAt: Date.now(),
      };

      if (isNew) {
        setConversations((prev) => [updatedConv, ...prev]);
        setActiveId(updatedConv.id);
      } else {
        setConversations((prev) =>
          prev.map((c) => (c.id === updatedConv.id ? updatedConv : c))
        );
      }

      if (!overrideText) {
        setInputValue('');
        setAttachments([]);
      }

      void streamResponse(updatedConv, nextMessages);
    },
    [activeConversation, attachments, inputValue, isStreaming, preferences, streamResponse]
  );

  const handleRetryLast = useCallback(() => {
    if (!activeConversation || isStreaming) return;
    const msgs = [...activeConversation.messages];
    if (msgs.length === 0) return;
    if (msgs[msgs.length - 1].role === 'assistant') {
      msgs.pop();
    }
    if (msgs.length === 0) return;
    void streamResponse({ ...activeConversation, messages: msgs }, msgs);
  }, [activeConversation, isStreaming, streamResponse]);

  const handleTogglePin = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const next = prev.map((c) =>
          c.id === id ? { ...c, pinned: !c.pinned, updatedAt: Date.now() } : c
        );
        const changed = next.find((c) => c.id === id);
        if (changed) scheduleCloudPush(changed);
        return next;
      });
    },
    [scheduleCloudPush]
  );

  const handleRenameSave = useCallback(
    (newTitle: string) => {
      if (!targetConv) return;
      setConversations((prev) => {
        const next = prev.map((c) =>
          c.id === targetConv.id ? { ...c, title: newTitle, updatedAt: Date.now() } : c
        );
        const changed = next.find((c) => c.id === targetConv.id);
        if (changed) scheduleCloudPush(changed);
        return next;
      });
      setModal('none');
      setTargetConv(null);
      showToast('Judul percakapan diperbarui.');
    },
    [scheduleCloudPush, showToast, targetConv]
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!targetConv) return;
    const deleteId = targetConv.id;
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== deleteId);
      if (activeId === deleteId) {
        setActiveId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
    setModal('none');
    setTargetConv(null);

    if (user && preferences.cloudSyncEnabled) {
      try {
        await deleteConversationFromCloud(user.uid, deleteId);
      } catch (err) {
        console.error('Gagal menghapus dari cloud:', err);
      }
    }
    showToast('Percakapan dihapus.');
  }, [activeId, preferences.cloudSyncEnabled, showToast, targetConv, user]);

  const handleSaveSettings = useCallback(
    (opts: {
      model: GeminiModelId;
      thinkingLevel: ThinkingLevel;
      systemInstruction: string;
      applyAsDefault: boolean;
    }) => {
      if (opts.applyAsDefault) {
        setPreferences((prev) => ({
          ...prev,
          defaultModel: opts.model,
          defaultThinkingLevel: opts.thinkingLevel,
          defaultSystemInstruction: opts.systemInstruction,
        }));
      }

      if (activeConversation) {
        const updated: Conversation = {
          ...activeConversation,
          model: opts.model,
          thinkingLevel: opts.thinkingLevel,
          systemInstruction: opts.systemInstruction,
          updatedAt: Date.now(),
        };
        setConversations((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
        scheduleCloudPush(updated);
      }

      setModal('none');
      showToast('Pengaturan model disimpan.');
    },
    [activeConversation, scheduleCloudPush, showToast]
  );

  const handleSignIn = useCallback(async () => {
    try {
      const loggedIn = await signInWithGoogle();
      showToast(`Masuk sebagai ${loggedIn.displayName || loggedIn.email}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (!message.includes('popup-closed-by-user')) {
        showToast('Gagal masuk dengan Google. Coba lagi.');
      }
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutGoogle();
      setSyncStatus('idle');
      showToast('Berhasil keluar dari akun Google.');
    } catch {
      showToast('Gagal keluar dari akun.');
    }
  }, [showToast]);

  const handleToggleCloudSync = useCallback(async () => {
    if (!user) return;
    const nextEnabled = !preferences.cloudSyncEnabled;
    setPreferences((prev) => ({ ...prev, cloudSyncEnabled: nextEnabled }));
    try {
      await saveUserProfile({
        uid: user.uid,
        displayName: user.displayName || 'Pengguna Google',
        email: user.email || '',
        photoURL: user.photoURL || undefined,
        cloudSyncEnabled: nextEnabled,
      });
      if (nextEnabled) {
        showToast('Sinkronisasi cloud diaktifkan.');
        await performFullSync(user, conversations);
      } else {
        setSyncStatus('idle');
        showToast('Mode hanya lokal aktif.');
      }
    } catch (err) {
      if (isQuotaExceededError(err)) {
        showToast('Kuota Firestore harian tercapai.');
      } else {
        showToast('Gagal memperbarui preferensi sinkronisasi.');
      }
    }
  }, [conversations, performFullSync, preferences.cloudSyncEnabled, showToast, user]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isMod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (key === 'escape') {
        if (modal !== 'none') {
          e.preventDefault();
          setModal('none');
          setTargetConv(null);
        } else if (isStreaming) {
          e.preventDefault();
          handleStopStreaming();
        }
        return;
      }

      if (!isMod) return;

      if (key === 'n' && !e.shiftKey) {
        e.preventDefault();
        handleNewChat();
      } else if (key === 'k' && !e.shiftKey) {
        e.preventDefault();
        setPreferences((p) => ({ ...p, sidebarOpen: true }));
        window.setTimeout(() => searchInputRef.current?.focus(), 60);
      } else if (key === 'b' && !e.shiftKey) {
        e.preventDefault();
        setPreferences((p) => ({ ...p, sidebarOpen: !p.sidebarOpen }));
      } else if (key === 'e' && !e.shiftKey) {
        e.preventDefault();
        handleExportActive();
      } else if (key === 'd' && e.shiftKey) {
        e.preventDefault();
        handleToggleTheme();
      } else if (key === ',') {
        e.preventDefault();
        setModal('settings');
      } else if (key === '/') {
        e.preventDefault();
        setModal('shortcuts');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleExportActive,
    handleNewChat,
    handleStopStreaming,
    handleToggleTheme,
    isStreaming,
    modal,
  ]);

  return (
    <div className="h-screen w-full overflow-hidden flex bg-[#FAFAFA] dark:bg-[#1E1E1E] text-[#1F2024] dark:text-[#F2F2F4]">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        searchQuery={searchQuery}
        searchInputRef={searchInputRef}
        isOpen={preferences.sidebarOpen}
        user={user}
        authReady={authReady}
        syncStatus={syncStatus}
        lastSyncedAt={lastSyncedAt}
        preferences={preferences}
        onCloseMobile={() => {
          if (window.innerWidth < 1024) {
            setPreferences((p) => ({ ...p, sidebarOpen: false }));
          }
        }}
        onSelectConversation={(id) => {
          if (isStreaming) handleStopStreaming();
          setActiveId(id);
        }}
        onNewChat={handleNewChat}
        onSearchChange={setSearchQuery}
        onTogglePin={handleTogglePin}
        onRequestRename={(conv) => {
          setTargetConv(conv);
          setModal('rename');
        }}
        onExportConversation={(conv) => {
          downloadConversationMarkdown(conv);
          showToast('Percakapan diekspor ke .md.');
        }}
        onRequestDelete={(conv) => {
          setTargetConv(conv);
          setModal('delete');
        }}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onToggleCloudSync={() => void handleToggleCloudSync()}
        onManualSync={() => {
          if (user) void performFullSync(user, conversations);
        }}
        onChangeTheme={(theme) => setPreferences((p) => ({ ...p, theme }))}
        onOpenSettings={() => setModal('settings')}
        onOpenShortcuts={() => setModal('shortcuts')}
        onOpenLinuxGuide={() => setModal('linux-guide')}
      />

      {/* Main chat workspace */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Libadwaita header bar */}
        <header className="h-13 shrink-0 px-3 sm:px-4 border-b border-black/[0.08] dark:border-white/[0.09] bg-[#FAFAFA]/95 dark:bg-[#1E1E1E]/95 backdrop-blur flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setPreferences((p) => ({ ...p, sidebarOpen: !p.sidebarOpen }))}
              title="Tampilkan / sembunyikan sidebar (Ctrl+B)"
              aria-label="Toggle sidebar"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5E6068] dark:text-[#A8ABB2] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] hover:text-[#1F2024] dark:hover:text-white transition-colors shrink-0"
            >
              <PanelLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (activeConversation) {
                  setTargetConv(activeConversation);
                  setModal('rename');
                }
              }}
              disabled={!activeConversation}
              className="text-[14.5px] font-semibold tracking-tight text-[#1F2024] dark:text-[#F2F2F4] truncate hover:opacity-80 transition-opacity disabled:cursor-default whitespace-nowrap min-w-0"
              title={activeConversation ? 'Klik untuk ubah judul percakapan' : undefined}
            >
              {activeConversation?.title || 'Gemini Desk'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setModal('settings')}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12.5px] font-medium text-[#5E6068] dark:text-[#A8ABB2] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] hover:text-[#1F2024] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              title="Pengaturan model & instruksi sistem (Ctrl+,)"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{modelMeta?.shortLabel ?? currentModel}</span>
            </button>

            <button
              type="button"
              onClick={() => setModal('settings')}
              aria-label="Pengaturan model"
              className="sm:hidden w-8 h-8 rounded-lg flex items-center justify-center text-[#5E6068] dark:text-[#A8ABB2] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleExportActive}
              disabled={!activeConversation || activeConversation.messages.length === 0}
              title="Ekspor percakapan ke Markdown (Ctrl+E)"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-medium border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#2A2A2D] text-[#1F2024] dark:text-[#F2F2F4] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor .md</span>
            </button>
          </div>
        </header>

        <ChatView
          messages={activeConversation?.messages ?? []}
          isStreaming={isStreaming}
          onSelectQuickPrompt={(prompt) => sendPrompt(prompt)}
          onRetryLast={handleRetryLast}
        />

        <Composer
          inputValue={inputValue}
          attachments={attachments}
          isStreaming={isStreaming}
          onChangeInput={setInputValue}
          onAddAttachments={(newFiles) => setAttachments((prev) => [...prev, ...newFiles])}
          onRemoveAttachment={(id) =>
            setAttachments((prev) => prev.filter((item) => item.id !== id))
          }
          onSend={() => sendPrompt()}
          onStop={handleStopStreaming}
        />
      </div>

      {/* Modals */}
      {modal === 'settings' && (
        <SettingsDialog
          model={currentModel}
          thinkingLevel={currentThinking}
          systemInstruction={currentSystem}
          onSave={handleSaveSettings}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'shortcuts' && <ShortcutsDialog onClose={() => setModal('none')} />}

      {modal === 'linux-guide' && <LinuxGuideDialog onClose={() => setModal('none')} />}

      {modal === 'rename' && targetConv && (
        <RenameDialog
          conversation={targetConv}
          onSave={handleRenameSave}
          onClose={() => {
            setModal('none');
            setTargetConv(null);
          }}
        />
      )}

      {modal === 'delete' && targetConv && (
        <DeleteConfirmDialog
          conversation={targetConv}
          onConfirm={() => void handleDeleteConfirm()}
          onClose={() => {
            setModal('none');
            setTargetConv(null);
          }}
        />
      )}

      {/* Non-blocking Libadwaita toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg border border-white/10 bg-[#232428] dark:bg-[#F2F2F4] text-white dark:text-[#1A1B1E] text-[13px] font-medium shadow-lg whitespace-nowrap max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GeminiDeskApp />
    </ErrorBoundary>
  );
}
