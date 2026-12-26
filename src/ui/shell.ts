import { loadState, toggleSound } from '../state';
import { navigate, type Route } from '../router';
import { haptic } from '../tools/sound';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface ShellController {
  outlet: HTMLElement;
  updateNav: (route: Route) => void;
  setInstallPrompt: (event: BeforeInstallPromptEvent | null) => void;
  refreshSound: () => void;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function badgeSvg(className = 'precinct-brand__badge'): string {
  return `
    <svg class="${className}" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M20 3L6 8.5V19.5C6 28.4 11.9 34.9 20 37.5C28.1 34.9 34 28.4 34 19.5V8.5L20 3Z" fill="#2b241c" stroke="#ca8a04" stroke-width="2.2"/>
      <path d="M20 6.8L9.5 10.9V19.4C9.5 26.2 13.8 31.3 20 33.7C26.2 31.3 30.5 26.2 30.5 19.4V10.9L20 6.8Z" fill="#181512" stroke="#b91c1c" stroke-width="1.2"/>
      <circle cx="20" cy="19.5" r="6.5" stroke="#eab308" stroke-width="1.8"/>
      <circle cx="20" cy="19.5" r="2.7" fill="#b91c1c"/>
      <path d="M20 13V16.5M26.5 19.5H23M20 26V22.5M13.5 19.5H17" stroke="#eab308" stroke-width="1.2" opacity="0.8"/>
    </svg>
  `;
}

export function paperclipSvg(className = 'paperclip-svg'): string {
  return `
    <svg class="${className}" viewBox="0 0 24 44" fill="none" aria-hidden="true">
      <path d="M16 11V31.5C16 35.6421 12.6421 39 8.5 39C4.35786 39 1 35.6421 1 31.5V9.5C1 4.80558 4.80558 1 9.5 1C14.1944 1 18 4.80558 18 9.5V29C18 31.7614 15.7614 34 13 34C10.2386 34 8 31.7614 8 29V11" stroke="#b89342" stroke-width="2.6" stroke-linecap="round" transform="translate(2,2)"/>
    </svg>
  `;
}

function soundIconSvg(enabled: boolean): string {
  if (enabled) {
    return `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>
      </svg>
    `;
  }
  return `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
      <line x1="23" y1="9" x2="17" y2="15"></line>
      <line x1="17" y1="9" x2="23" y2="15"></line>
    </svg>
  `;
}

function quickLabIconSvg(): string {
  return `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path>
      <circle cx="12" cy="13" r="3"></circle>
    </svg>
  `;
}

function boardIconSvg(): string {
  return `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1"></rect>
      <rect x="14" y="3" width="7" height="7" rx="1"></rect>
      <rect x="14" y="14" width="7" height="7" rx="1"></rect>
      <rect x="3" y="14" width="7" height="7" rx="1"></rect>
    </svg>
  `;
}

export function renderShell(root: HTMLElement): ShellController {
  root.innerHTML = `
    <header class="precinct-bar" role="banner">
      <button type="button" id="brand-home-btn" class="precinct-brand" aria-label="Go to case board">
        ${badgeSvg()}
        <span class="precinct-brand__text">
          <span class="precinct-brand__title">PHOTO CRIMES DIV.</span>
          <span class="precinct-brand__sub">CASE PCD-2026-AF-009</span>
        </span>
      </button>
      <nav class="precinct-nav" aria-label="Precinct shortcuts">
        <button type="button" id="nav-board" class="nav-btn" aria-label="Case Board">
          ${boardIconSvg()}
          <span>Board</span>
        </button>
        <button type="button" id="nav-quick-lab" class="nav-btn" aria-label="Quick Roast Lab">
          ${quickLabIconSvg()}
          <span>Lab</span>
        </button>
        <button type="button" id="btn-sound-toggle" class="nav-btn" aria-label="Toggle sound effects" aria-pressed="true">
          <span id="sound-icon-slot"></span>
          <span id="sound-label-slot">SFX</span>
        </button>
      </nav>
    </header>
    <div id="install-banner-slot" class="hidden"></div>
    <main id="view-outlet" class="view-root" role="main"></main>
  `;

  const outlet = root.querySelector<HTMLElement>('#view-outlet')!;
  const brandBtn = root.querySelector<HTMLButtonElement>('#brand-home-btn')!;
  const boardBtn = root.querySelector<HTMLButtonElement>('#nav-board')!;
  const labBtn = root.querySelector<HTMLButtonElement>('#nav-quick-lab')!;
  const soundBtn = root.querySelector<HTMLButtonElement>('#btn-sound-toggle')!;
  const soundIconSlot = root.querySelector<HTMLElement>('#sound-icon-slot')!;
  const soundLabelSlot = root.querySelector<HTMLElement>('#sound-label-slot')!;
  const installSlot = root.querySelector<HTMLElement>('#install-banner-slot')!;

  let deferredPrompt: BeforeInstallPromptEvent | null = null;
  let installDismissed = false;

  const refreshSound = (): void => {
    const enabled = loadState().soundEnabled;
    soundIconSlot.innerHTML = soundIconSvg(enabled);
    soundLabelSlot.textContent = enabled ? 'SFX' : 'MUTE';
    soundBtn.setAttribute('aria-pressed', String(enabled));
    soundBtn.classList.toggle('is-muted', !enabled);
  };

  const renderInstallBanner = (): void => {
    if (!deferredPrompt || installDismissed) {
      installSlot.className = 'hidden';
      installSlot.innerHTML = '';
      return;
    }

    installSlot.className = 'install-banner';
    installSlot.innerHTML = `
      <div class="install-banner__text">
        <strong>Install Precinct App</strong> on your Pixel home screen for instant offline court access.
      </div>
      <div class="install-banner__actions">
        <button type="button" id="btn-pwa-install" class="btn btn--amber btn--sm">Install</button>
        <button type="button" id="btn-pwa-dismiss" class="btn btn--ghost btn--sm" aria-label="Dismiss install banner">✕</button>
      </div>
    `;

    installSlot.querySelector<HTMLButtonElement>('#btn-pwa-install')?.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      const evt = deferredPrompt;
      deferredPrompt = null;
      try {
        await evt.prompt();
        await evt.userChoice;
      } catch {
        // Ignore cancelled prompt errors.
      }
      renderInstallBanner();
    });

    installSlot.querySelector<HTMLButtonElement>('#btn-pwa-dismiss')?.addEventListener('click', () => {
      installDismissed = true;
      renderInstallBanner();
    });
  };

  brandBtn.addEventListener('click', () => {
    haptic(15);
    navigate('#/board');
  });

  boardBtn.addEventListener('click', () => {
    haptic(15);
    navigate('#/board');
  });

  labBtn.addEventListener('click', () => {
    haptic(15);
    navigate('#/quick-lab');
  });

  soundBtn.addEventListener('click', () => {
    toggleSound();
    haptic(18);
    refreshSound();
  });

  const updateNav = (route: Route): void => {
    const isBoardFamily =
      route.name === 'board' || route.name === 'case' || route.name === 'mission';
    boardBtn.classList.toggle('is-active', isBoardFamily);
    labBtn.classList.toggle('is-active', route.name === 'quick-lab' || (route.name === 'verdict' && route.id === 'quick'));
    refreshSound();
  };

  refreshSound();

  return {
    outlet,
    updateNav,
    setInstallPrompt(event: BeforeInstallPromptEvent | null) {
      deferredPrompt = event;
      renderInstallBanner();
    },
    refreshSound,
  };
}

let activeToastTimer: number | null = null;

export function showToast(message: string, durationMs = 2600): void {
  const existing = document.querySelector<HTMLElement>('.toast');
  if (existing) existing.remove();
  if (activeToastTimer !== null) {
    window.clearTimeout(activeToastTimer);
    activeToastTimer = null;
  }

  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.appendChild(el);

  activeToastTimer = window.setTimeout(() => {
    el.remove();
    activeToastTimer = null;
  }, durationMs);
}

export interface ScannerHandle {
  update: (subtext: string) => void;
  close: () => void;
}

export function showScannerOverlay(previewUrl: string | null, initialText: string): ScannerHandle {
  const overlay = document.createElement('div');
  overlay.className = 'lab-scanner';
  overlay.setAttribute('role', 'alertdialog');
  overlay.setAttribute('aria-live', 'assertive');
  overlay.innerHTML = `
    <div class="lab-scanner__box">
      <div class="lab-scanner__viewport">
        ${previewUrl ? `<img class="lab-scanner__thumb" src="${escapeHtml(previewUrl)}" alt="Evidence under analysis" />` : ''}
        <div class="lab-scanner__bar" aria-hidden="true"></div>
      </div>
      <div class="lab-scanner__title">FORENSICS LAB ANALYZING…</div>
      <div class="lab-scanner__sub" id="scanner-status-text">${escapeHtml(initialText)}</div>
    </div>
  `;
  document.body.appendChild(overlay);

  const sub = overlay.querySelector<HTMLElement>('#scanner-status-text');
  return {
    update(text: string) {
      if (sub) sub.textContent = text;
    },
    close() {
      overlay.remove();
    },
  };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image data'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('File read error'));
    reader.readAsDataURL(blob);
  });
}

export async function nextFrame(): Promise<void> {
  await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
}
