'use client';

import React, { useRef, useEffect } from 'react';
import { Lock } from 'lucide-react';

interface LockScreenProps {
  pinInput: string;
  setPinInput: (val: string) => void;
  pinError: boolean;
  errorText?: string;
  isVerifying?: boolean;
  onUnlock: (pin: string) => void;
}

export default function LockScreen({
  pinInput,
  setPinInput,
  pinError,
  errorText = 'Wrong password',
  isVerifying = false,
  onUnlock,
}: LockScreenProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [pinError]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isVerifying) return;
    // Allow digits only, max 4
    const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
    setPinInput(digits);

    if (digits.length === 4) {
      onUnlock(digits);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-bg p-4">
      {/* Soft accent glow in the background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[480px] -translate-x-1/2 rounded-full bg-accent-300/30 blur-3xl dark:bg-accent-500/15"
      />
      {/* Faint dotted paper texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.12]"
        style={{
          backgroundImage: 'radial-gradient(var(--line-strong) 1px, transparent 1px)',
          backgroundSize: '22px 22px',
          maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
        }}
      />

      <div className="animate-fade-up relative w-full max-w-sm rounded-[28px] border border-line bg-surface p-8 text-center shadow-pop">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.svg?v=2"
          alt="Track Rakho"
          className="mx-auto mb-5 size-14 rounded-2xl object-cover shadow-lift ring-1 ring-line"
        />

        <h1 className="page-title text-[30px] sm:text-[30px]">Track Rakho</h1>
        <p className="mt-2 mb-8 flex items-center justify-center gap-1.5 text-sm text-muted">
          <Lock className="size-3.5" />
          Enter your 4-digit PIN
        </p>

        {/* 4-digit PIN boxes backed by a single numeric input */}
        <div
          onClick={() => inputRef.current?.focus()}
          className={`relative flex cursor-text items-center justify-center gap-3 select-none ${
            pinError ? 'animate-shake' : ''
          }`}
        >
          <input
            ref={inputRef}
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={4}
            value={pinInput}
            onChange={handleChange}
            disabled={isVerifying}
            aria-label="4-digit PIN"
            className="absolute inset-0 h-full w-full cursor-text opacity-0"
          />

          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pinInput.length;
            const isActive = idx === pinInput.length && !isVerifying;
            return (
              <div
                key={idx}
                className={`grid size-14 place-items-center rounded-2xl border-[1.5px] transition-all duration-150 ${
                  pinError
                    ? 'border-rose-400 bg-rose-50 dark:border-rose-500/60 dark:bg-rose-500/10'
                    : isActive
                      ? 'border-accent-500 bg-surface ring-4 ring-accent-500/15'
                      : filled
                        ? 'border-accent-300 bg-accent-50 dark:border-accent-500/50 dark:bg-accent-500/10'
                        : 'border-line bg-surface-2'
                }`}
              >
                {filled && <span className="size-3 rounded-full bg-ink" />}
                {isActive && !filled && (
                  <span className="h-5 w-[2px] animate-pulse rounded-full bg-accent-500" />
                )}
              </div>
            );
          })}
        </div>

        {/* Status / Error message */}
        <div className="mt-6 flex h-6 items-center justify-center">
          {isVerifying ? (
            <div className="flex items-center gap-2 text-xs font-semibold text-accent-700 dark:text-accent-300">
              <span className="size-3.5 animate-spin rounded-full border-2 border-accent-500 border-t-transparent" />
              Checking...
            </div>
          ) : pinError ? (
            <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">{errorText}</p>
          ) : (
            <p className="text-xs text-muted">Your planner unlocks for one hour.</p>
          )}
        </div>
      </div>
    </div>
  );
}
