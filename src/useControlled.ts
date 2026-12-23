import { useCallback, useEffect, useRef, useState } from 'react';

export type Update<T> = T | ((current: T) => T);

/**
 * State that the host can take over: with `value` the host has it, without it the viewer does. Either
 * way, `onChange` hears about changes that the viewer makes. The setter keeps its identity.
 */
export function useControlled<T>(
  value: T | undefined,
  initial: T | (() => T),
  onChange?: (next: T) => void,
): [T, (update: Update<T>) => void] {
  const [own, setOwn] = useState(initial);
  const current = value === undefined ? own : value;
  // Several updates can come before React renders again; each has to start from the one before.
  const latest = useRef({ current, onChange, controlled: value !== undefined });
  useEffect(() => {
    latest.current = { current, onChange, controlled: value !== undefined };
  });
  const set = useCallback((update: Update<T>) => {
    const state = latest.current;
    const next = typeof update === 'function' ? (update as (current: T) => T)(state.current) : update;
    if (Object.is(next, state.current)) return;
    state.current = next;
    if (!state.controlled) setOwn(() => next);
    state.onChange?.(next);
  }, []);
  return [current, set];
}
