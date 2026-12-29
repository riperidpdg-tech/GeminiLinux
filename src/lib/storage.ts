import type { AppPreferences, Conversation } from '../types';
import { DEFAULT_PREFERENCES, STORAGE_KEYS } from './constants';

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.preferences);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    return {
      theme: parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
        ? parsed.theme
        : DEFAULT_PREFERENCES.theme,
      defaultModel:
        parsed.defaultModel === 'gemini-helium' || parsed.defaultModel === 'gemini-3.5-flash-lite'
          ? parsed.defaultModel
          : DEFAULT_PREFERENCES.defaultModel,
      defaultThinkingLevel:
        parsed.defaultThinkingLevel === 'minimal' ||
        parsed.defaultThinkingLevel === 'low' ||
        parsed.defaultThinkingLevel === 'medium' ||
        parsed.defaultThinkingLevel === 'high'
          ? parsed.defaultThinkingLevel
          : DEFAULT_PREFERENCES.defaultThinkingLevel,
      defaultSystemInstruction:
        typeof parsed.defaultSystemInstruction === 'string'
          ? parsed.defaultSystemInstruction
          : DEFAULT_PREFERENCES.defaultSystemInstruction,
      cloudSyncEnabled: Boolean(parsed.cloudSyncEnabled),
      sidebarOpen: typeof parsed.sidebarOpen === 'boolean' ? parsed.sidebarOpen : true,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEYS.preferences, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues for preferences
  }
}

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.conversations);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is Conversation =>
        c &&
        typeof c === 'object' &&
        typeof c.id === 'string' &&
        typeof c.title === 'string' &&
        Array.isArray(c.messages)
    );
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    // Strip heavy base64 image payloads if storing locally gets close to quota
    localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(conversations));
  } catch {
    try {
      const compact = conversations.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({
          ...m,
          attachmentNames:
            m.attachmentNames ??
            (m.attachments || []).map((a) => `${a.name} (${Math.max(1, Math.round(a.size / 1024))} KB)`),
          attachments: m.attachments?.map((a) =>
            a.kind === 'image'
              ? { ...a, data: '', previewUrl: undefined, syncedOnlyMeta: true }
              : a
          ),
        })),
      }));
      localStorage.setItem(STORAGE_KEYS.conversations, JSON.stringify(compact));
    } catch {
      // Silently ignore if browser completely denies localStorage
    }
  }
}

export function loadActiveConversationId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.activeId);
  } catch {
    return null;
  }
}

export function saveActiveConversationId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(STORAGE_KEYS.activeId, id);
    } else {
      localStorage.removeItem(STORAGE_KEYS.activeId);
    }
  } catch {
    // Ignore storage error
  }
}
