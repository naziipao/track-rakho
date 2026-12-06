'use client';

// Pull down from the top of the page to reload the app.
// Home screen apps (especially on iPhone) have no reload button, so this is
// how you get the latest code and data. Before reloading we ask the service
// worker to check for a new version, so code changes show up too.
// (Changes made offline are stored on the phone and sync after the reload.)

import { useEffect, useRef, useState } from 'react';

const THRESHOLD = 70; // how far (px) you need to pull before it reloads
const MAX_PULL = 130; // the indicator stops moving after this

export default function PullToRefresh() {
  const [pull, setPull] = useState(0); // current pull distance
  const [refreshing, setRefreshing] = useState(false);
  const [dragging, setDragging] = useState(false); // finger is down and pulling
  const startY = useRef<number | null>(null);
  const pullRef = useRef(0);
  const refreshingRef = useRef(false);

  useEffect(() => {
    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      // only when the page is scrolled all the way to the top
      if (window.scrollY > 0) return;
      // not inside popups, the side drawer or the bottom bar (they are "fixed")
      const target = e.target as Element | null;
      if (target?.closest('.fixed')) return;
      startY.current = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startY.current === null) return;
      const dy = e.touches[0].clientY - startY.current;

      // moving up, or the page started scrolling: cancel the pull
      if (dy <= 0 || window.scrollY > 0) {
        pullRef.current = 0;
        setPull(0);
        return;
      }

      // stop the page itself from bouncing while we pull
      if (e.cancelable) e.preventDefault();

      // a bit of resistance so it feels like a rubber band
      const distance = Math.min(MAX_PULL, dy * 0.5);
      setDragging(true);
      pullRef.current = distance;
      setPull(distance);
    };

    const onTouchEnd = async () => {
      if (startY.current === null) return;
      startY.current = null;
      setDragging(false);

      if (pullRef.current < THRESHOLD) {
        pullRef.current = 0;
        setPull(0);
        return;
      }

      // pulled far enough: refresh
      refreshingRef.current = true;
      setRefreshing(true);
      setPull(THRESHOLD);

      try {
        // ask the service worker to check for new code (with a time limit)
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg && navigator.onLine) {
          await Promise.race([reg.update(), new Promise((r) => setTimeout(r, 3000))]);
        }
      } catch {
        // offline or no service worker: just reload
      }
      window.location.reload();
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  if (pull === 0 && !refreshing) return null;

  const progress = Math.min(1, pull / THRESHOLD);
  const ready = progress >= 1;
  const circumference = 2 * Math.PI * 12;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-[70] flex flex-col items-center"
      style={{
        top: 'env(safe-area-inset-top)',
        transform: `translateY(${pull - 44}px)`,
        transition: dragging ? 'none' : 'transform 0.25s ease',
      }}
    >
      <div
        className={`grid size-11 place-items-center rounded-full border border-line bg-surface shadow-lift transition-transform duration-150 ${
          ready ? 'scale-110' : ''
        }`}
        style={{ opacity: Math.max(0.3, progress) }}
      >
        <svg viewBox="0 0 32 32" className={`size-7 -rotate-90 ${refreshing ? 'animate-spin' : ''}`}>
          <circle cx="16" cy="16" r="12" fill="none" strokeWidth="3.5" className="stroke-surface-3" />
          <circle
            cx="16"
            cy="16"
            r="12"
            fill="none"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={refreshing ? circumference * 0.7 : circumference * (1 - progress)}
            className="stroke-accent-500"
          />
        </svg>
      </div>
      <span
        className="mt-2 rounded-full bg-surface/90 px-2.5 py-1 text-[11px] font-bold text-ink-2 shadow-card backdrop-blur-sm"
        style={{ opacity: progress }}
      >
        {refreshing ? 'Updating…' : ready ? 'Release to refresh' : 'Pull to refresh'}
      </span>
    </div>
  );
}
