import { Component, type ReactNode } from 'react';
import { track } from './monetize';
import { Icon } from './Icon';

/** If a screen ever throws, show a friendly way back instead of a blank page. */
export class CrashGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    track('app_crash', { message: String(error).slice(0, 120) });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="screen crash" role="alert">
        <span className="crash-art" aria-hidden="true">
          <Icon name="tower" />
        </span>
        <h1>Whoa, a wobble</h1>
        <p className="muted">Something went wrong on this screen. Your coins, stars and streak are saved.</p>
        {/* Start clean: a broken link in the address (a bad challenge) can't trip it again. */}
        <button className="btn primary big" onClick={() => location.replace(location.pathname + location.search)}>
          Back to the game
        </button>
      </main>
    );
  }
}
