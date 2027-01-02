import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Lock, ShieldCheck, TriangleAlert } from 'lucide-react';
import {
  clearSession,
  hasValidSession,
  isPinConfigured,
  isValidPin,
  lockedUntil,
  registerFailure,
  remainingAttempts,
  resetFailures,
  startSession,
  verifyPin,
} from '../lib/pinAccess';

function formatWait(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  if (seconds < 60) return `${seconds} secondi`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? '1 minuto' : `${minutes} minuti`;
}

// PIN unico uguale su ogni dispositivo: chi ha solo il link vede questa
// schermata e non può impostare un proprio PIN. Se l'impronta non è
// configurata nel codice, l'app resta bloccata per tutti.
export const PinGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const configured = isPinConfigured();
  const [unlocked, setUnlocked] = useState<boolean>(() => hasValidSession());
  const [pin, setPinValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [lockRemaining, setLockRemaining] = useState<number>(() => Math.max(0, lockedUntil() - Date.now()));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!unlocked) inputRef.current?.focus();
  }, [unlocked]);

  useEffect(() => {
    if (lockRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setLockRemaining(Math.max(0, lockedUntil() - Date.now()));
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockRemaining]);

  // Strumenti > Blocca ora (evento lanciato da ToolsMenuModal).
  useEffect(() => {
    const onLock = () => {
      clearSession();
      setUnlocked(false);
      setPinValue('');
      setError('');
      window.setTimeout(() => inputRef.current?.focus(), 50);
    };
    window.addEventListener('turni:pin-lock', onLock);
    return () => window.removeEventListener('turni:pin-lock', onLock);
  }, []);

  const submit = useCallback(async (value: string) => {
    if (!isValidPin(value) || busy || !configured) return;
    if (lockedUntil() > Date.now()) {
      setLockRemaining(lockedUntil() - Date.now());
      setPinValue('');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const ok = await verifyPin(value);
      if (!ok) {
        const lockMs = registerFailure();
        setPinValue('');
        if (lockMs > 0) {
          setLockRemaining(lockMs);
          setError(`Troppi tentativi errati. Riprova tra ${formatWait(lockMs)}.`);
        } else {
          const left = remainingAttempts();
          setError(left === 1 ? 'PIN errato. Ultimo tentativo prima del blocco temporaneo.' : `PIN errato. Tentativi rimasti: ${left}.`);
        }
        return;
      }
      resetFailures();
      startSession();
      setUnlocked(true);
      setPinValue('');
    } finally {
      setBusy(false);
    }
  }, [busy, configured]);

  const appendDigit = (digit: string) => {
    if (busy || lockRemaining > 0 || pin.length >= 4) return;
    const next = pin + digit;
    setPinValue(next);
    setError('');
    if (next.length === 4) void submit(next);
  };

  const backspace = () => {
    if (busy) return;
    setPinValue((current) => current.slice(0, -1));
    setError('');
  };

  if (unlocked && configured) return <>{children}</>;

  const locked = lockRemaining > 0;

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#090d16] text-slate-100">
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d16]/95 p-4 backdrop-blur-xl">
        <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-blue-600/25 blur-[110px]" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-purple-600/20 blur-[110px]" aria-hidden="true" />
        <main className="relative w-full max-w-sm rounded-3xl border border-slate-700/70 bg-slate-900/90 p-6 shadow-2xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-500/30 bg-blue-500/15 text-blue-300">
            {configured ? <Lock className="h-7 w-7" /> : <TriangleAlert className="h-7 w-7 text-amber-300" />}
          </div>
          <h1 className="text-center text-xl font-bold text-white">
            {configured ? 'Turni Corvetto è bloccata' : 'Accesso non ancora configurato'}
          </h1>
          <p className="mt-2 text-center text-sm leading-relaxed text-slate-300">
            {configured
              ? 'Inserisci il PIN di 4 cifre per accedere a turni, ferie e strumenti.'
              : 'Il PIN di accesso non è ancora stato configurato nel codice, quindi l’app resta bloccata. Genera l’impronta del PIN e inseriscila nella configurazione prima di pubblicare.'}
          </p>

          {configured && (
            <>
              <div className="mt-6 flex justify-center gap-3" aria-hidden="true">
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    className={`h-3.5 w-3.5 rounded-full border transition ${
                      pin.length > index ? 'border-blue-400 bg-blue-400' : 'border-slate-500 bg-transparent'
                    }`}
                  />
                ))}
              </div>

              <label className="sr-only" htmlFor="turni-pin-input">PIN di 4 cifre</label>
              <input
                id="turni-pin-input"
                ref={inputRef}
                value={pin}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={4}
                disabled={busy || locked}
                onChange={(event) => {
                  const next = event.target.value.replace(/\D/g, '').slice(0, 4);
                  setPinValue(next);
                  setError('');
                  if (next.length === 4) void submit(next);
                }}
                className="sr-only"
              />

              {locked ? (
                <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-center text-sm text-amber-200" role="alert">
                  Accesso temporaneamente bloccato. Riprova tra {formatWait(lockRemaining)}.
                </p>
              ) : error ? (
                <p className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-center text-sm text-red-200" role="alert">
                  {error}
                </p>
              ) : busy ? (
                <p className="mt-4 text-center text-sm text-slate-400" aria-live="polite">Verifica in corso…</p>
              ) : (
                <p className="mt-4 text-center text-xs text-slate-500">La sessione resta attiva su questo dispositivo per 30 giorni.</p>
              )}

              <div className="mx-auto mt-5 grid max-w-[260px] grid-cols-3 gap-2.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    disabled={busy || locked}
                    onClick={() => appendDigit(digit)}
                    className="rounded-2xl border border-slate-700 bg-slate-800/80 py-3.5 text-lg font-semibold text-white transition hover:border-blue-500 hover:bg-slate-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {digit}
                  </button>
                ))}
                <span aria-hidden="true" />
                <button
                  type="button"
                  disabled={busy || locked}
                  onClick={() => appendDigit('0')}
                  className="rounded-2xl border border-slate-700 bg-slate-800/80 py-3.5 text-lg font-semibold text-white transition hover:border-blue-500 hover:bg-slate-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  0
                </button>
                <button
                  type="button"
                  disabled={busy || pin.length === 0}
                  onClick={backspace}
                  aria-label="Cancella ultima cifra"
                  className="flex items-center justify-center rounded-2xl border border-slate-700 bg-slate-800/80 py-3.5 text-slate-200 transition hover:border-blue-500 hover:bg-slate-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Delete className="h-5 w-5" />
                </button>
              </div>
            </>
          )}

          <p className="mt-5 flex items-start gap-2 text-left text-[11px] leading-relaxed text-slate-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              Il PIN è unico e uguale su ogni dispositivo: nel codice è presente solo la sua impronta protetta, mai le cifre.
            </span>
          </p>
        </main>
      </div>
    </div>
  );
};
