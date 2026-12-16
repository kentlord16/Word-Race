// Little bursts of feedback: coins that fly from where you claimed them into
// your coin counter, the way the best casual games pay out.
import { flushSync } from 'react-dom';
import { ART } from './art';
import { sfx } from './sound';

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Coins burst out of `from` and fly to the coin counter on screen (the shop
 * pill on Home, the coin count on Rewards and Shop). Purely decorative.
 */
export function flyCoins(from: Element | null | undefined, count = 8) {
  if (!from || reduced() || typeof document === 'undefined') return;
  const to = document.querySelector('.coin-pill, .badges-count, .coin-row .coin-stack');
  if (!to) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const sx = a.left + a.width / 2;
  const sy = a.top + a.height / 2;
  const dx = b.left + Math.min(22, b.width / 2) - sx;
  const dy = b.top + b.height / 2 - sy;
  let landed = 0;
  for (let i = 0; i < count; i++) {
    const img = document.createElement('img');
    img.src = ART.coin;
    img.alt = '';
    img.className = 'fly-coin';
    img.style.left = `${sx}px`;
    img.style.top = `${sy}px`;
    document.body.appendChild(img);
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const r = 40 + Math.random() * 45;
    const ox = Math.cos(angle) * r;
    const oy = Math.sin(angle) * r - 20;
    const anim = img.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.3)', opacity: 0 },
        { transform: `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px)) scale(1.1)`, opacity: 1, offset: 0.28 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.55)`, opacity: 1 },
      ],
      { duration: 650 + i * 45, easing: 'cubic-bezier(0.55, 0, 0.45, 1)', fill: 'forwards' },
    );
    anim.onfinish = () => {
      img.remove();
      landed++;
      if (landed === 1 || landed === count) sfx.coin();
      to.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 160 });
    };
  }
}

/** Cross-fade to a new screen where the browser can (tab switches); an instant swap elsewhere. */
export function withTransition(update: () => void) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (!doc.startViewTransition || reduced()) return update();
  doc.startViewTransition(() => flushSync(update));
}
