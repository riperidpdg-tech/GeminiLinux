export type GeminiModelId = 'gemini-helium' | 'gemini-3.5-flash-lite';
export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'text';
  data: string; // base64 (for image) or utf-8 text (for text files)
  previewUrl?: string; // data URL for rendering local image thumbnails
  syncedOnlyMeta?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: Attachment[];
  attachmentNames?: string[];
  createdAt: number;
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  pinned: boolean;
  model: GeminiModelId;
  thinkingLevel: ThinkingLevel;
  systemInstruction: string;
  createdAt: number;
  updatedAt: number;
  syncedAt?: number;
}

export interface AppPreferences {
  theme: ThemePreference;
  defaultModel: GeminiModelId;
  defaultThinkingLevel: ThinkingLevel;
  defaultSystemInstruction: string;
  cloudSyncEnabled: boolean;
  sidebarOpen: boolean;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  cloudSyncEnabled: boolean;
}

export type ActiveModal = 'none' | 'settings' | 'shortcuts' | 'linux-guide' | 'rename' | 'delete';
