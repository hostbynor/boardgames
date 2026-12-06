export interface GuestProfile {
  id: string;
  name: string;
  avatarSeed: string;
}

export interface MatchHistoryRecord {
  id: string;
  gameId: string;
  gameName: string;
  mode: string;
  outcome: 'win' | 'loss' | 'draw';
  playedAt: number;
}

const ADJECTIVES = ['Tỉnh Táo', 'Nhanh Trí', 'Bình Tĩnh', 'Khéo Léo', 'Điềm Đạm', 'Sắc Bén'];
const NOUNS = ['Cáo', 'Mèo', 'Cú', 'Hổ', 'Rùa', 'Sóc'];

const KEY_PROFILE = 'boardgames:profile:v1';
const KEY_THEME = 'boardgames:theme:v1';
const KEY_SOUND = 'boardgames:sound:v1';

export function getOrCreateProfile(): GuestProfile {
  try {
    const raw = localStorage.getItem(KEY_PROFILE);
    if (raw) {
      const parsed = JSON.parse(raw) as GuestProfile;
      if (parsed.id && parsed.name) return parsed;
    }
  } catch {
    // ignore storage errors
  }

  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 89);
  const profile: GuestProfile = {
    id: `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: `${noun} ${adj} ${num}`,
    avatarSeed: Math.random().toString(36).slice(2, 10),
  };
  saveProfile(profile);
  return profile;
}

export function saveProfile(profile: GuestProfile) {
  try {
    localStorage.setItem(KEY_PROFILE, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function getStoredTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(KEY_THEME);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function hasManualThemeOverride(): boolean {
  try {
    const saved = localStorage.getItem(KEY_THEME);
    return saved === 'dark' || saved === 'light';
  } catch {
    return false;
  }
}

export function applyDocumentTheme(theme: 'light' | 'dark') {
  document.documentElement.setAttribute('data-theme', theme);
}

export function setStoredTheme(theme: 'light' | 'dark') {
  try {
    localStorage.setItem(KEY_THEME, theme);
  } catch {
    // ignore
  }
  document.documentElement.setAttribute('data-theme', theme);
}

export function getSoundEnabled(): boolean {
  try {
    return localStorage.getItem(KEY_SOUND) !== '0';
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean) {
  try {
    localStorage.setItem(KEY_SOUND, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

// IndexedDB for offline match history
const DB_NAME = 'boardgames-nor-db';
const STORE_HISTORY = 'history';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        db.createObjectStore(STORE_HISTORY, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function recordMatchHistory(entry: MatchHistoryRecord): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_HISTORY, 'readwrite');
      tx.objectStore(STORE_HISTORY).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // IndexedDB unavailable in restricted environments
  }
}

export async function listMatchHistory(limit = 30): Promise<MatchHistoryRecord[]> {
  try {
    const db = await openDb();
    const all = await new Promise<MatchHistoryRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_HISTORY, 'readonly');
      const req = tx.objectStore(STORE_HISTORY).getAll();
      req.onsuccess = () => resolve((req.result as MatchHistoryRecord[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    return all.sort((a, b) => b.playedAt - a.playedAt).slice(0, limit);
  } catch {
    return [];
  }
}
