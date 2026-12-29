import React, { useMemo, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  Keyboard,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppPreferences, Conversation, ThemePreference } from '../types';

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hr`;
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(ts));
}

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  searchQuery: string;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  isOpen: boolean;
  user: User | null;
  authReady: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: number | null;
  preferences: AppPreferences;
  onCloseMobile: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onSearchChange: (q: string) => void;
  onTogglePin: (id: string) => void;
  onRequestRename: (conv: Conversation) => void;
  onExportConversation: (conv: Conversation) => void;
  onRequestDelete: (conv: Conversation) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onToggleCloudSync: () => void;
  onManualSync: () => void;
  onChangeTheme: (theme: ThemePreference) => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onOpenLinuxGuide: () => void;
}

export function Sidebar({
  conversations,
  activeId,
  searchQuery,
  searchInputRef,
  isOpen,
  user,
  authReady,
  syncStatus,
  lastSyncedAt,
  preferences,
  onCloseMobile,
  onSelectConversation,
  onNewChat,
  onSearchChange,
  onTogglePin,
  onRequestRename,
  onExportConversation,
  onRequestDelete,
  onSignIn,
  onSignOut,
  onToggleCloudSync,
  onManualSync,
  onChangeTheme,
  onOpenSettings,
  onOpenShortcuts,
  onOpenLinuxGuide,
}: SidebarProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const { pinnedList, recentList } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = conversations
      .filter((c) => {
        if (!q) return true;
        if (c.title.toLowerCase().includes(q)) return true;
        return c.messages.some((m) => m.content.toLowerCase().includes(q));
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);

    return {
      pinnedList: filtered.filter((c) => c.pinned),
      recentList: filtered.filter((c) => !c.pinned),
    };
  }, [conversations, searchQuery]);

  const renderConversationRow = (conv: Conversation) => {
    const isActive = conv.id === activeId;
    const isMenuOpen = openMenuId === conv.id;

    return (
      <div
        key={conv.id}
        className={`group relative rounded-lg transition-colors ${
          isActive
            ? 'bg-[#3584E4]/[0.12] dark:bg-[#62A0EA]/[0.18] text-[#111216] dark:text-white'
            : 'text-[#2C2E33] dark:text-[#DCDEE4] hover:bg-black/[0.045] dark:hover:bg-white/[0.06]'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onSelectConversation(conv.id);
            setOpenMenuId(null);
            onCloseMobile();
          }}
          className="w-full text-left px-2.5 py-2 pr-9 flex flex-col gap-0.5 rounded-lg focus-visible:outline-2 focus-visible:outline-[#3584E4]"
        >
          <span className="text-[13.5px] font-medium truncate leading-snug">
            {conv.title || 'Obrolan Baru'}
          </span>
          <span className="text-[11.5px] text-[#5E6068] dark:text-[#9CA0A9] tabular-nums flex items-center gap-1.5 truncate">
            <span>{formatRelativeTime(conv.updatedAt)}</span>
            <span aria-hidden="true">·</span>
            <span>{conv.messages.length} pesan</span>
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpenMenuId(isMenuOpen ? null : conv.id);
          }}
          aria-label={`Opsi untuk ${conv.title}`}
          className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center text-[#5E6068] dark:text-[#A8ABB2] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] hover:text-[#1F2024] dark:hover:text-white transition-opacity ${
            isMenuOpen || isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
          }`}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>

        {isMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-20"
              onClick={() => setOpenMenuId(null)}
              aria-hidden="true"
            />
            <div
              role="menu"
              className="absolute right-1 top-full mt-1 z-30 w-44 rounded-lg border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#2E2E2E] py-1 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onTogglePin(conv.id);
                  setOpenMenuId(null);
                }}
                className="w-full px-3 py-1.5 text-left text-[13px] text-[#1F2024] dark:text-[#F2F2F4] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2 whitespace-nowrap"
              >
                {conv.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                <span>{conv.pinned ? 'Lepas sematan' : 'Sematkan'}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onRequestRename(conv);
                  setOpenMenuId(null);
                }}
                className="w-full px-3 py-1.5 text-left text-[13px] text-[#1F2024] dark:text-[#F2F2F4] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2 whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Ubah nama</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onExportConversation(conv);
                  setOpenMenuId(null);
                }}
                className="w-full px-3 py-1.5 text-left text-[13px] text-[#1F2024] dark:text-[#F2F2F4] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] flex items-center gap-2 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Ekspor Markdown</span>
              </button>
              <div className="my-1 border-t border-black/[0.07] dark:border-white/[0.08]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onRequestDelete(conv);
                  setOpenMenuId(null);
                }}
                className="w-full px-3 py-1.5 text-left text-[13px] text-red-600 dark:text-red-400 hover:bg-red-500/[0.08] flex items-center gap-2 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navigasi riwayat percakapan"
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[272px] shrink-0 flex flex-col bg-[#F2F2F4] dark:bg-[#242424] border-r border-black/[0.08] dark:border-white/[0.09] transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:hidden'
        }`}
      >
        {/* Top brand + New chat */}
        <div className="px-3.5 pt-3.5 pb-2.5 flex items-center justify-between gap-2">
          <span className="text-[15px] font-semibold tracking-tight text-[#1F2024] dark:text-[#F2F2F4] whitespace-nowrap shrink-0">
            Gemini Desk
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onCloseMobile();
              }}
              title="Obrolan baru (Ctrl+N)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium bg-[#3584E4] hover:bg-[#1C71D8] dark:bg-[#62A0EA] dark:hover:bg-[#78B0F0] text-white dark:text-[#111318] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#3584E4]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Baru</span>
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup sidebar"
              className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center text-[#5E6068] dark:text-[#A8ABB2] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search input */}
        <div className="px-3 pb-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#5E6068] dark:text-[#9CA0A9] pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari riwayat (Ctrl+K)"
              aria-label="Cari riwayat percakapan"
              className="w-full pl-8 pr-7 py-1.5 rounded-lg text-[13px] bg-white/80 dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.09] text-[#1F2024] dark:text-[#F2F2F4] placeholder:text-[#7A7D86] dark:placeholder:text-[#8E929B] focus:outline-none focus:border-[#3584E4] dark:focus:border-[#62A0EA] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Hapus pencarian"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded flex items-center justify-center text-[#5E6068] dark:text-[#A8ABB2] hover:text-[#1F2024] dark:hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Conversation lists */}
        <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
          {pinnedList.length > 0 && (
            <section className="space-y-0.5">
              <h2 className="px-2.5 pb-1 text-[11.5px] font-medium text-[#5E6068] dark:text-[#9CA0A9]">
                Disematkan
              </h2>
              {pinnedList.map(renderConversationRow)}
            </section>
          )}

          <section className="space-y-0.5">
            {pinnedList.length > 0 && recentList.length > 0 && (
              <h2 className="px-2.5 pb-1 text-[11.5px] font-medium text-[#5E6068] dark:text-[#9CA0A9]">
                Terbaru
              </h2>
            )}
            {recentList.map(renderConversationRow)}
          </section>

          {pinnedList.length === 0 && recentList.length === 0 && (
            <div className="px-3 py-8 text-center space-y-1">
              <p className="text-[13px] font-medium text-[#3F4248] dark:text-[#C4C7CF]">
                {searchQuery ? 'Tidak ada hasil' : 'Belum ada riwayat'}
              </p>
              <p className="text-[12px] text-[#5E6068] dark:text-[#9CA0A9]">
                {searchQuery
                  ? 'Coba kata kunci lain.'
                  : 'Obrolan tersimpan otomatis di perangkat ini.'}
              </p>
            </div>
          )}
        </div>

        {/* Bottom utility & account section */}
        <div className="border-t border-black/[0.08] dark:border-white/[0.09] px-3 py-3 space-y-2.5 bg-[#EFEFF2]/70 dark:bg-[#222224]">
          {/* Segmented theme switcher */}
          <div
            className="grid grid-cols-3 gap-0.5 p-0.5 rounded-lg bg-black/[0.06] dark:bg-white/[0.07]"
            role="group"
            aria-label="Pilih tema tampilan"
          >
            {(
              [
                { id: 'light', label: 'Terang', Icon: Sun },
                { id: 'dark', label: 'Gelap', Icon: Moon },
                { id: 'system', label: 'Sistem', Icon: Monitor },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = preferences.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTheme(id)}
                  className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-[#38393D] text-[#1F2024] dark:text-white shadow-xs'
                      : 'text-[#5E6068] dark:text-[#A8ABB2] hover:text-[#1F2024] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Utility actions */}
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => {
                onOpenLinuxGuide();
                onCloseMobile();
              }}
              className="flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[12px] font-medium text-[#3F4248] dark:text-[#D0D3DA] hover:bg-black/[0.06] dark:hover:bg-white/[0.07] transition-colors whitespace-nowrap shrink-0"
              title="Panduan instalasi Linux"
            >
              <Terminal className="w-3.5 h-3.5 shrink-0" />
              <span>Linux</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenShortcuts();
                onCloseMobile();
              }}
              className="flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[12px] font-medium text-[#3F4248] dark:text-[#D0D3DA] hover:bg-black/[0.06] dark:hover:bg-white/[0.07] transition-colors whitespace-nowrap shrink-0"
              title="Shortcut keyboard (Ctrl+/)"
            >
              <Keyboard className="w-3.5 h-3.5 shrink-0" />
              <span>Pintasan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenSettings();
                onCloseMobile();
              }}
              className="flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-lg text-[12px] font-medium text-[#3F4248] dark:text-[#D0D3DA] hover:bg-black/[0.06] dark:hover:bg-white/[0.07] transition-colors whitespace-nowrap shrink-0"
              title="Pengaturan model (Ctrl+,)"
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span>Atur</span>
            </button>
          </div>

          {/* Google Account & Optional Cloud Sync */}
          <div className="pt-2 border-t border-black/[0.07] dark:border-white/[0.08]">
            {!authReady ? (
              <p className="text-[12px] text-[#5E6068] dark:text-[#9CA0A9] py-1">
                Memuat akun...
              </p>
            ) : user ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Akun Google'}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-black/10 dark:border-white/10"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#3584E4]/15 dark:bg-[#62A0EA]/20 text-[#1C71D8] dark:text-[#78B0F0] flex items-center justify-center text-xs font-semibold shrink-0">
                      {(user.displayName || user.email || 'G')[0].toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-medium text-[#1F2024] dark:text-[#F2F2F4] truncate leading-tight">
                      {user.displayName || 'Akun Google'}
                    </p>
                    <p className="text-[11.5px] text-[#5E6068] dark:text-[#9CA0A9] truncate">
                      {user.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    title="Keluar dari akun Google"
                    aria-label="Keluar dari akun Google"
                    className="w-7 h-7 rounded-md flex items-center justify-center text-[#5E6068] dark:text-[#A8ABB2] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] hover:text-red-600 dark:hover:text-red-400 shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <button
                    type="button"
                    onClick={onToggleCloudSync}
                    className="inline-flex items-center gap-1.5 text-[#3F4248] dark:text-[#D0D3DA] hover:text-[#1F2024] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    {preferences.cloudSyncEnabled ? (
                      <Cloud className="w-3.5 h-3.5 text-[#3584E4] dark:text-[#62A0EA]" />
                    ) : (
                      <CloudOff className="w-3.5 h-3.5 text-[#5E6068] dark:text-[#9CA0A9]" />
                    )}
                    <span>
                      {preferences.cloudSyncEnabled ? 'Sinkronisasi cloud aktif' : 'Hanya lokal'}
                    </span>
                  </button>

                  {preferences.cloudSyncEnabled && (
                    <button
                      type="button"
                      onClick={onManualSync}
                      disabled={syncStatus === 'syncing'}
                      title="Sinkronkan sekarang"
                      aria-label="Sinkronkan sekarang"
                      className="p-1 rounded hover:bg-black/[0.06] dark:hover:bg-white/[0.08] text-[#5E6068] dark:text-[#A8ABB2] disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                      />
                    </button>
                  )}
                </div>

                {preferences.cloudSyncEnabled && (
                  <p className="text-[11px] text-[#5E6068] dark:text-[#9CA0A9] tabular-nums">
                    {syncStatus === 'syncing'
                      ? 'Menyinkronkan riwayat...'
                      : syncStatus === 'error'
                        ? 'Sinkronisasi gagal · data tetap aman lokal'
                        : lastSyncedAt
                          ? `Tersinkron ${formatRelativeTime(lastSyncedAt)}`
                          : 'Siap disinkronkan ke Firestore'}
                  </p>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-[13px] font-medium bg-white dark:bg-[#2E2E2E] border border-black/[0.1] dark:border-white/[0.12] text-[#1F2024] dark:text-[#F2F2F4] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Masuk dengan Google</span>
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
