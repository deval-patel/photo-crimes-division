import { haptic, playAcquittedChime, playGuiltyBuzzer, playStampThud } from '../sound';

export type LineupKind = 'lineup-zoom' | 'lineup-portrait' | 'lineup-crop';

export interface LineupGameOptions {
  kind: LineupKind;
  onComplete: () => void;
  soundEnabled?: boolean;
}

interface SuspectCard {
  id: string;
  img: string;
  guilty: boolean;
  caption: string;
  /** Optional CSS transform for cropped optical zoom comparisons */
  zoomScale?: number;
  origin?: string;
  verdictNote: string;
}

interface LineupRound {
  prompt: string;
  sub: string;
  suspects: SuspectCard[];
  successBreakdown: string;
}

function baseUrl(rel: string): string {
  return `${import.meta.env.BASE_URL}${rel}`;
}

function buildRounds(kind: LineupKind): LineupRound[] {
  if (kind === 'lineup-zoom') {
    return [
      {
        prompt: 'ROUND 1: Identify the felony digital-zoom mush.',
        sub: 'One photo was pinched into watercolor soup. Arrest the guilty frame.',
        suspects: [
          {
            id: 'z1-bad',
            img: baseUrl('evidence/case-05-bad.webp'),
            guilty: true,
            caption: 'Exhibit A',
            verdictNote: 'Over-sharpened digital pinch-zoom turned brick mortar into crunchy pixel soup.',
          },
          {
            id: 'z1-good',
            img: baseUrl('evidence/case-05-good.webp'),
            guilty: false,
            caption: 'Exhibit B',
            verdictNote: 'Innocent! That is a crisp 5× optical telephoto lens shot.',
          },
          {
            id: 'z1-crop',
            img: baseUrl('evidence/case-05-good.webp'),
            guilty: false,
            caption: 'Exhibit C',
            zoomScale: 1.55,
            origin: '50% 35%',
            verdictNote: 'Innocent! Even cropped in tight, the optical 5× sample holds clean edges.',
          },
        ],
        successBreakdown:
          'Pixel 9 Pro XL gives you real optical stops (0.5× / 1× / 2× / 5×). Stay on those stops instead of smearing pixels at 17× digital zoom.',
      },
      {
        prompt: 'ROUND 2: Spot the zoomed-in digital forgery.',
        sub: 'Compare tight detail crops — crisp optics vs over-processed mush.',
        suspects: [
          {
            id: 'z2-bad',
            img: baseUrl('evidence/case-05-bad.webp'),
            guilty: true,
            caption: 'Exhibit A',
            zoomScale: 1.5,
            origin: '50% 36%',
            verdictNote: 'Guilty! Up close, the ringing halos and smeared edges scream digital zoom.',
          },
          {
            id: 'z2-opt',
            img: baseUrl('evidence/case-05-good.webp'),
            guilty: false,
            caption: 'Exhibit B',
            zoomScale: 1.35,
            origin: '50% 38%',
            verdictNote: 'Innocent! Clean masonry detail from a real optical telephoto lens.',
          },
          {
            id: 'z2-alt',
            img: baseUrl('evidence/case-07-good.webp'),
            guilty: false,
            caption: 'Exhibit C',
            verdictNote: 'Innocent! Sharp Night Sight optics — not even a zoom crime.',
          },
        ],
        successBreakdown:
          'When you need reach, tap the 5× button (or walk two meters closer with your actual legs).',
      },
    ];
  }

  if (kind === 'lineup-portrait') {
    return [
      {
        prompt: 'ROUND 1: Spot the illegal up-the-nose wide-angle portrait.',
        sub: 'Two portraits flatter the subject. One commits forehead distortion.',
        suspects: [
          {
            id: 'p1-bad',
            img: baseUrl('evidence/case-09-bad.webp'),
            guilty: true,
            caption: 'Exhibit A',
            verdictNote: 'Ultra-wide 0.5× lens held too low warps the nose and inflates the forehead.',
          },
          {
            id: 'p1-good',
            img: baseUrl('evidence/case-09-good.webp'),
            guilty: false,
            caption: 'Exhibit B',
            verdictNote: 'Innocent! Natural eye-level telephoto portrait with flattering compression.',
          },
          {
            id: 'p1-alt',
            img: baseUrl('evidence/case-06-good.webp'),
            guilty: false,
            caption: 'Exhibit C',
            verdictNote: 'Innocent! Clean window-lit exposure and natural facial proportions.',
          },
        ],
        successBreakdown:
          'Friends deserve Portrait mode or 2×/5× at eye level. Keep 0.5× reserved for wide architecture, not human noses.',
      },
      {
        prompt: 'ROUND 2: Second count — identify the lens distortion offender.',
        sub: 'Pick the portrait showing aggressive wide-angle perspective warp.',
        suspects: [
          {
            id: 'p2-bad',
            img: baseUrl('evidence/case-09-bad.webp'),
            guilty: true,
            caption: 'Exhibit A',
            zoomScale: 1.15,
            origin: '50% 42%',
            verdictNote: 'Guilty again! Holding a wide lens too close exaggerates every nearby feature.',
          },
          {
            id: 'p2-good',
            img: baseUrl('evidence/case-08-good.webp'),
            guilty: false,
            caption: 'Exhibit B',
            verdictNote: 'Innocent! Even daylight, eye level, and eyes wide open.',
          },
          {
            id: 'p2-gold',
            img: baseUrl('evidence/case-12-good.webp'),
            guilty: false,
            caption: 'Exhibit C',
            verdictNote: 'Innocent! Golden-hour portrait shot respectfully at eye level.',
          },
        ],
        successBreakdown:
          'Step back a pace, tap 2× or Portrait mode, lift the Pixel to eye level, and watch everyone suddenly love your photos.',
      },
    ];
  }

  // lineup-crop (Case 10: Decapitation Files)
  return [
    {
      prompt: 'ROUND 1: Spot the felony forehead decapitation.',
      sub: 'One portrait brutally slices the top of the head right off.',
      suspects: [
        {
          id: 'c1-bad',
          img: baseUrl('evidence/case-10-bad.webp'),
          guilty: true,
          caption: 'Exhibit A',
          verdictNote: 'Guilty! Top frame border chopped off the hair and forehead.',
        },
        {
          id: 'c1-good',
          img: baseUrl('evidence/case-10-good.webp'),
          guilty: false,
          caption: 'Exhibit B',
          verdictNote: 'Innocent! Clean comfortable headroom with eyes near the top third line.',
        },
        {
          id: 'c1-sky',
          img: baseUrl('evidence/case-03-bad.webp'),
          guilty: false,
          caption: 'Exhibit C',
          verdictNote: 'Wrong crime! That one is an aggravated sky-hog (80% clouds), not a decapitation.',
        },
      ],
      successBreakdown:
        'Using the 3×3 grid, rest the eyes on the top horizontal third line so there is clean breathing room above the head.',
    },
    {
      prompt: 'ROUND 2: Spot the opposite crime — extreme sky-hogging.',
      sub: 'Too little headroom chops foreheads. Too much sky turns friends into ants.',
      suspects: [
        {
          id: 'c2-sky',
          img: baseUrl('evidence/case-03-bad.webp'),
          guilty: true,
          caption: 'Exhibit A',
          verdictNote: 'Guilty of Sky Hogging! Nearly 80% empty blue vacuum with tiny humans at the bottom.',
        },
        {
          id: 'c2-good',
          img: baseUrl('evidence/case-10-good.webp'),
          guilty: false,
          caption: 'Exhibit B',
          verdictNote: 'Innocent! Balanced headroom — neither scalped nor lost in the stratosphere.',
        },
        {
          id: 'c2-park',
          img: baseUrl('evidence/case-03-good.webp'),
          guilty: false,
          caption: 'Exhibit C',
          verdictNote: 'Innocent! Friends fill the foreground and sky stays a civilized ~25%.',
        },
      ],
      successBreakdown:
        'Balance is everything: clean strip of headroom above the hair, horizon on the upper third, people filling the frame.',
    },
  ];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function mountLineupGame(container: HTMLElement, opts: LineupGameOptions): () => void {
  const soundEnabled = opts.soundEnabled ?? true;
  let disposed = false;
  let completed = false;
  let roundIdx = 0;
  let roundSolved = false;
  const rounds = buildRounds(opts.kind);
  let roundCleanups: Array<() => void> = [];

  function clearRoundListeners(): void {
    for (const fn of roundCleanups) fn();
    roundCleanups = [];
  }

  function renderRound(): void {
    if (disposed) return;
    clearRoundListeners();
    roundSolved = false;
    const round = rounds[roundIdx];
    const shuffled = shuffle(round.suspects);
    const labels = ['A', 'B', 'C'];

    container.innerHTML = `
      <div class="game-lineup" id="lineup-game-root" style="display:flex;flex-direction:column;gap:10px;width:100%;max-width:100%;box-sizing:border-box;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;font-weight:700;padding:4px 8px;border-radius:4px;background:#1a1714;color:#e7dcc2;">LINEUP ${roundIdx + 1} / ${rounds.length}</span>
          <span style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;color:#57534e;">TAP THE GUILTY PHOTO</span>
        </div>

        <div style="text-align:left;">
          <div style="font-family:var(--font-type,'Special Elite',serif);font-size:16px;color:#1a1714;line-height:1.25;">${round.prompt}</div>
          <div style="font-family:var(--font-sans,'IBM Plex Sans',sans-serif);font-size:12px;color:#44403c;margin-top:2px;">${round.sub}</div>
        </div>

        <div id="lineup-grid" style="display:grid;grid-template-columns:1fr;gap:8px;">
          ${shuffled
            .map((s, idx) => {
              const imgStyle = s.zoomScale
                ? `transform:scale(${s.zoomScale});transform-origin:${s.origin ?? '50% 50%'};`
                : '';
              return `
              <button type="button" class="lineup-suspect-btn" data-suspect-id="${s.id}" style="position:relative;display:grid;grid-template-columns:132px 1fr;align-items:center;gap:10px;padding:6px;width:100%;min-height:104px;border:2px solid #1a1714;border-radius:6px;background:#f8f5ec;text-align:left;cursor:pointer;box-sizing:border-box;overflow:hidden;">
                <div style="position:relative;width:132px;aspect-ratio:4/3;overflow:hidden;border-radius:3px;border:1px solid #a8a29e;background:#131210;flex-shrink:0;">
                  <img src="${s.img}" alt="Lineup suspect ${labels[idx]}" loading="eager" style="width:100%;height:100%;object-fit:cover;display:block;${imgStyle}" />
                </div>
                <div style="display:flex;flex-direction:column;gap:3px;padding-right:6px;">
                  <span style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:12px;font-weight:700;color:#1a1714;">SUSPECT ${labels[idx]}</span>
                  <span class="lineup-tag" style="font-family:var(--font-sans,'IBM Plex Sans',sans-serif);font-size:12px;color:#57534e;">Tap to inspect &amp; indict</span>
                </div>
              </button>
            `;
            })
            .join('')}
        </div>

        <div id="lineup-feedback" aria-live="polite" style="min-height:42px;padding:8px 10px;border-radius:5px;border:1.5px dashed rgba(26,23,20,0.35);background:rgba(248,245,236,0.72);font-family:var(--font-sans,'IBM Plex Sans',sans-serif);font-size:12.5px;line-height:1.38;color:#1a1714;">
          Examine all three exhibits closely before dropping the gavel.
        </div>

        <button id="lineup-next-btn" type="button" hidden style="display:none;min-height:50px;width:100%;padding:10px 16px;border-radius:6px;border:2px solid #1a1714;background:#15803d;color:#fff;font-family:var(--font-type,'Special Elite',serif);font-size:16px;letter-spacing:0.05em;cursor:pointer;">
          NEXT LINEUP ROUND →
        </button>
      </div>
    `;

    const feedbackEl = container.querySelector<HTMLElement>('#lineup-feedback')!;
    const nextBtn = container.querySelector<HTMLButtonElement>('#lineup-next-btn')!;
    const buttons = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.lineup-suspect-btn'),
    );

    const onPick = (e: Event): void => {
      if (disposed || roundSolved || completed) return;
      const btn = e.currentTarget as HTMLButtonElement;
      const suspectId = btn.dataset.suspectId;
      const suspect = shuffled.find((x) => x.id === suspectId);
      if (!suspect) return;
      const tag = btn.querySelector<HTMLElement>('.lineup-tag');

      if (suspect.guilty) {
        roundSolved = true;
        playAcquittedChime(soundEnabled);
        playStampThud(soundEnabled);
        haptic([25, 35, 25]);
        btn.style.borderColor = '#15803d';
        btn.style.background = 'rgba(21,128,61,0.14)';
        if (tag) {
          tag.textContent = 'GUILTY IDENTIFIED ✓';
          tag.style.color = '#14532d';
          tag.style.fontWeight = '700';
        }
        buttons.forEach((b) => {
          b.disabled = true;
          if (b !== btn) b.style.opacity = '0.52';
        });

        feedbackEl.style.borderColor = '#15803d';
        feedbackEl.style.background = 'rgba(21,128,61,0.12)';
        feedbackEl.style.color = '#14532d';
        feedbackEl.innerHTML = `<strong>GUILTY:</strong> ${suspect.verdictNote} <br /><em>Fix:</em> ${round.successBreakdown}`;

        if (roundIdx < rounds.length - 1) {
          nextBtn.hidden = false;
          nextBtn.style.display = 'block';
        } else {
          completed = true;
          feedbackEl.innerHTML += '<br /><strong>LINEUP DRILL CLEARED — ACQUITTED!</strong>';
          opts.onComplete();
        }
      } else {
        playGuiltyBuzzer(soundEnabled);
        haptic([60, 40, 60]);
        btn.style.borderColor = '#b91c1c';
        btn.style.background = 'rgba(185,28,28,0.1)';
        if (tag) {
          tag.textContent = 'INNOCENT — WRONG PICK';
          tag.style.color = '#991b1b';
          tag.style.fontWeight = '700';
        }
        feedbackEl.style.borderColor = '#b91c1c';
        feedbackEl.style.background = 'rgba(185,28,28,0.1)';
        feedbackEl.style.color = '#7f1d1d';
        feedbackEl.textContent = `Harsh news, Ali: you just tried to arrest an innocent photo. ${suspect.verdictNote}`;
      }
    };

    const onNext = (): void => {
      if (disposed || completed) return;
      roundIdx += 1;
      renderRound();
    };

    buttons.forEach((b) => {
      b.addEventListener('click', onPick);
      roundCleanups.push(() => b.removeEventListener('click', onPick));
    });
    nextBtn.addEventListener('click', onNext);
    roundCleanups.push(() => nextBtn.removeEventListener('click', onNext));
  }

  renderRound();

  return () => {
    disposed = true;
    clearRoundListeners();
  };
}
