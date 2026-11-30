// Client-side AES-256-GCM encryption with PBKDF2 key derivation using Web Crypto API

const PBKDF2_ITERATIONS = 120_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveKey(passcode: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVaultJson(
  plainJson: string,
  passcode: string
): Promise<{ salt: string; iv: string; ciphertext: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passcode, salt);

  const encoder = new TextEncoder();
  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    encoder.encode(plainJson)
  );

  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encryptedBuffer)),
  };
}

export async function decryptVaultJson(
  payload: { salt: string; iv: string; ciphertext: string },
  passcode: string
): Promise<string> {
  const salt = base64ToBytes(payload.salt);
  const iv = base64ToBytes(payload.iv);
  const ciphertext = base64ToBytes(payload.ciphertext);
  const key = await deriveKey(passcode, salt);

  const decryptedBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );

  const decoder = new TextDecoder();
  return decoder.decode(decryptedBuffer);
}

export interface PasswordStrengthResult {
  score: 1 | 2 | 3 | 4;
  label: string;
  tone: 'danger' | 'warning' | 'info' | 'positive';
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password || password.length < 8) {
    return { score: 1, label: 'อ่อนแอ', tone: 'danger' };
  }

  let points = 0;
  if (password.length >= 10) points += 1;
  if (password.length >= 14) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^A-Za-z0-9]/.test(password)) points += 1;

  if (points <= 2) {
    return { score: 2, label: 'ปานกลาง', tone: 'warning' };
  }
  if (points <= 3) {
    return { score: 3, label: 'ปลอดภัยดี', tone: 'info' };
  }
  return { score: 4, label: 'แข็งแรงมาก', tone: 'positive' };
}

export interface GeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}

export function generateSecurePassword(options: GeneratorOptions): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const syms = '!@#$%&*+-=?';

  let pool = '';
  const mandatory: string[] = [];

  if (options.uppercase) {
    pool += upper;
    mandatory.push(upper[crypto.getRandomValues(new Uint32Array(1))[0] % upper.length]);
  }
  if (options.lowercase) {
    pool += lower;
    mandatory.push(lower[crypto.getRandomValues(new Uint32Array(1))[0] % lower.length]);
  }
  if (options.numbers) {
    pool += digits;
    mandatory.push(digits[crypto.getRandomValues(new Uint32Array(1))[0] % digits.length]);
  }
  if (options.symbols) {
    pool += syms;
    mandatory.push(syms[crypto.getRandomValues(new Uint32Array(1))[0] % syms.length]);
  }

  if (!pool) {
    pool = lower + digits;
  }

  const targetLength = Math.max(options.length, mandatory.length, 6);
  const randomValues = crypto.getRandomValues(new Uint32Array(targetLength));
  const chars = [...mandatory];

  for (let i = mandatory.length; i < targetLength; i++) {
    chars.push(pool[randomValues[i] % pool.length]);
  }

  // Fisher-Yates shuffle with CSPRNG
  const shuffleValues = crypto.getRandomValues(new Uint32Array(chars.length));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = shuffleValues[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
