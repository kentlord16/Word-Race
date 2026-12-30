import { type RefObject, useEffect, useRef } from 'react';

/**
 * Keep keyboard focus inside a dialog while it's open, and put it back afterwards.
 * `onEscape` closes the dialog from the keyboard.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active = true, onEscape?: () => void) {
  const escape = useRef(onEscape);
  escape.current = onEscape;
  // Read during render, before the dialog's autoFocus moves focus into it.
  const opener = useRef<HTMLElement | null>(null);
  if (active && !opener.current && typeof document !== 'undefined') opener.current = document.activeElement as HTMLElement | null;
  if (!active) opener.current = null;
  useEffect(() => {
    if (!active) return;
    const before = opener.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && escape.current) {
        e.preventDefault();
        escape.current();
        return;
      }
      if (e.key !== 'Tab' || !ref.current) return;
      const items = [...ref.current.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], summary, [tabindex]')];
      const activeItems = items.filter(item => item.tabIndex >= 0 && !item.matches(':disabled') &&
        !item.closest('[inert], [hidden]') && item.getClientRects().length > 0);
      if (!activeItems.length) {
        e.preventDefault();
        return;
      }
      const first = activeItems[0];
      const last = activeItems[activeItems.length - 1];
      const outside = !activeItems.some(item => item === document.activeElement);
      if (e.shiftKey && (outside || document.activeElement === first)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (outside || document.activeElement === last)) {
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
