import type {
  AudiobookMediaBlobs,
  AudiobookSession,
  MirrorSession,
  SessionMediaBlobs,
} from '../types/mirror';
import { sanitizeAudiobookSession, sanitizeMirrorSession } from './localData';

const DB_NAME = 'five_minute_mirror_db';
const DB_VERSION = 2;
const SESSIONS_STORE = 'sessions';
const MEDIA_STORE = 'media';
const AUDIOBOOK_SESSIONS_STORE = 'audiobook_sessions';
const AUDIOBOOK_MEDIA_STORE = 'audiobook_media';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
        db.createObjectStore(SESSIONS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(MEDIA_STORE)) {
        db.createObjectStore(MEDIA_STORE, { keyPath: 'sessionId' });
      }
      if (!db.objectStoreNames.contains(AUDIOBOOK_SESSIONS_STORE)) {
        db.createObjectStore(AUDIOBOOK_SESSIONS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(AUDIOBOOK_MEDIA_STORE)) {
        db.createObjectStore(AUDIOBOOK_MEDIA_STORE, { keyPath: 'sessionId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    // Another tab holding an older DB version would otherwise leave this
    // promise pending forever with no feedback in the UI.
    request.onblocked = () =>
      reject(new Error('Local storage is blocked by another open tab. Close other VoiceMirror tabs and try again.'));
  });
}

export async function saveSession(session: MirrorSession): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSIONS_STORE, 'readwrite');
    tx.objectStore(SESSIONS_STORE).put(session);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveMediaBlobs(media: SessionMediaBlobs): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEDIA_STORE, 'readwrite');
    tx.objectStore(MEDIA_STORE).put(media);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllSessions(): Promise<MirrorSession[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSIONS_STORE, 'readonly');
    const request = tx.objectStore(SESSIONS_STORE).getAll();
    request.onsuccess = () => {
      // Legacy/corrupt records are repaired or dropped, never trusted raw.
      const items = (Array.isArray(request.result) ? request.result : [])
        .map(sanitizeMirrorSession)
        .filter((s): s is MirrorSession => s !== null);
      items.sort((a, b) => b.createdAt - a.createdAt);
      resolve(items);
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getSession(id: string): Promise<MirrorSession | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SESSIONS_STORE, 'readonly');
    const request = tx.objectStore(SESSIONS_STORE).get(id);
    request.onsuccess = () => resolve(sanitizeMirrorSession(request.result) ?? undefined);
    request.onerror = () => reject(request.error);
  });
}

export async function getMediaBlobs(sessionId: string): Promise<SessionMediaBlobs | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEDIA_STORE, 'readonly');
    const request = tx.objectStore(MEDIA_STORE).get(sessionId);
    request.onsuccess = () => resolve(request.result as SessionMediaBlobs | undefined);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteSession(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([SESSIONS_STORE, MEDIA_STORE], 'readwrite');
    tx.objectStore(SESSIONS_STORE).delete(id);
    tx.objectStore(MEDIA_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveAudiobookSession(session: AudiobookSession): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIOBOOK_SESSIONS_STORE, 'readwrite');
    tx.objectStore(AUDIOBOOK_SESSIONS_STORE).put(session);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveAudiobookMedia(media: AudiobookMediaBlobs): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIOBOOK_MEDIA_STORE, 'readwrite');
    tx.objectStore(AUDIOBOOK_MEDIA_STORE).put(media);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllAudiobookSessions(): Promise<AudiobookSession[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIOBOOK_SESSIONS_STORE, 'readonly');
    const request = tx.objectStore(AUDIOBOOK_SESSIONS_STORE).getAll();
    request.onsuccess = () => {
      const items = (Array.isArray(request.result) ? request.result : [])
        .map(sanitizeAudiobookSession)
        .filter((s): s is AudiobookSession => s !== null);
      items.sort((a, b) => b.createdAt - a.createdAt);
      resolve(items);
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getAudiobookMedia(
  sessionId: string
): Promise<AudiobookMediaBlobs | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(AUDIOBOOK_MEDIA_STORE, 'readonly');
    const request = tx.objectStore(AUDIOBOOK_MEDIA_STORE).get(sessionId);
    request.onsuccess = () => resolve(request.result as AudiobookMediaBlobs | undefined);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteAudiobookSession(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      [AUDIOBOOK_SESSIONS_STORE, AUDIOBOOK_MEDIA_STORE],
      'readwrite'
    );
    tx.objectStore(AUDIOBOOK_SESSIONS_STORE).delete(id);
    tx.objectStore(AUDIOBOOK_MEDIA_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// localStorage keys owned by other modules (StoryBankPanel, focusPlan).
// Keep in sync so "delete all" really removes everything on this device.
const LOCAL_STORAGE_KEYS = [
  'five_minute_mirror_story_bank_v1',
  'five_minute_mirror_top4_habits_v1',
];

/**
 * Remove every locally stored take, recording, audiobook read, story-bank
 * entry and focus habit from this browser. Material already sent for an AI
 * analysis is not affected (see privacy.html). Irreversible by design —
 * callers must confirm with the user first.
 */
export async function clearAllLocalData(): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [SESSIONS_STORE, MEDIA_STORE, AUDIOBOOK_SESSIONS_STORE, AUDIOBOOK_MEDIA_STORE],
      'readwrite'
    );
    tx.objectStore(SESSIONS_STORE).clear();
    tx.objectStore(MEDIA_STORE).clear();
    tx.objectStore(AUDIOBOOK_SESSIONS_STORE).clear();
    tx.objectStore(AUDIOBOOK_MEDIA_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Deleting local data was aborted.'));
  });
  try {
    for (const key of LOCAL_STORAGE_KEYS) window.localStorage.removeItem(key);
  } catch {
    // IndexedDB (recordings/history) is already cleared; a localStorage
    // failure here must not report the whole deletion as failed.
  }
}
