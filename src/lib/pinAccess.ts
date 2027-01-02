// PIN unico di accesso a 4 cifre, uguale su ogni dispositivo.
//
// Il PIN è scelto da Davide e nel codice vive solo la sua impronta
// (salt + hash PBKDF2 lento in src/lib/pinConfig.ts). Chi riceve il link
// vede solo questa schermata: non può impostare un proprio PIN.
//
// Limite dichiarato e accettato: è un blocco lato client contro curiosi
// e apertura casuale del link, non autenticazione vera. Un tecnico
// determinato può aggirare la pagina o cercare i dati alla sorgente;
// la protezione vera richiede autenticazione e regole sul backend
// (vedi docs/PIN_E_SICUREZZA.md). Firebase non viene toccato da questo PIN.

import { PIN_CONFIG, type PinConfig } from './pinConfig';

export const PIN_SESSION_KEY = 'turni-pin-session-v2';
export const PIN_ATTEMPTS_KEY = 'turni-pin-attempts-v2';
export const PIN_SESSION_DAYS = 30;
export const PIN_MAX_ATTEMPTS = 5;
export const PIN_MIN_ITERATIONS = 600_000;

const SESSION_MS = PIN_SESSION_DAYS * 24 * 60 * 60 * 1000;
const BASE_LOCK_MS = 30_000;
const MAX_LOCK_MS = 15 * 60_000;

interface PinSession {
  expiresAt: number;
  // Lega la sessione all'impronta corrente: se il PIN viene cambiato
  // (nuova impronta nel codice), le vecchie sessioni non valgono più.
  configHash: string;
}

interface PinAttempts {
  failures: number;
  lockedUntil: number;
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson<T>(key: string): T | null {
  try {
    const raw = storage()?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    storage()?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function removeKey(key: string): void {
  try {
    storage()?.removeItem(key);
  } catch {
    // Storage non disponibile: la sessione resta solo in memoria.
  }
}

function fromBase64(value: string): Uint8Array | null {
  try {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

/** La configurazione è presente e ben formata? Se no, l'app resta bloccata. */
export function isPinConfigured(config: PinConfig | null = PIN_CONFIG): config is PinConfig {
  if (!config || config.version !== 1 || config.algorithm !== 'PBKDF2-SHA256') return false;
  if (!Number.isInteger(config.iterations) || config.iterations < PIN_MIN_ITERATIONS) return false;
  const salt = typeof config.salt === 'string' ? fromBase64(config.salt) : null;
  const hash = typeof config.hash === 'string' ? fromBase64(config.hash) : null;
  return Boolean(salt && salt.length === 16 && hash && hash.length === 32);
}

async function deriveHash(pin: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** Verifica il PIN contro l'impronta unica configurata nel codice. */
export async function verifyPin(pin: string, config: PinConfig | null = PIN_CONFIG): Promise<boolean> {
  if (!isValidPin(pin) || !isPinConfigured(config)) return false;
  try {
    const salt = fromBase64(config.salt);
    const expected = fromBase64(config.hash);
    if (!salt || !expected) return false;
    const candidate = await deriveHash(pin, salt, config.iterations);
    return constantTimeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function startSession(now = Date.now(), config: PinConfig | null = PIN_CONFIG): void {
  if (!isPinConfigured(config)) return;
  writeJson(PIN_SESSION_KEY, { expiresAt: now + SESSION_MS, configHash: config.hash } satisfies PinSession);
}

export function hasValidSession(now = Date.now(), config: PinConfig | null = PIN_CONFIG): boolean {
  if (!isPinConfigured(config)) return false;
  const session = readJson<PinSession>(PIN_SESSION_KEY);
  return Boolean(session && session.expiresAt > now && session.configHash === config.hash);
}

export function clearSession(): void {
  removeKey(PIN_SESSION_KEY);
}

export function lockedUntil(now = Date.now()): number {
  const attempts = readJson<PinAttempts>(PIN_ATTEMPTS_KEY);
  if (!attempts || attempts.lockedUntil <= now) return 0;
  return attempts.lockedUntil;
}

/** Registra un tentativo errato e restituisce i millisecondi di blocco residui. */
export function registerFailure(now = Date.now()): number {
  const previous = readJson<PinAttempts>(PIN_ATTEMPTS_KEY);
  const failures = (previous?.failures ?? 0) + 1;
  let lockMs = 0;
  if (failures >= PIN_MAX_ATTEMPTS) {
    const exponent = failures - PIN_MAX_ATTEMPTS;
    lockMs = Math.min(BASE_LOCK_MS * 2 ** exponent, MAX_LOCK_MS);
  }
  writeJson(PIN_ATTEMPTS_KEY, { failures, lockedUntil: now + lockMs } satisfies PinAttempts);
  return lockMs;
}

export function resetFailures(): void {
  removeKey(PIN_ATTEMPTS_KEY);
}

export function remainingAttempts(): number {
  const attempts = readJson<PinAttempts>(PIN_ATTEMPTS_KEY);
  return Math.max(0, PIN_MAX_ATTEMPTS - (attempts?.failures ?? 0));
}
