'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';

const reducedQuery = '(prefers-reduced-motion: reduce)';
function subscribeReduced(change: () => void) {
  const media = matchMedia(reducedQuery);
  media.addEventListener('change', change);
  return () => media.removeEventListener('change', change);
}
function subscribeVisibility(change: () => void) {
  document.addEventListener('visibilitychange', change);
  return () => document.removeEventListener('visibilitychange', change);
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribeReduced, () => matchMedia(reducedQuery).matches, () => false);
}

/** True while the figure is on screen and the tab is visible. Demos only move then. */
export function useOnScreen(root: RefObject<HTMLElement | null>) {
  const [visible, setVisible] = useState(false);
  const documentVisible = useSyncExternalStore(subscribeVisibility, () => !document.hidden, () => true);
  useEffect(() => {
    if (!root.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [root]);
  return visible && documentVisible;
}

/**
 * Explanatory clock for a demo. `time` only advances while the figure is on screen, the tab is
 * visible and the clock runs; it stops by itself at `duration`. With reduced motion every run
 * jumps straight to its end, so the demo shows its final state.
 */
export function useDemoClock(root: RefObject<HTMLElement | null>, duration: number) {
  const reduced = useReducedMotion();
  const onScreen = useOnScreen(root);
  const [time, setTime] = useState(0);
  const [running, setRunning] = useState(false);
  const durationRef = useRef(duration);
  useEffect(() => { durationRef.current = duration; }, [duration]);

  useEffect(() => {
    if (!running || !onScreen || reduced) return;
    let frame = 0;
    let previous: number | undefined;
    const tick = (now: number) => {
      if (previous !== undefined) {
        const delta = Math.min(100, now - previous);
        setTime(value => Math.min(value + delta, durationRef.current));
      }
      previous = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, onScreen, reduced]);

  // The run ends once the clock reaches the end.
  useEffect(() => {
    if (!running || time < duration) return;
    const end = window.setTimeout(() => setRunning(false), 0);
    return () => window.clearTimeout(end);
  }, [running, time, duration]);

  const start = useCallback(() => {
    if (reduced) { setTime(durationRef.current); setRunning(false); return; }
    setTime(0);
    setRunning(true);
  }, [reduced]);
  const stop = useCallback(() => setRunning(false), []);
  const reset = useCallback(() => { setTime(0); setRunning(false); }, []);

  return { time, running, start, stop, reset, reduced };
}

/** Characters of `text` written by `elapsed` ms at `perChar` ms each. */
export const typed = (text: string, elapsed: number, perChar = 45) =>
  text.slice(0, Math.max(0, Math.floor(elapsed / perChar)));
