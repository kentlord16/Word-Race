import { type RefObject, useEffect, useRef } from 'react';

/** Keep keyboard focus inside a dialog while it's open, and put it back afterwards. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active = true) {
  // Read during render, before the dialog's autoFocus moves focus into it.
  const opener = useRef<HTMLElement | null>(null);
  if (active && !opener.current) opener.current = document.activeElement as HTMLElement | null;
  if (!active) opener.current = null;
  useEffect(() => {
    if (!active) return;
    const before = opener.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !ref.current.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, [ref, active]);
}
