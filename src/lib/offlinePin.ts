// Lets the PIN screen work without internet.
// After you unlock once online, we keep a scrambled (hashed) copy of the PIN
// on this device. The real PIN is never stored, only the hash.

const PIN_HASH_KEY = 'trackrakho_pin_hash_v1';
const UNLOCKED_UNTIL_KEY = 'trackrakho_unlocked_until';
const UNLOCK_MINUTES = 60; // same 1 hour as the online session

const toHex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

const hashPin = async (pin: string, salt: string) => {
  const bytes = new TextEncoder().encode(`${salt}:${pin}`);
  return toHex(await crypto.subtle.digest('SHA-256', bytes));
};

// Call after a successful online unlock
export const rememberPin = async (pin: string) => {
  try {
    const salt = crypto.getRandomValues(new Uint32Array(4)).join('-');
    const hash = await hashPin(pin, salt);
    localStorage.setItem(PIN_HASH_KEY, JSON.stringify({ salt, hash }));
  } catch {
    // no crypto / storage: offline unlock just won't be available
  }
};

// 'ok' | 'wrong' | 'not-set-up' (never unlocked online on this device)
export const checkPinOffline = async (pin: string): Promise<'ok' | 'wrong' | 'not-set-up'> => {
  try {
    const saved = JSON.parse(localStorage.getItem(PIN_HASH_KEY) || 'null');
    if (!saved?.salt || !saved?.hash) return 'not-set-up';
    return (await hashPin(pin, saved.salt)) === saved.hash ? 'ok' : 'wrong';
  } catch {
    return 'not-set-up';
  }
};

// Remember until when the app counts as unlocked (used when offline)
export const markUnlocked = (expiresAt?: number) => {
  try {
    localStorage.setItem(UNLOCKED_UNTIL_KEY, String(expiresAt || Date.now() + UNLOCK_MINUTES * 60_000));
  } catch {
    // ignore
  }
};

export const clearUnlocked = () => {
  try {
    localStorage.removeItem(UNLOCKED_UNTIL_KEY);
  } catch {
    // ignore
  }
};

export const isUnlockedOffline = () => {
  try {
    return Date.now() < Number(localStorage.getItem(UNLOCKED_UNTIL_KEY) || 0);
  } catch {
    return false;
  }
};
