import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { ChatMessage, Conversation, GeminiModelId, ThinkingLevel, UserProfileData } from '../types';
import {
  MAX_MESSAGE_CONTENT_LENGTH,
  MAX_PREVIEW_LENGTH,
  MAX_SYSTEM_INSTRUCTION_LENGTH,
  MAX_TITLE_LENGTH,
} from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';

function safeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'item_default';
}

function clampModel(model: string): GeminiModelId {
  return model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-helium';
}

function clampThinking(level: string): ThinkingLevel {
  if (level === 'minimal' || level === 'low' || level === 'medium' || level === 'high') {
    return level;
  }
  return 'medium';
}

function tsToMillis(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

function formatAttachmentLabel(att: { name: string; size: number }): string {
  const kb = att.size < 1024 ? `${att.size} B` : `${Math.round(att.size / 1024)} KB`;
  return `${att.name} (${kb})`.slice(0, 180);
}

export async function loadUserProfile(uid: string): Promise<UserProfileData | null> {
  const path = `users/${uid}/private/profile`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      displayName: String(data.displayName || 'Pengguna Google'),
      email: String(data.email || ''),
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
      cloudSyncEnabled: Boolean(data.cloudSyncEnabled),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(profile: UserProfileData): Promise<void> {
  const path = `users/${profile.uid}/private/profile`;
  const ref = doc(db, path);
  try {
    const existing = await getDoc(ref);
    const payload: Record<string, unknown> = {
      uid: safeId(profile.uid),
      displayName: (profile.displayName || 'Pengguna Google').slice(0, 120),
      email: (profile.email || 'user@example.com').slice(0, 254),
      cloudSyncEnabled: Boolean(profile.cloudSyncEnabled),
      updatedAt: serverTimestamp(),
    };
    if (profile.photoURL) {
      payload.photoURL = profile.photoURL.slice(0, 1000);
    }

    if (!existing.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, existingPathSafe(path), path);
  }
}

function existingPathSafe(_path: string): OperationType {
  return OperationType.WRITE;
}

export async function pushConversationToCloud(uid: string, conv: Conversation): Promise<void> {
  const convId = safeId(conv.id);
  const convPath = `users/${uid}/conversations/${convId}`;
  const convRef = doc(db, convPath);

  const lastMessage = conv.messages[conv.messages.length - 1];
  const preview = (lastMessage?.content || '').replace(/\s+/g, ' ').trim().slice(0, MAX_PREVIEW_LENGTH);

  const convPayload = {
    id: convId,
    ownerId: uid,
    title: (conv.title || 'Obrolan Baru').slice(0, MAX_TITLE_LENGTH),
    pinned: Boolean(conv.pinned),
    model: clampModel(conv.model),
    thinkingLevel: clampThinking(conv.thinkingLevel),
    systemInstruction: (conv.systemInstruction || '').slice(0, MAX_SYSTEM_INSTRUCTION_LENGTH),
    messageCount: Math.min(conv.messages.length, 5000),
    preview,
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(convRef);
    if (!existing.exists()) {
      await setDoc(convRef, {
        ...convPayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(convRef, convPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, convPath);
  }

  // Batch up to 400 messages (typically small) into subcollection without base64 blobs
  const messagesToSync = conv.messages.filter((m) => !m.error && m.content.trim().length > 0 || (m.attachments && m.attachments.length > 0));
  if (messagesToSync.length === 0) return;

  const msgsColPath = `${convPath}/messages`;
  try {
    const existingMsgsSnap = await getDocs(
      query(collection(db, msgsColPath), where('ownerId', '==', uid), limit(200))
    );
    const existingContentMap = new Map<string, string>();
    existingMsgsSnap.forEach((d) => {
      existingContentMap.set(d.id, String(d.data().content || ''));
    });

    const batch = writeBatch(db);
    let pendingWrites = 0;

    for (const msg of messagesToSync.slice(-200)) {
      const msgId = safeId(msg.id);
      const safeContent = (msg.content || '').slice(0, MAX_MESSAGE_CONTENT_LENGTH);
      const attachmentNames = (
        msg.attachmentNames ??
        (msg.attachments || []).map((a) => formatAttachmentLabel(a))
      ).slice(0, 10).map((s) => s.slice(0, 180));

      const msgRef = doc(db, `${msgsColPath}/${msgId}`);
      if (!existingContentMap.has(msgId)) {
        batch.set(msgRef, {
          id: msgId,
          ownerId: uid,
          conversationId: convId,
          role: msg.role === 'assistant' ? 'assistant' : 'user',
          content: safeContent,
          attachmentNames,
          createdAt: serverTimestamp(),
        });
        pendingWrites++;
      } else if (existingContentMap.get(msgId) !== safeContent) {
        batch.update(msgRef, {
          content: safeContent,
          attachmentNames,
        });
        pendingWrites++;
      }
    }

    if (pendingWrites > 0) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, msgsColPath);
  }
}

export async function pullConversationsFromCloud(uid: string): Promise<Conversation[]> {
  const colPath = `users/${uid}/conversations`;
  try {
    const convSnap = await getDocs(
      query(
        collection(db, colPath),
        where('ownerId', '==', uid),
        orderBy('updatedAt', 'desc'),
        limit(50)
      )
    );

    const results: Conversation[] = [];

    for (const d of convSnap.docs) {
      const data = d.data();
      const convId = String(data.id || d.id);
      const msgPath = `${colPath}/${convId}/messages`;

      let messages: ChatMessage[] = [];
      try {
        const msgSnap = await getDocs(
          query(
            collection(db, msgPath),
            where('ownerId', '==', uid),
            orderBy('createdAt', 'asc'),
            limit(200)
          )
        );
        messages = msgSnap.docs.map((md) => {
          const m = md.data();
          const attachmentNames = Array.isArray(m.attachmentNames)
            ? m.attachmentNames.filter((x): x is string => typeof x === 'string')
            : [];
          return {
            id: String(m.id || md.id),
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: String(m.content || ''),
            attachmentNames,
            createdAt: tsToMillis(m.createdAt),
          };
        });
      } catch (msgErr) {
        handleFirestoreError(msgErr, OperationType.LIST, msgPath);
      }

      results.push({
        id: convId,
        title: String(data.title || 'Obrolan Baru'),
        pinned: Boolean(data.pinned),
        model: clampModel(String(data.model || 'gemini-helium')),
        thinkingLevel: clampThinking(String(data.thinkingLevel || 'medium')),
        systemInstruction: String(data.systemInstruction || ''),
        messages,
        createdAt: tsToMillis(data.createdAt),
        updatedAt: tsToMillis(data.updatedAt),
        syncedAt: Date.now(),
      });
    }

    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function deleteConversationFromCloud(uid: string, conversationId: string): Promise<void> {
  const convId = safeId(conversationId);
  const convPath = `users/${uid}/conversations/${convId}`;
  const msgsPath = `${convPath}/messages`;
  try {
    const msgSnap = await getDocs(
      query(collection(db, msgsPath), where('ownerId', '==', uid), limit(200))
    );
    if (!msgSnap.empty) {
      const batch = writeBatch(db);
      msgSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, convPath));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, convPath);
  }
}
