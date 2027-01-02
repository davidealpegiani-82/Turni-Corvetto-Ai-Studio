import assert from 'node:assert/strict';
import test from 'node:test';

// Storage locale fittizio: i test non toccano browser né backend.
const store = new Map<string, string>();
(globalThis as any).window = {
  localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  },
};

const {
  PIN_MAX_ATTEMPTS,
  clearSession,
  hasValidSession,
  isPinConfigured,
  isValidPin,
  lockedUntil,
  registerFailure,
  resetFailures,
  startSession,
  verifyPin,
} = await import('./pinAccess.ts');
import type { PinConfig } from './pinConfig.ts';

// Impronta di test generata con lo stesso algoritmo del generatore locale
// (PBKDF2-SHA256, 600.000 iterazioni) per un PIN noto solo ai test.
async function makeConfig(pin: string): Promise<PinConfig> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: 600_000 },
    key,
    256,
  );
  const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
  return {
    version: 1,
    algorithm: 'PBKDF2-SHA256',
    iterations: 600_000,
    salt: b64(salt),
    hash: b64(new Uint8Array(bits)),
  };
}

test('PIN unico: senza configurazione l’app resta bloccata', async () => {
  store.clear();
  assert.equal(isValidPin('1234'), true);
  assert.equal(isValidPin('123'), false);
  assert.equal(isValidPin('12a4'), false);
  assert.equal(isPinConfigured(null), false);
  assert.equal(await verifyPin('1234', null), false);
  assert.equal(hasValidSession(Date.now(), null), false);
  // Placeholder o valori malformati: mai aperto.
  assert.equal(isPinConfigured({ version: 1, algorithm: 'PBKDF2-SHA256', iterations: 600_000, salt: 'x', hash: 'y' } as PinConfig), false);
  assert.equal(isPinConfigured({ version: 1, algorithm: 'PBKDF2-SHA256', iterations: 1_000, salt: Buffer.alloc(16).toString('base64'), hash: Buffer.alloc(32).toString('base64') }), false);
});

test('PIN unico: verifica contro impronta e sessione legata alla configurazione', async () => {
  store.clear();
  const config = await makeConfig('2468');
  assert.equal(isPinConfigured(config), true);
  assert.equal(JSON.stringify(config).includes('2468'), false, 'il PIN non deve stare nella configurazione');
  assert.equal(await verifyPin('2468', config), true);
  assert.equal(await verifyPin('1357', config), false);

  startSession(1_000, config);
  assert.equal(hasValidSession(2_000, config), true);
  // Se il PIN cambia (nuova impronta), la vecchia sessione non vale più.
  const other = await makeConfig('1357');
  assert.equal(hasValidSession(2_000, other), false);
  clearSession();
  assert.equal(hasValidSession(2_000, config), false);
});

test('PIN unico: blocco temporaneo dopo tentativi errati', () => {
  store.clear();
  const now = 100_000;
  for (let i = 1; i < PIN_MAX_ATTEMPTS; i += 1) {
    assert.equal(registerFailure(now), 0);
  }
  const lockMs = registerFailure(now);
  assert.ok(lockMs > 0);
  assert.equal(lockedUntil(now), now + lockMs);
  assert.equal(lockedUntil(now + lockMs + 1), 0);
  resetFailures();
  assert.equal(lockedUntil(now), 0);
});
