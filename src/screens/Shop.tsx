import { type CSSProperties, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { MAX_SHIELDS, SHIELD_PRICE, dailyNumber } from '../game';
import { THEMES, type Theme } from '../themes';
import { ALL_STYLES, RALLY_STYLES, TOWER_STYLES, type TowerStyle, ownsStyle, styleOf } from '../towerStyles';
import { ALBUM_GOAL, rallyAlbum } from '../rally';
import { type Saved } from '../store';
import { styleSets, type StyleSet } from '../styleSets';
import { PRODUCTS, type Product, priceOf, storeAvailable } from '../monetize';
import { connectStore, currentSponsor } from '../nativeStore';
import { previewTower } from '../towerPrint';
import { usePicture } from './ShareSheet';
import { drawFrame } from '../frames';
import { useFocusTrap } from '../useFocusTrap';
import { createPortal } from 'react-dom';
import { Icon, Check } from '../Icon';
import { CoinCount } from '../CoinCount';
import { UNLIMITED_PRICE, unlimitedLives } from '../campaign';
import { mmss, useNow } from './City';
import './shop.css';
import './styleSets.css';

/** A coin price: the coin icon, then the amount. */
const Price = ({ n }: { n: number }) => (
  <>
    <Icon name="coin" />
    {n.toLocaleString()}<span className="sr-only"> coins</span>
  </>
);

const categories = ['Towers', 'Tiles', 'Extras', 'Special'] as const;

/** Spend coins on permanent looks and gameplay extras. */
export interface ShopProps {
  saved: Saved;
  showStyles?: boolean;
  onBuy: (t: Theme) => void;
  onEquip: (t: Theme) => void;
  onBuyStyle: (t: TowerStyle) => void;
  onEquipStyle: (t: TowerStyle) => void;
  onShield: () => void;
  /** An hour of Tower City levels that spend no lives. */
  onBuyUnlimited: () => void;
  /** Buy exactly the reviewed items and equip both looks. */
  onBuySet: (offer: StyleSet) => void;
  /** Buy a real-money product through the app store; resolves true once granted. */
  onPurchase: (p: Product) => Promise<boolean>;
  /** Ask the store for past purchases; resolves to a line to show the player. */
  onRestore: () => Promise<string>;
  tabs: ReactNode;
}

export function Shop({
  saved,
  onBuy,
  onEquip,
  onBuyStyle,
  onEquipStyle,
  onShield,
  onBuyUnlimited,
  onBuySet,
  showStyles,
  onPurchase,
  onRestore,
  tabs,
}: ShopProps) {
  const [category, selectCategory] = useState<(typeof categories)[number]>(showStyles ? 'Special' : 'Towers');
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [preview, setPreview] = useState<TowerStyle | null>(null);
  async function purchase(p: Product) {
    if (busy || !priceOf(p.id) || (p.id === 'remove_ads' && !currentSponsor())) return;
    setBusy(p.id);
    setNote(null);
    try {
      const purchased = await onPurchase(p);
      setNote(purchased ? 'Yours to keep. Choose Use style whenever you’re ready.' :
        'Purchase unconfirmed. If you were charged, use Restore purchases.');
      if (!purchased) await connectStore();
    } finally {
      setBusy(null);
    }
  }
  return (
    <main className="screen badges-screen shop-screen">
      <header className="badges-head">
        <h1>Shop</h1>
        <span className="badges-count">
          <Icon name="coin" /> <CoinCount value={saved.coins} />
        </span>
      </header>
      <div className="shop-categories" role="group" aria-label="Shop sections">
        {categories.map((name) => (
          <button key={name} aria-pressed={name === category} onClick={() => selectCategory(name)}>
            {name}
          </button>
        ))}
      </div>
      {category === 'Towers' && <TowerCollection saved={saved} onBuyStyle={onBuyStyle} onEquipStyle={onEquipStyle} />}
      {category === 'Tiles' && (
        <>
          <h2 className="section-title">Tile themes</h2>
          <p className="muted shop-note">Recolor your board and keyboard.</p>
          <ul className="theme-grid">
            {THEMES.map((t) => {
              const owned = t.price === 0 || saved.owned.includes(t.id);
              const equipped = saved.theme === t.id;
              const short = t.price - saved.coins;
              return (
                <li key={t.id} className={`theme-card${equipped ? ' equipped' : ''}`} data-theme={t.id}>
                  <TileSample />
                  <strong>{t.name}</strong>
                  <small>{t.blurb}</small>
                  {equipped ? (
                    <span className="theme-state">
                      <Check /> In use
                    </span>
                  ) : owned ? (
                    <button className="btn secondary theme-btn" aria-label={`Use ${t.name} tiles`} onClick={() => onEquip(t)}>
                      Use
                    </button>
                  ) : (
                    <button className="btn primary theme-btn" onClick={() => onBuy(t)} disabled={short > 0}>
                      <span className="sr-only">{t.name} tiles </span>
                      {short > 0 ? (
                        <>
                          <Price n={t.price} />{saved.coins > 0 && ` · need ${short.toLocaleString()}`}
                        </>
                      ) : (
                        <>
                          Buy · <Price n={t.price} />
                        </>
                      )}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {category === 'Extras' && (
        <>
          <StyleSets saved={saved} onBuySet={onBuySet} onEquip={onEquip} onEquipStyle={onEquipStyle} />
          <section className="shield-card">
            <span className="shield-icon" aria-hidden="true">
              <Icon name="shield" />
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
            <button className="btn primary theme-btn" aria-label={saved.shields >= MAX_SHIELDS ? 'Full shield supply' : `Buy a streak shield for ${SHIELD_PRICE} coins`} onClick={onShield} disabled={saved.shields >= MAX_SHIELDS || saved.coins < SHIELD_PRICE}>
              {saved.shields >= MAX_SHIELDS ? 'Full' : <Price n={SHIELD_PRICE} />}
            </button>
          </section>
          <UnlimitedCard saved={saved} onBuy={onBuyUnlimited} />
        </>
      )}
      {category === 'Special' && (
        <section className="special-styles" aria-label="Special tower styles">
          <p>Try a tower and its matching share frame. Your score stays the same.</p>
          {preview && <StylePreview saved={saved} initial={preview} onClose={() => setPreview(null)} />}
          {PRODUCTS.map(p => {
            const style = styleOf(p.style);
            const owned = ownsStyle(saved.owned, style);
            const equipped = saved.towerStyle === p.style;
            const removal = p.id === 'remove_ads';
            const price = removal && (!currentSponsor() || saved.clubUntil > Date.now()) ? undefined : priceOf(p.id);
            return (
              <article key={p.id} className={'edition ' + p.style}>
                <button type="button" className="try-edition" aria-haspopup="dialog"
                  aria-label={`Preview ${style.name}`} onClick={() => setPreview(style)}>
                  <FramePreview style={style} />
                  <span>Preview</span>
                </button>
                <div className="edition-info">
                  <h2>{removal && !owned && price ? p.name : style.name}</h2>
                  <p>{!owned && price ? p.blurb : style.blurb}</p>
                  {owned ? equipped ? <strong><Check /> In use</strong> :
                    <button className="btn secondary" onClick={() => onEquipStyle(style)}>Use style</button>
                    : price ? (
                      <button className="btn primary" disabled={busy !== null} onClick={() => purchase(p)}
                        aria-label={`Buy ${p.name} for ${price}, one time`}>
                        {busy === p.id ? 'Opening…' : `Buy once · ${price}`}
                      </button>
                    ) : <small>Preview only</small>}
                </div>
              </article>
            );
          })}
          {note && <p role="status">{note}</p>}
          {storeAvailable() && (
            <button className="btn secondary" disabled={busy !== null} onClick={async () => {
              setBusy('restore');
              try { setNote(await onRestore()); } finally { setBusy(null); }
            }}>{busy === 'restore' ? 'Checking…' : 'Restore purchases'}</button>
          )}
        </section>
      )}
      {tabs}
    </main>
  );
}

function StylePreview({ saved, initial, onClose }: { saved: Saved; initial: TowerStyle; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const [style, select] = useState(initial);
  const { result, sample } = useMemo(() => previewTower(saved), [saved.towerPrint, saved.dailyTower]);
  const request = useMemo(() => ({
    result, options: { name: sample ? '' : saved.name, palette: style },
  }), [result, style, sample, saved.name]);
  const picture = usePicture(request);
  useFocusTrap(panel, true, onClose);
  const base = styleOf(saved.towerStyle);
  const compare = PRODUCTS.some(p => p.style === base.id) ? TOWER_STYLES[0] : base;
  const styles = [compare, ...PRODUCTS.map(p => styleOf(p.style))];
  return createPortal(
    <div className="pause-sheet share-sheet" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby="try-title" className="pause-card try-card">
        <header>
          <h2 id="try-title">{sample ? 'Sample tower' : 'Your last tower'}</h2>
          <button autoFocus className="try-close" onClick={onClose}>Done</button>
        </header>
        <div className="share-stage">
          {picture ? <img className="try-png" src={picture.src} alt={`${style.name} share card`} /> :
            picture === null ? <FramePreview style={style} /> : <div className="try-loading">Drawing tower…</div>}
        </div>
        <p role="status">{style.name} · {picture === null ? 'Sample only' : 'Preview only'}</p>
        <div className="share-switch" role="group" aria-label="Compare tower styles">
          {styles.map((s, i) => (
            <button key={s.id} aria-pressed={style.id === s.id} onClick={() => select(s)}>
              {i === 0 ? (compare === base ? 'Current' : 'Rainbow') : i === 1 ? 'Midnight' : 'Firefly'}
            </button>
          ))}
        </div>
      </div>
    </div>, document.body,
  );
}

// Sample words only. Trying a style never exposes a daily answer or spends coins.
const sample = ['sun', 'star', 'comet', 'planet', 'eclipse', 'stardust', 'moonlight'];

function TowerSample({ style }: { style: TowerStyle }) {
  return (
    <div className="tower-sample" key={style.id} aria-hidden="true">
      {sample.map((word, i) => (
        <div key={word} style={{
          '--floor': i,
          '--brick': style.bricks[i % style.bricks.length],
          '--edge': style.lips[i % style.lips.length],
        } as CSSProperties}>
          {[...word].map((letter, j) => <i key={j}>{letter}</i>)}
        </div>
      ))}
      <Icon name="flag" />
    </div>
  );
}

function FramePreview({ style }: { style: TowerStyle }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 480, 600);
    drawFrame(ctx, 480, 600, style.id);
  }, [style]);
  return (
    <div className="edition-preview" aria-hidden="true">
      <TowerSample style={style} />
      <canvas ref={canvas} width="480" height="600" />
    </div>
  );
}

function TowerCollection({ saved, onBuyStyle, onEquipStyle }: Pick<ShopProps, 'saved' | 'onBuyStyle' | 'onEquipStyle'>) {
  const equipped = styleOf(saved.towerStyle);
  const [style, setStyle] = useState(equipped);
  const showcase = useRef<HTMLDivElement>(null);
  function preview(choice: TowerStyle) {
    setStyle(choice);
    // Keep the chosen tower in view when picking from the lower rows on a small phone.
    if (showcase.current && showcase.current.getBoundingClientRect().top < 0) {
      showcase.current.scrollIntoView({ block: 'nearest' });
    }
  }
  const owned = (s: TowerStyle) => ownsStyle(saved.owned, s);
  const album = rallyAlbum(saved.rally, saved.owned, dailyNumber());
  const inAlbum = RALLY_STYLES.includes(style);
  const list = inAlbum ? RALLY_STYLES : TOWER_STYLES;
  const short = style.price - saved.coins;
  const wearing = style.id === equipped.id;
  return (
    <section className="tower-collection" aria-labelledby="collection-title">
      <header>
        <h2 id="collection-title">Tower styles</h2>
        <span>{ALL_STYLES.filter(owned).length}/{ALL_STYLES.length} owned</span>
      </header>
      <p>Try a look for your results and shared towers.</p>
      <div className="style-showcase" ref={showcase}>
        <TowerSample style={style} />
        <div className="style-action">
          <div aria-live="polite">
            <h3 id="preview-style">{style.name}</h3>
            <p>{style.blurb}</p>
          </div>
          {wearing ? (
            <strong role="status"><Check /> In use</strong>
          ) : owned(style) ? (
            <button className="btn secondary" onClick={() => onEquipStyle(style)}>Use style</button>
          ) : inAlbum ? (
            <small className="album-lock">
              <Icon name="lock" />
              {style.id === album.style.id
                ? ` ${album.stamps}/${ALBUM_GOAL} rally stamps`
                : ' Earn in a later rally'}
            </small>
          ) : (
            <>
              <button
                className="btn secondary"
                disabled={short > 0}
                aria-describedby="preview-style"
                onClick={() => onBuyStyle(style)}
              >
                {short <= 0 ? <>Buy <span className="sr-only">{style.name} for </span></> : <span className="sr-only">Price </span>}
                <Price n={style.price} />
              </button>
              {short > 0 && (
                <small>{saved.coins > 0 ? `Need ${short.toLocaleString()} more` : 'Earn coins by playing'}</small>
              )}
            </>
          )}
        </div>
      </div>
      <div className="style-sets" role="group" aria-label="Tower collections">
        <button aria-pressed={!inAlbum} onClick={() => preview(TOWER_STYLES.includes(equipped) ? equipped : TOWER_STYLES[0])}>
          Coin styles
        </button>
        <button aria-pressed={inAlbum} onClick={() => preview(album.style)}>
          <Icon name="medal" /> Rally styles
        </button>
      </div>
      <ul className={`style-swatches${inAlbum ? ' album-swatches' : ''}`}>
        {list.map((t) => (
          <li key={t.id}>
            <button
              aria-pressed={style.id === t.id}
              onClick={() => preview(t)}
            >
              <span className="style-stack" aria-hidden="true">
                {t.bricks.map((c, i) => (
                  <i key={i} style={{ '--c': c, '--lip': t.lips[i], '--i': i } as CSSProperties} />
                ))}
              </span>
              <b><span className="sr-only">Preview </span>{t.name}</b>
              <small>
                {t.id === equipped.id ? <><Check /> In use</> : owned(t) ? 'Owned'
                  : !inAlbum ? <Price n={t.price} />
                    : t.id === album.style.id ? `${album.stamps}/${ALBUM_GOAL} stamps` : <><Icon name="lock" /> Later</>}
              </small>
            </button>
          </li>
        ))}
      </ul>
      {inAlbum ? (
        <p className="style-tip">
          {album.collected ? 'All six rally styles are yours!' :
            'Earn one style per week with 7 daily rally stamps. Progress carries over.'}
        </p>
      ) : !saved.owned.includes('tower-sorbet') && (
        <p className="style-tip"><Icon name="bolt" /> A full daily rally earns enough coins for Sorbet.</p>
      )}
    </section>
  );
}

/** An hour of unlimited lives: the classic coin sink for a campaign map. Counts down live while it runs. */
function UnlimitedCard({ saved, onBuy }: { saved: Saved; onBuy: () => void }) {
  const now = useNow();
  const on = unlimitedLives(saved.city, now);
  return (
    <section className="shield-card unlimited-card">
      <span className="shield-icon" aria-hidden="true">
        <Icon name="heart" />
        <b className="inf-badge">∞</b>
      </span>
      <div>
        <strong>Unlimited lives</strong>
        <small>An hour of Tower City levels that never spend a life.</small>
        {on && (
          <span className="unlimited-left" role="timer" aria-live="off">
            ∞ {mmss((saved.city.unlimitedUntil ?? 0) - now)} left
          </span>
        )}
      </div>
      <button
        className="btn primary theme-btn"
        onClick={onBuy}
        disabled={saved.coins < UNLIMITED_PRICE}
        aria-label={`${on ? 'Add another hour' : 'Buy an hour'} for ${UNLIMITED_PRICE} coins`}
      >
        {on && <small className="plus-hour">+1 hr</small>}
        <span>
          <Price n={UNLIMITED_PRICE} />
        </span>
      </button>
    </section>
  );
}

function TileSample() {
  return (
    <span className="theme-tiles" aria-hidden="true">
      <i className="tile hit">W</i>
      <i className="tile near">O</i>
      <i className="tile miss">W</i>
    </span>
  );
}

/** The same two items appear in the shop and on its confirmation sheet. */
function SetPreview({ offer }: { offer: StyleSet }) {
  return (
    <div className="set-preview style-showcase">
      <div>
        <TowerSample style={offer.style} />
        <b>{offer.style.name} tower</b>
        <small>{offer.ownsStyle ? 'Owned' : <Price n={offer.style.price} />}</small>
      </div>
      <div data-theme={offer.theme.id}>
        <TileSample />
        <b>{offer.theme.name} tiles</b>
        <small>{offer.ownsTheme ? 'Owned' : <Price n={offer.theme.price} />}</small>
      </div>
    </div>
  );
}

function StyleSets({ saved, onBuySet, onEquip, onEquipStyle }: Pick<ShopProps, 'saved' | 'onBuySet' | 'onEquip' | 'onEquipStyle'>) {
  const sets = styleSets(saved.owned);
  const [selected, select] = useState(() => (sets.find(s => s.price > 0) ?? sets[0]).id);
  const picker = useRef<HTMLButtonElement>(null);
  const [review, setReview] = useState<StyleSet | null>(null);
  const offer = sets.find(s => s.id === selected)!;
  const short = offer.price - saved.coins;
  const equipped = saved.theme === offer.theme.id && saved.towerStyle === offer.style.id;
  return (
    <section className="set-shelf" aria-labelledby="set-title">
      <h2 id="set-title">Style sets</h2>
      <div role="group" aria-label="Preview a set" className="set-picker">
        {sets.map(set => (
          <button key={set.id} ref={offer.id === set.id ? picker : null} aria-pressed={offer.id === set.id} onClick={() => select(set.id)}>
            {set.theme.name}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <SetPreview offer={offer} />
        <div className="set-action">
          {offer.price > 0 ? (
            <>
              <div>
                <strong>Save <Price n={offer.discount} /></strong>
                <small>{short > 0 ? `Need ${short.toLocaleString()} more` : 'Yours to keep'}</small>
              </div>
              <button className="btn primary" disabled={short > 0} onClick={() => setReview(offer)}>
                {offer.ownsStyle || offer.ownsTheme ? 'Complete' : 'Get set'} · <Price n={offer.price} />
              </button>
            </>
          ) : equipped ? (
            <strong role="status"><Check /> Both in use</strong>
          ) : (
            <>
              <strong>Set owned</strong>
              <button className="btn secondary" onClick={() => {
                onEquip(offer.theme);
                onEquipStyle(offer.style);
                picker.current?.focus();
              }}>Use both</button>
            </>
          )}
        </div>
      </div>
      {review && createPortal(
        <ConfirmSet offer={review} coins={saved.coins}
          available={offer.id === review.id && offer.price === review.price && short <= 0 &&
            offer.ownsStyle === review.ownsStyle && offer.ownsTheme === review.ownsTheme}
          onClose={() => setReview(null)}
          onConfirm={() => {
            onBuySet(review);
            setReview(null);
            // A completed purchase removes the button that opened the sheet.
            picker.current?.focus();
          }} />,
        document.body,
      )}
    </section>
  );
}

function ConfirmSet({ offer, coins, available, onClose, onConfirm }: {
  offer: StyleSet; coins: number; available: boolean; onClose: () => void; onConfirm: () => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const confirmed = useRef(false);
  useFocusTrap(card, true, onClose);
  useEffect(() => { cancel.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="pause-sheet" role="dialog" aria-modal="true" aria-labelledby="set-confirm-title">
      <div ref={card} className="pause-card set-confirm">
        <h2 id="set-confirm-title">{offer.ownsStyle || offer.ownsTheme ? 'Complete this set?' : 'Buy this set?'}</h2>
        <SetPreview offer={offer} />
        {available ? (
          <>
            <p>Both looks will be in use. Switch either one anytime.</p>
            <p className="set-balance">Save <Price n={offer.discount} /> · <Price n={coins - offer.price} /> left after purchase</p>
            <button className="btn primary" onClick={() => {
              if (confirmed.current) return;
              confirmed.current = true;
              onConfirm();
            }}>Buy &amp; use · <Price n={offer.price} /></button>
          </>
        ) : <p role="status">Your balance or collection changed. Check the set again.</p>}
        <button className="btn secondary" ref={cancel} onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}
