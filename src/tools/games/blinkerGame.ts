import {
  haptic,
  playAcquittedChime,
  playGuiltyBuzzer,
  playShutterClick,
  playStampThud,
} from '../sound';

export interface BlinkerGameOptions {
  onComplete: () => void;
  soundEnabled?: boolean;
}

interface SuspectSpec {
  id: string;
  label: string;
  skin: string;
  hair: string;
  shirt: string;
  glasses?: boolean;
  hairStyle: 'short' | 'wavy' | 'bun' | 'curly';
}

const SUSPECTS: SuspectSpec[] = [
  { id: 's0', label: 'A', skin: '#e8c2a0', hair: '#2a1d14', shirt: '#334155', hairStyle: 'short' },
  {
    id: 's1',
    label: 'B',
    skin: '#c99774',
    hair: '#1f1612',
    shirt: '#7c2d12',
    glasses: true,
    hairStyle: 'wavy',
  },
  { id: 's2', label: 'C', skin: '#f1d2b6', hair: '#5a3a22', shirt: '#1e3a5f', hairStyle: 'bun' },
  { id: 's3', label: 'D', skin: '#a87452', hair: '#16110e', shirt: '#3f6212', hairStyle: 'curly' },
];

const BLINK_ROASTS = [
  'Congratulations, you captured {n} human beings mid-nap.',
  'Another classic wake-photo! {n} suspect(s) blinked in pure self-defense.',
  'This looks like a sleep-clinic brochure. Use Top Shot & shoot 5 frames, Ali!',
  'Zero sense of timing — {n} pair(s) of eyelids slammed shut right as you clicked.',
];

function buildHairSvg(spec: SuspectSpec): string {
  switch (spec.hairStyle) {
    case 'wavy':
      return `<path d="M18 46 C14 22, 28 12, 40 12 C52 12, 66 22, 62 46 C59 34, 52 26, 40 26 C28 26, 21 34, 18 46 Z" fill="${spec.hair}" />`;
    case 'bun':
      return `<circle cx="40" cy="12" r="9" fill="${spec.hair}" /><path d="M19 42 C18 20, 62 20, 61 42 C56 28, 24 28, 19 42 Z" fill="${spec.hair}" />`;
    case 'curly':
      return `<path d="M18 40 C13 28, 20 15, 30 14 C35 9, 46 9, 50 14 C60 15, 67 28, 62 40 C58 27, 22 27, 18 40 Z" fill="${spec.hair}" />`;
    default:
      return `<path d="M19 38 C18 18, 62 18, 61 38 C56 27, 24 27, 19 38 Z" fill="${spec.hair}" />`;
  }
}

function buildSuspectSvg(spec: SuspectSpec): string {
  const glassesSvg = spec.glasses
    ? `<g fill="none" stroke="#1a1714" stroke-width="2">
         <rect x="23" y="39" width="14" height="10" rx="3" />
         <rect x="43" y="39" width="14" height="10" rx="3" />
         <line x1="37" y1="44" x2="43" y2="44" />
       </g>`
    : '';

  return `
    <svg viewBox="0 0 80 86" style="display:block;width:100%;height:auto;">
      <rect x="0" y="0" width="80" height="86" fill="#ebe2cb" />
      <!-- Subtle backdrop height ticks -->
      <line x1="0" y1="22" x2="80" y2="22" stroke="#1a1714" stroke-opacity="0.1" stroke-width="1" />
      <line x1="0" y1="42" x2="80" y2="42" stroke="#1a1714" stroke-opacity="0.1" stroke-width="1" />
      <line x1="0" y1="62" x2="80" y2="62" stroke="#1a1714" stroke-opacity="0.1" stroke-width="1" />

      <!-- Shoulders / shirt -->
      <path d="M12 86 C12 68, 28 63, 40 63 C52 63, 68 68, 68 86 Z" fill="${spec.shirt}" stroke="#1a1714" stroke-width="2" />
      <!-- Neck -->
      <rect x="34" y="57" width="12" height="10" rx="4" fill="${spec.skin}" />
      <!-- Ears -->
      <circle cx="19" cy="44" r="4.2" fill="${spec.skin}" stroke="#1a1714" stroke-width="1.2" />
      <circle cx="61" cy="44" r="4.2" fill="${spec.skin}" stroke="#1a1714" stroke-width="1.2" />
      <!-- Head -->
      <ellipse cx="40" cy="42" rx="20" ry="23" fill="${spec.skin}" stroke="#1a1714" stroke-width="2" />
      ${buildHairSvg(spec)}

      <!-- Eyebrows -->
      <path d="M25 36 Q30 33 35 36" fill="none" stroke="${spec.hair}" stroke-width="2.2" stroke-linecap="round" />
      <path d="M45 36 Q50 33 55 36" fill="none" stroke="${spec.hair}" stroke-width="2.2" stroke-linecap="round" />

      <!-- Open eyes group -->
      <g class="eyes-open">
        <ellipse cx="30" cy="44" rx="4.8" ry="4.4" fill="#ffffff" stroke="#1a1714" stroke-width="1.5" />
        <ellipse cx="50" cy="44" rx="4.8" ry="4.4" fill="#ffffff" stroke="#1a1714" stroke-width="1.5" />
        <circle cx="30" cy="44" r="2.2" fill="#1a1714" />
        <circle cx="50" cy="44" r="2.2" fill="#1a1714" />
        <circle cx="29.1" cy="43.1" r="0.8" fill="#ffffff" />
        <circle cx="49.1" cy="43.1" r="0.8" fill="#ffffff" />
      </g>

      <!-- Closed / blinking heavy eyelids group -->
      <g class="eyes-closed" style="display:none;">
        <ellipse cx="30" cy="44" rx="5.2" ry="4.6" fill="${spec.skin}" />
        <ellipse cx="50" cy="44" rx="5.2" ry="4.6" fill="${spec.skin}" />
        <path d="M24 43.5 Q30 49.5 36 43.5" fill="none" stroke="#1a1714" stroke-width="2.6" stroke-linecap="round" />
        <path d="M44 43.5 Q50 49.5 56 43.5" fill="none" stroke="#1a1714" stroke-width="2.6" stroke-linecap="round" />
        <line x1="26.5" y1="47" x2="25" y2="49" stroke="#1a1714" stroke-width="1.3" stroke-linecap="round" />
        <line x1="33.5" y1="47" x2="35" y2="49" stroke="#1a1714" stroke-width="1.3" stroke-linecap="round" />
        <line x1="46.5" y1="47" x2="45" y2="49" stroke="#1a1714" stroke-width="1.3" stroke-linecap="round" />
        <line x1="53.5" y1="47" x2="55" y2="49" stroke="#1a1714" stroke-width="1.3" stroke-linecap="round" />
      </g>

      ${glassesSvg}

      <!-- Nose & smile -->
      <path d="M40 46 L38.5 51 L41.5 51" fill="none" stroke="#1a1714" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M32 55 Q40 61 48 55" fill="none" stroke="#1a1714" stroke-width="2" stroke-linecap="round" />
    </svg>
  `;
}

export function mountBlinkerGame(container: HTMLElement, opts: BlinkerGameOptions): () => void {
  const soundEnabled = opts.soundEnabled ?? true;
  let disposed = false;
  let completed = false;
  let frozen = false;
  let round = 1; // 1..3
  let wins = 0;

  const totalRounds = 3;
  const neededWins = 2;

  const blinking = [false, false, false, false];
  const blinkTimers: Array<number | null> = [null, null, null, null];
  let freezeTimer: number | null = null;

  container.innerHTML = `
    <div class="game-blinker" id="blinker-game-root" style="display:flex;flex-direction:column;gap:10px;width:100%;max-width:100%;box-sizing:border-box;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <span id="blinker-round-label" style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:12px;font-weight:700;padding:4px 9px;border-radius:4px;background:#1a1714;color:#e7dcc2;">ROUND 1 / 3</span>
        <span id="blinker-score-label" style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:12px;font-weight:700;padding:4px 9px;border-radius:4px;border:1.5px solid #1a1714;color:#1a1714;">CLEAN: 0 / 2 NEEDED</span>
      </div>

      <!-- 4 suspect faces grid -->
      <div id="blinker-grid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;width:100%;box-sizing:border-box;">
        ${SUSPECTS.map(
          (s, idx) => `
          <div class="blinker-card" id="blinker-card-${idx}" style="position:relative;display:flex;flex-direction:column;border:2px solid #1a1714;border-radius:5px;overflow:hidden;background:#f8f5ec;transition:border-color 90ms ease,box-shadow 90ms ease;">
            <div style="width:100%;aspect-ratio:80/86;flex-shrink:0;overflow:hidden;">
              ${buildSuspectSvg(s)}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;flex-shrink:0;padding:3px 5px;background:#1a1714;color:#e7dcc2;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:10px;line-height:1.15;font-weight:700;">
              <span>${s.label}</span>
              <span class="blinker-eye-tag" id="blinker-tag-${idx}" style="color:#86efac;">OPEN</span>
            </div>
          </div>
        `,
        ).join('')}
      </div>

      <!-- Verdict / flash banner -->
      <div id="blinker-banner" aria-live="polite" style="min-height:46px;padding:8px 10px;border-radius:5px;border:1.5px dashed rgba(26,23,20,0.4);background:rgba(248,245,236,0.72);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:2px;">
        <strong id="blinker-banner-title" style="font-family:var(--font-type,'Special Elite',serif);font-size:15px;color:#1a1714;letter-spacing:0.04em;">WAIT FOR ALL 4 EYES OPEN</strong>
        <span id="blinker-banner-sub" style="font-family:var(--font-sans,'IBM Plex Sans',sans-serif);font-size:12px;color:#44403c;">Hit SHUTTER when zero suspects are blinking.</span>
      </div>

      <button id="blinker-shutter-btn" type="button" style="min-height:58px;width:100%;padding:12px 18px;border-radius:999px;border:3px solid #1a1714;background:var(--crimson,#b91c1c);color:#fff;font-family:var(--font-type,'Special Elite',serif);font-size:20px;letter-spacing:0.1em;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.28);">
        ● SHUTTER
      </button>

      <button id="blinker-retry-btn" type="button" hidden style="display:none;min-height:50px;width:100%;padding:10px 16px;border-radius:6px;border:2px solid #1a1714;background:var(--paper,#e7dcc2);color:#1a1714;font-family:var(--font-type,'Special Elite',serif);font-size:16px;letter-spacing:0.05em;cursor:pointer;">
        RETRY BLINK DRILL
      </button>
    </div>
  `;

  const roundLabel = container.querySelector<HTMLElement>('#blinker-round-label')!;
  const scoreLabel = container.querySelector<HTMLElement>('#blinker-score-label')!;
  const banner = container.querySelector<HTMLElement>('#blinker-banner')!;
  const bannerTitle = container.querySelector<HTMLElement>('#blinker-banner-title')!;
  const bannerSub = container.querySelector<HTMLElement>('#blinker-banner-sub')!;
  const shutterBtn = container.querySelector<HTMLButtonElement>('#blinker-shutter-btn')!;
  const retryBtn = container.querySelector<HTMLButtonElement>('#blinker-retry-btn')!;
  const cards = SUSPECTS.map((_, i) => container.querySelector<HTMLElement>(`#blinker-card-${i}`)!);
  const tags = SUSPECTS.map((_, i) => container.querySelector<HTMLElement>(`#blinker-tag-${i}`)!);

  function renderSuspect(idx: number): void {
    const card = cards[idx];
    const openG = card.querySelector<SVGElement>('.eyes-open');
    const closedG = card.querySelector<SVGElement>('.eyes-closed');
    const closed = blinking[idx];
    if (openG) openG.style.display = closed ? 'none' : '';
    if (closedG) closedG.style.display = closed ? '' : 'none';
    card.style.borderColor = closed ? '#b91c1c' : '#1a1714';
    card.style.boxShadow = closed ? '0 0 0 2px rgba(185,28,28,0.45)' : 'none';
    tags[idx].textContent = closed ? 'BLINK' : 'OPEN';
    tags[idx].style.color = closed ? '#fca5a5' : '#86efac';
  }

  function updateHud(): void {
    roundLabel.textContent = `ROUND ${Math.min(round, totalRounds)} / ${totalRounds}`;
    scoreLabel.textContent = `CLEAN: ${wins} / ${neededWins} NEEDED`;
  }

  function clearSuspectTimers(): void {
    for (let i = 0; i < blinkTimers.length; i++) {
      if (blinkTimers[i] !== null) {
        window.clearTimeout(blinkTimers[i]!);
        blinkTimers[i] = null;
      }
    }
  }

  function scheduleBlink(idx: number, initialDelay?: number): void {
    if (disposed || frozen || completed) return;
    // Slight difficulty ramp per round while keeping generous all-open windows
    const minOpen = round === 1 ? 1400 : round === 2 ? 1150 : 950;
    const maxOpen = round === 1 ? 2900 : round === 2 ? 2450 : 2100;
    const blinkDur = round === 1 ? 360 : round === 2 ? 410 : 450;

    const waitMs =
      initialDelay !== undefined
        ? initialDelay
        : minOpen + Math.random() * (maxOpen - minOpen);

    blinkTimers[idx] = window.setTimeout(() => {
      if (disposed || frozen || completed) return;
      // Avoid perpetually starving the player with 4/4 closed forever:
      const currentlyClosed = blinking.filter(Boolean).length;
      if (currentlyClosed >= 2 && Math.random() < 0.45) {
        scheduleBlink(idx, 550);
        return;
      }
      blinking[idx] = true;
      renderSuspect(idx);

      blinkTimers[idx] = window.setTimeout(() => {
        if (disposed || frozen || completed) return;
        blinking[idx] = false;
        renderSuspect(idx);
        scheduleBlink(idx);
      }, blinkDur);
    }, waitMs);
  }

  function startRound(): void {
    if (disposed || completed) return;
    frozen = false;
    shutterBtn.disabled = false;
    shutterBtn.style.opacity = '1';
    for (let i = 0; i < SUSPECTS.length; i++) {
      blinking[i] = false;
      renderSuspect(i);
      // Stagger first blinks cleanly so player gets an initial fair read
      scheduleBlink(i, 650 + i * 380 + Math.random() * 500);
    }
    updateHud();
  }

  function resetGame(): void {
    if (disposed || completed) return;
    if (freezeTimer !== null) {
      window.clearTimeout(freezeTimer);
      freezeTimer = null;
    }
    clearSuspectTimers();
    round = 1;
    wins = 0;
    retryBtn.hidden = true;
    retryBtn.style.display = 'none';
    shutterBtn.hidden = false;
    shutterBtn.style.display = 'block';
    banner.style.borderColor = 'rgba(26,23,20,0.4)';
    banner.style.background = 'rgba(248,245,236,0.72)';
    bannerTitle.style.color = '#1a1714';
    bannerTitle.textContent = 'WAIT FOR ALL 4 EYES OPEN';
    bannerSub.textContent = 'Hit SHUTTER when zero suspects are blinking.';
    startRound();
  }

  function onShutter(): void {
    if (disposed || frozen || completed) return;
    frozen = true;
    clearSuspectTimers();
    playShutterClick(soundEnabled);
    shutterBtn.disabled = true;
    shutterBtn.style.opacity = '0.6';

    const closedCount = blinking.filter(Boolean).length;

    if (closedCount === 0) {
      wins += 1;
      updateHud();
      playAcquittedChime(soundEnabled);
      haptic([20, 35, 20]);
      banner.style.borderColor = '#15803d';
      banner.style.background = 'rgba(21,128,61,0.16)';
      bannerTitle.style.color = '#14532d';
      bannerTitle.textContent = 'CLEAN FRAME! 4/4 EYES OPEN!';
      bannerSub.textContent = 'Finally, a group photo nobody regrets.';

      if (wins >= neededWins) {
        completed = true;
        playStampThud(soundEnabled);
        shutterBtn.hidden = true;
        shutterBtn.style.display = 'none';
        bannerTitle.textContent = `ACQUITTED — ${wins} CLEAN FRAMES!`;
        bannerSub.textContent = 'Blink timing rehabilitated. Now try Top Shot + Best Take on your Pixel.';
        opts.onComplete();
        return;
      }
    } else {
      playGuiltyBuzzer(soundEnabled);
      haptic([70, 40, 70]);
      const roast = BLINK_ROASTS[(round + closedCount) % BLINK_ROASTS.length].replace(
        '{n}',
        String(closedCount),
      );
      banner.style.borderColor = '#b91c1c';
      banner.style.background = 'rgba(185,28,28,0.16)';
      bannerTitle.style.color = '#7f1d1d';
      bannerTitle.textContent = 'WAKE PHOTO — BLINK DETECTED!';
      bannerSub.textContent = roast;
    }

    freezeTimer = window.setTimeout(() => {
      if (disposed || completed) return;
      round += 1;
      if (round > totalRounds) {
        // Exhausted 3 rounds with fewer than 2 wins
        shutterBtn.hidden = true;
        shutterBtn.style.display = 'none';
        retryBtn.hidden = false;
        retryBtn.style.display = 'block';
        banner.style.borderColor = '#b91c1c';
        banner.style.background = 'rgba(185,28,28,0.18)';
        bannerTitle.style.color = '#7f1d1d';
        bannerTitle.textContent = `MISTRIAL — ONLY ${wins}/3 CLEAN`;
        bannerSub.textContent = 'Need 2 of 3 open-eye shots to clear the blink conspiracy. Retry!';
        return;
      }
      banner.style.borderColor = 'rgba(26,23,20,0.4)';
      banner.style.background = 'rgba(248,245,236,0.72)';
      bannerTitle.style.color = '#1a1714';
      bannerTitle.textContent = `ROUND ${round} — EYES UP!`;
      bannerSub.textContent = 'Wait for the clear window and hit SHUTTER.';
      startRound();
    }, 1150);
  }

  shutterBtn.addEventListener('click', onShutter);
  retryBtn.addEventListener('click', resetGame);

  startRound();

  return () => {
    disposed = true;
    clearSuspectTimers();
    if (freezeTimer !== null) {
      window.clearTimeout(freezeTimer);
      freezeTimer = null;
    }
    shutterBtn.removeEventListener('click', onShutter);
    retryBtn.removeEventListener('click', resetGame);
  };
}
