import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Result } from '../game';
import { Icon } from '../Icon';
import { copyText, isNative, nativeSaveImage, shareBase, shareLink, type ShareOutcome } from '../native';
import { shareCard } from '../shareCard';
import { matchingDailies, shareResult, type ShareDetails } from '../sharing';
import type { TowerStyle } from '../towerStyles';
import { useFocusTrap } from '../useFocusTrap';
import './ShareSheet.css';

interface ShareSheetProps extends ShareDetails {
  result: Result;
  towerStyle?: TowerStyle;
  /** Only the dedicated recap shortcut opens on both dailies. */
  startPaired?: boolean;
  onName?: (name: string) => void;
  onShared: () => void;
  onClose: () => void;
}

type Picture = { blob: Blob; src: string };

/** Draw before the tap. iOS needs navigator.share called in the tap handler itself. */
export function usePicture(request: { result: Result; options: ShareDetails & { palette?: TowerStyle } }) {
  const [rendered, setRendered] = useState<{ request: typeof request; picture: Picture | null }>();
  useEffect(() => {
    let live = true;
    let src: string | undefined;
    // A missing font or stalled image request shouldn't block text sharing.
    const fallback = setTimeout(() => setRendered({ request, picture: null }), 5000);
    // Wait for a brief pause in nickname edits before rendering a full-size PNG.
    const timer = setTimeout(async () => {
      try {
        const blob = await shareCard(request.result, request.options);
        if (!live) return;
        if (blob) src = URL.createObjectURL(blob);
        setRendered({ request, picture: blob && src ? { blob, src } : null });
      } catch {
        if (live) setRendered({ request, picture: null });
      } finally {
        clearTimeout(fallback);
      }
    }, 100);
    return () => {
      live = false;
      clearTimeout(timer);
      clearTimeout(fallback);
      if (src) URL.revokeObjectURL(src);
    };
  }, [request]);
  // Never share a previous picture (for example one that still shows a removed name).
  return request === rendered?.request ? rendered.picture : undefined;
}

type Action = 'share' | 'invite' | 'score' | 'link' | 'save';

export function ShareSheet({
  result, name, onName, streak, hot, opponent, field, towerStyle, dailyPair, startPaired = false, onClose, onShared,
}: ShareSheetProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const credited = useRef(false);
  const [expanded, setExpanded] = useState(false);
  const canPair = matchingDailies(result, dailyPair);
  const [both, setBoth] = useState(startPaired && canPair);
  const pair = both && canPair ? dailyPair : undefined;
  const [showName, setShowName] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState('');
  const back = expanded ? () => setExpanded(false) : onClose;
  useFocusTrap(dialog, true, back);
  useEffect(() => close.current?.focus(), []);
  const nickname = showName ? name.trim().slice(0, 16) : '';
  const request = useMemo(() => ({
    result, options: { name: nickname, streak, hot, opponent, field, palette: towerStyle, dailyPair: pair },
  }), [result, nickname, streak, hot, opponent, field, towerStyle, pair]);
  const picture = usePicture(request);
  const post = shareResult(result, shareBase(), request.options);
  const canShare = isNative() || typeof navigator.share === 'function';
  const race = result.kind === 'race';
  const icon = race ? 'racecar' : result.endless ? 'skyclimb' : 'tower';

  function chooseBoth(value: boolean) {
    if (busy || value === both) return;
    setManual('');
    setStatus('');
    setBoth(value);
  }

  async function act(action: Action) {
    if (busy || (action === 'save' && !picture)) return;
    setManual('');
    setStatus('');
    const invitation = action === 'invite' || action === 'link';
    const text = invitation ? post.invite : post.text;
    const copy = action === 'link' ? post.url : `${text}\n${post.url}`;
    setBusy(true);
    let outcome: ShareOutcome;
    if (action === 'save' && picture) {
      if (isNative()) {
        // Only the OS knows which image destination was chosen, if any.
        outcome = await nativeSaveImage(picture.blob);
        if (outcome === 'failed') setStatus('Couldn’t save. Try sharing the picture.');
      } else {
        const download = document.createElement('a');
        download.href = picture.src;
        download.download = post.fileName;
        document.body.append(download);
        download.click();
        download.remove();
        setStatus('Check your downloads for the picture.');
      }
      setBusy(false);
      return;
    }
    if (action === 'link' || action === 'score') {
      outcome = await copyText(copy);
    } else {
      // A dedicated invite is text + URL only. Some messaging apps drop links attached to a file.
      outcome = await shareLink({
        title: post.title, text, url: post.url,
        image: invitation ? null : picture?.blob, fileName: post.fileName,
      });
    }
    setBusy(false);
    if (!dialog.current || outcome === 'cancelled') return;
    if (outcome === 'failed') {
      setManual(copy);
      setStatus('Select the text below to copy it.');
      return;
    }
    setStatus(outcome === 'copied' ? (invitation ? 'Challenge link copied!' : pair ? 'Recap copied!' : 'Score copied!') : 'Shared!');
    if (!credited.current) {
      credited.current = true;
      onShared();
    }
  }

  const hint = pair ? 'Both scores. No answers shown.' : post.challengeable && result.daily && !nickname ? 'Add a nickname for the friends board.' : post.challengeable ? 'Same words for friends. No spoilers.' : 'No answers shown.';
  const save = (
    <button className={canShare ? '' : 'btn share-main'} disabled={!picture} aria-disabled={busy || !picture} onClick={() => act('save')}>
      <ShareIcon kind="save" /> Save image
    </button>
  );
  return createPortal(
    <div className={`pause-sheet share-sheet${race && !pair ? ' race-card' : ''}${expanded ? ' enlarged' : ''}${pair ? ' share-both' : ''}`} onClick={(e) => e.target === e.currentTarget && back()}>
      <div className="pause-card" role="dialog" aria-modal="true" aria-labelledby="share-title" ref={dialog}
        onKeyDown={(e) => e.key === 'Enter' && e.stopPropagation()}>
        <header>
          {canPair && !expanded ? (
            <div role="group" aria-label="Choose a scorecard" className="share-switch">
              <button aria-pressed={!both} aria-disabled={busy} onClick={() => chooseBoth(false)}>
                <Icon name={icon} /> {race ? 'Race' : 'Tower'} only
              </button>
              <button aria-pressed={both} aria-disabled={busy} onClick={() => chooseBoth(true)}>
                <Icon name="calendar-star" /> Both dailies
              </button>
            </div>
          ) : <Icon name={pair ? 'calendar-star' : icon} size="2.5rem" />}
          <h2 id="share-title" hidden={canPair && !expanded}>Share your {pair ? 'recap' : race ? 'race' : 'tower'}</h2>
          <button className="icon-btn" aria-label={expanded ? 'Back to sharing' : 'Close sharing'} ref={close} onClick={back}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" /></svg>
          </button>
        </header>
        <div className="share-stage">
          {picture ? (
            <button className="share-zoom" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}
              aria-label={`${expanded ? 'Shrink' : 'Enlarge'} picture. ${post.title}. ${post.summary}`}>
              <img className="share-preview" src={picture.src} alt={`${post.title}. ${post.summary}`} />
              <svg className="share-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d={expanded ? 'M9 3v6H3m18 6h-6v6M3 3l6 6m6 6 6 6' : 'M3 9V3h6m6 18h6v-6M3 3l6 6m6 6 6 6'} />
              </svg>
            </button>
          ) : (
            <div className="share-placeholder">
              <Icon name={race ? 'flag-checkered' : 'bricks'} size="3.5rem" />
              <strong>{pair && picture === undefined ? post.title : post.summary}</strong>
              <span>{picture === null ? 'Picture unavailable. Share as text.' : 'Drawing your picture…'}</span>
            </div>
          )}
        </div>
        {!expanded && <>
          {onName ? (
            <label className="share-nickname">
              Nickname
              <input value={name} maxLength={16} placeholder="Optional" autoComplete="nickname" enterKeyHint="done"
                onChange={(e) => {
                  setManual('');
                  setStatus('');
                  onName(e.target.value.slice(0, 16));
                }} />
            </label>
          ) : name.trim() && (
            <label className="share-nickname">
              <input type="checkbox" checked={showName} onChange={(e) => {
                setManual('');
                setStatus('');
                setShowName(e.target.checked);
              }} />
              Include “{name.trim()}”
            </label>
          )}
          {canShare ? (
            <button className="btn share-main" disabled={picture === undefined} aria-disabled={busy || picture === undefined} onClick={() => act('share')}>
              <ShareIcon kind="share" /> Share {pair ? 'recap' : 'result'}
            </button>
          ) : picture !== null && save}
          {post.challengeable && (
            <button className="btn secondary" aria-disabled={busy} onClick={() => act(canShare ? 'invite' : 'link')}>
              <Icon name="swords" /> {canShare ? 'Challenge a friend' : 'Copy challenge link'}
            </button>
          )}
          <div className="share-tools">
            {canShare && picture !== null && save}
            <button aria-disabled={busy} onClick={() => act('score')}><ShareIcon kind="score" /> Copy {pair ? 'recap' : 'score'}</button>
            {canShare && post.challengeable && (
              <button aria-disabled={busy} onClick={() => act('link')}><ShareIcon kind="link" /> Copy link</button>
            )}
          </div>
          <p role="status">{status || hint}</p>
          {manual && (
            <textarea aria-label="Text to copy" readOnly value={manual} rows={3} autoFocus tabIndex={0}
              onFocus={(e) => e.currentTarget.select()} onClick={(e) => e.currentTarget.select()} />
          )}
        </>}
      </div>
    </div>,
    document.body,
  );
}

function ShareIcon({ kind }: { kind: Exclude<Action, 'invite'> }) {
  return (
    <svg className="share-icon" viewBox="0 0 24 24" aria-hidden="true">
      {kind === 'share' && <path d="M5 10v10h14V10M12 14V3m-4 4 4-4 4 4" />}
      {kind === 'save' && <path d="M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5" />}
      {kind === 'score' && <><rect x="8" y="7" width="12" height="14" rx="2" /><path d="M15 4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2" /></>}
      {kind === 'link' && <path d="M10 7 12 5a5 5 0 1 1 7 7l-2 2m-3 3-2 2a5 5 0 1 1-7-7l2-2m1 8 8-8" />}
    </svg>
  );
}
