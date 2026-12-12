import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { MAX_SHIELDS, SHIELD_PRICE } from '../game';
import { THEMES, type Theme } from '../themes';
import { TOWER_STYLES, type TowerStyle, styleOf } from '../towerStyles';
import { type Saved } from '../store';
import { MYSTERY_PRICE, type MysteryPrize } from '../rewards';
import { PRODUCTS, type Product, type ProductId, storeAvailable } from '../monetize';
import { useFocusTrap } from '../useFocusTrap';
import { sfx } from '../sound';

const PRODUCT_ICONS: Record<ProductId, string> = {
  starter_pack: '🚀',
  remove_ads: '🚫',
  coins_small: '💰',
  coins_medium: '🧰',
  coins_large: '🏦',
  tower_club: '👑',
};

/** Spend coins on tile themes. */
export interface ShopProps {
  saved: Saved;
  onBuy: (t: Theme) => void;
  onEquip: (t: Theme) => void;
  onBuyStyle: (t: TowerStyle) => void;
  onEquipStyle: (t: TowerStyle) => void;
  onShield: () => void;
  /** Pay for and open a mystery chest; returns what was inside, or null if it couldn't be bought. */
  onMystery: () => MysteryPrize | null;
  /** Buy a real-money product through the app store; resolves true once granted. */
  onPurchase: (p: Product) => Promise<boolean>;
  tabs: ReactNode;
}

export function Shop({ saved, onBuy, onEquip, onBuyStyle, onEquipStyle, onShield, onMystery, onPurchase, tabs }: ShopProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  async function purchase(p: Product) {
    if (!storeAvailable()) {
      setNote('Purchases open in the App Store and Google Play versions of Word Tower.');
      return;
    }
    setBusy(p.id);
    const ok = await onPurchase(p);
    setBusy(null);
    setNote(ok ? `Thanks! ${p.name} is yours.` : null);
  }
  const [opening, setOpening] = useState<MysteryPrize | 'shaking' | null>(null);
  // The prize is paid the moment the chest is bought; the shake is just for show,
  // so leaving mid-animation can't lose anything.
  const revealTimer = useRef(0);
  useEffect(() => () => clearTimeout(revealTimer.current), []);
  function open() {
    if (saved.coins < MYSTERY_PRICE || opening) return;
    const prize = onMystery();
    if (!prize) return;
    setOpening('shaking');
    sfx.spin();
    revealTimer.current = window.setTimeout(() => {
      setOpening(prize);
      sfx.chest(prize.kind === 'theme' ? 'jackpot' : prize.kind === 'shield' || (prize.kind === 'coins' && prize.amount >= 200) ? 'epic' : 'rare');
    }, 1300);
  }
  return (
    <main className="screen badges-screen shop-screen">
      <header className="badges-head">
        <h1>Shop</h1>
        <span className="badges-count">🪙 {saved.coins.toLocaleString()}</span>
      </header>
      <section className="shield-card mystery-card">
        <span className="shield-icon" aria-hidden="true">
          🎁
        </span>
        <div>
          <strong>Mystery chest</strong>
          <small>Coins (up to 400), a streak shield, or a tile theme you don't own yet.</small>
          <small className="odds">Odds: coins 70% (40–120: 55%, 200–400: 15%) · shield 18% · theme 12%</small>
        </div>
        <button className="btn primary theme-btn" onClick={open} disabled={saved.coins < MYSTERY_PRICE || !!opening}>
          🪙{MYSTERY_PRICE}
        </button>
      </section>
      {opening && <MysteryReveal prize={opening} onClose={() => setOpening(null)} />}
      <section className="shield-card">
        <span className="shield-icon" aria-hidden="true">
          🛡️
        </span>
        <div>
          <strong>Streak shield</strong>
          <small>Saves your daily streak if the tower falls or you miss a day. Used automatically.</small>
          <span className="shield-held" aria-label={`${saved.shields} of ${MAX_SHIELDS} held`}>
            {Array.from({ length: MAX_SHIELDS }, (_, i) => (
              <i key={i} className={i < saved.shields ? 'held' : ''} />
            ))}
            {saved.shields}/{MAX_SHIELDS} held
          </span>
        </div>
        <button className="btn primary theme-btn" onClick={onShield} disabled={saved.shields >= MAX_SHIELDS || saved.coins < SHIELD_PRICE}>
          {saved.shields >= MAX_SHIELDS ? 'Full' : `🪙${SHIELD_PRICE}`}
        </button>
      </section>
      <h2 className="section-title">Premium</h2>
      <ul className="premium">
        {PRODUCTS.map((p) => {
          const owned = (p.id === 'remove_ads' && saved.noAds) || (p.id === 'starter_pack' && saved.starterPack) || (p.subscription && saved.clubUntil > Date.now());
          return (
            <li key={p.id} className={`premium-item${p.subscription ? ' club' : ''}${p.id === 'starter_pack' ? ' starter' : ''}`}>
              <span className="premium-icon" aria-hidden="true">
                {PRODUCT_ICONS[p.id]}
              </span>
              <span className="daily-text">
                <strong>{p.name}</strong>
                <small>{p.blurb}</small>
              </span>
              <button className="btn primary theme-btn" disabled={!!owned || busy === p.id} onClick={() => purchase(p)}>
                {owned ? '✓' : p.price}
              </button>
            </li>
          );
        })}
      </ul>
      {note && <p className="muted shop-note">{note}</p>}
      <h2 className="section-title">Tile themes</h2>
      <p className="muted shop-note">Recolour your board and keyboard. Earn coins from words, combos, chests, missions and the daily spin.</p>
      <ul className="theme-grid">
        {THEMES.map((t) => {
          const owned = saved.owned.includes(t.id);
          const equipped = saved.theme === t.id;
          const short = t.price - saved.coins;
          return (
            <li key={t.id} className={`theme-card${equipped ? ' equipped' : ''}`} data-theme={t.id}>
              <span className="theme-tiles" aria-hidden="true">
                <i className="tile hit">W</i>
                <i className="tile near">O</i>
                <i className="tile miss">W</i>
              </span>
              <strong>{t.name}</strong>
              <small>{t.blurb}</small>
              {equipped ? (
                <span className="theme-state">✓ In use</span>
              ) : owned ? (
                <button className="btn secondary theme-btn" onClick={() => onEquip(t)}>
                  Use
                </button>
              ) : (
                <button className="btn primary theme-btn" onClick={() => onBuy(t)} disabled={short > 0}>
                  {short > 0 ? `🪙${t.price} · need ${short}` : `Buy · 🪙${t.price}`}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <h2 className="section-title">Tower styles</h2>
      <p className="muted shop-note">Build your tower in new colours, on results and on the picture you share.</p>
      <ul className="theme-grid">
        {TOWER_STYLES.map((t) => {
          const owned = t.price === 0 || saved.owned.includes(t.id);
          const equipped = styleOf(saved.towerStyle).id === t.id;
          const short = t.price - saved.coins;
          return (
            <li key={t.id} className={`theme-card style-card${equipped ? ' equipped' : ''}`}>
              <span className="style-stack" aria-hidden="true">
                {t.bricks.slice(0, 4).map((c, i) => (
                  <i key={i} style={{ '--c': c, '--lip': t.lips[i], '--i': i } as CSSProperties} />
                ))}
              </span>
              <strong>{t.name}</strong>
              <small>{t.blurb}</small>
              {equipped ? (
                <span className="theme-state">✓ In use</span>
              ) : owned ? (
                <button className="btn secondary theme-btn" onClick={() => onEquipStyle(t)}>
                  Use
                </button>
              ) : (
                <button className="btn primary theme-btn" onClick={() => onBuyStyle(t)} disabled={short > 0}>
                  {short > 0 ? `🪙${t.price} · need ${short}` : `Buy · 🪙${t.price}`}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {tabs}
    </main>
  );
}

function MysteryReveal({ prize, onClose }: { prize: MysteryPrize | 'shaking'; onClose: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  useFocusTrap(card);
  const shaking = prize === 'shaking';
  const theme = !shaking && prize.kind === 'theme' ? THEMES.find((t) => t.id === prize.id) : undefined;
  return (
    <div className="pause-sheet" role="dialog" aria-modal="true" aria-labelledby="mystery-title">
      <div className="pause-card mystery-reveal" ref={card}>
        <span className={`mystery-box${shaking ? ' shaking' : ' open'}`} aria-hidden="true">
          {shaking ? '🎁' : prize.kind === 'coins' ? '🪙' : prize.kind === 'shield' ? '🛡️' : '🎨'}
        </span>
        <h2 id="mystery-title">
          {shaking ? 'Opening…' : prize.kind === 'coins' ? `+${prize.amount} coins` : prize.kind === 'shield' ? 'Streak shield!' : `${theme?.name} theme!`}
        </h2>
        {!shaking && (
          <>
            <p className="muted">
              {prize.kind === 'coins'
                ? 'Added to your coins.'
                : prize.kind === 'shield'
                  ? 'It will save your streak the next time you need it.'
                  : "It's yours — and it's on now."}
            </p>
            <button className="btn primary big" onClick={onClose} autoFocus>
              Nice!
            </button>
          </>
        )}
      </div>
    </div>
  );
}
