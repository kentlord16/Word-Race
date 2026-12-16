import { useEffect, useRef, useState } from 'react';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A coin total that rolls up when it grows (in step with coins flying in from
 * a payout) and drops at once when coins are spent.
 */
export function CoinCount({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const last = useRef(value);
  useEffect(() => {
    const from = last.current;
    last.current = value;
    if (value <= from || reduced()) {
      setShown(value);
      return;
    }
    // Wait for the first flying coins to land (and for any open dialog, like
    // the prize wheel, to close), then count up.
    let start = performance.now() + 450;
    const duration = Math.min(900, 350 + (value - from) * 2);
    let frame = requestAnimationFrame(function step(now) {
      if (document.querySelector('[aria-modal="true"]')) start = now + 450;
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      setShown(Math.round(from + (value - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => {
      cancelAnimationFrame(frame);
      setShown(value);
    };
  }, [value]);
  return <>{shown.toLocaleString()}</>;
}
