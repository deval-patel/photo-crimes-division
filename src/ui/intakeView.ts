import { loadState, setMugshot } from '../state';
import { navigate } from '../router';
import { mountMugshotBooth } from '../tools/intake';
import { haptic } from '../tools/sound';
import { escapeHtml, paperclipSvg } from './shell';

export function renderIntakeView(container: HTMLElement): () => void {
  const state = loadState();

  container.innerHTML = `
    ${
      state.intakeDone
        ? `<div class="back-row">
            <button type="button" id="btn-intake-back" class="btn btn--ghost btn--sm">← Case Board</button>
            <span class="font-mono text-muted" style="font-size:11px;">RE-BOOKING</span>
          </div>`
        : ''
    }

    <div class="tape-banner" aria-hidden="true">
      OFFICIAL ARRAIGNMENT • PIXEL 9 PRO XL
    </div>

    <div>
      <div class="folder-tab folder-tab--crimson">DOCKET ${escapeHtml(state.bookingNumber)}</div>
      <section class="manila-surface arraignment-card" aria-labelledby="arraignment-heading">
        <div style="position:absolute;top:-12px;right:14px;">${paperclipSvg()}</div>
        <div class="arraignment-kicker">
          <span>Superior Court of Photography</span>
          <span>Dept. 09</span>
        </div>
        <h1 id="arraignment-heading" class="arraignment-title">
          THE PEOPLE vs.<br />${escapeHtml(state.defendantName.toUpperCase())}
        </h1>
        <dl class="arraignment-meta">
          <dt>Presiding</dt>
          <dd>The Honourable Judge ${escapeHtml(state.judgeName)}</dd>
          <dt>Booking No.</dt>
          <dd>${escapeHtml(state.bookingNumber)}</dd>
          <dt>Weapon</dt>
          <dd>Google Pixel 9 Pro XL</dd>
          <dt>Status</dt>
          <dd style="color:var(--crimson);font-weight:700;">12 Counts Pending</dd>
        </dl>
        <p class="arraignment-charges">
          Indicted for <strong>Aggravated Sky Hogging</strong>, <strong>Closed-Eyes Conspiracy</strong>,
          felony digital zoom, drunk horizons, and chronic lens grease. Submit your booking mugshot
          below to unlock your case files and begin rehabilitation.
        </p>
      </section>
    </div>

    <section class="mugshot-host" aria-label="Booking mugshot booth">
      <div class="section-card__kicker" style="margin-bottom:8px;">
        <span>Booking Desk — Mugshot Intake</span>
        <span class="font-mono text-muted">REQUIRED</span>
      </div>
      <div id="mugshot-booth-mount"></div>
    </section>

    <div class="tape-divider" aria-hidden="true"></div>
  `;

  container.querySelector<HTMLButtonElement>('#btn-intake-back')?.addEventListener('click', () => {
    haptic(15);
    navigate('#/board');
  });

  const mountEl = container.querySelector<HTMLElement>('#mugshot-booth-mount')!;
  const cleanupBooth = mountMugshotBooth(mountEl, {
    defendantName: state.defendantName,
    bookingNumber: state.bookingNumber,
    soundEnabled: state.soundEnabled,
    onBooked: (mugshotDataUrl: string) => {
      setMugshot(mugshotDataUrl);
      navigate('#/board');
    },
  });

  return () => {
    cleanupBooth();
  };
}
