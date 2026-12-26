import {
  haptic,
  playAcquittedChime,
  playGuiltyBuzzer,
  playShutterClick,
  playStampThud,
} from '../sound';

export interface ThirdsGameOptions {
  imageSrc?: string;
  onComplete: () => void;
  soundEnabled?: boolean;
}

const POWER_POINTS = [
  { x: 1 / 3, y: 1 / 3, id: 'tl' },
  { x: 2 / 3, y: 1 / 3, id: 'tr' },
  { x: 1 / 3, y: 2 / 3, id: 'bl' },
  { x: 2 / 3, y: 2 / 3, id: 'br' },
];

const WIN_RADIUS = 0.11;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function mountThirdsGame(container: HTMLElement, opts: ThirdsGameOptions): () => void {
  const soundEnabled = opts.soundEnabled ?? true;
  let disposed = false;
  let completed = false;
  const cleanups: Array<() => void> = [];

  // Start intentionally at dead center — the classic offense
  let posX = 0.5;
  let posY = 0.5;
  let dragging = false;

  const backdropHtml = opts.imageSrc
    ? `<img src="${escapeAttr(opts.imageSrc)}" alt="Viewfinder backdrop" draggable="false" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:brightness(0.55) saturate(0.7);pointer-events:none;" />`
    : `<div aria-hidden="true" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 35%,#3f372b 0%,#211d18 58%,#131210 100%);pointer-events:none;">
         <svg viewBox="0 0 400 300" style="width:100%;height:100%;opacity:0.42;" preserveAspectRatio="xMidYMid slice">
           <rect x="0" y="195" width="400" height="105" fill="#171410" />
           <line x1="0" y1="195" x2="400" y2="195" stroke="#e7dcc2" stroke-width="1.5" stroke-opacity="0.4" />
           <rect x="28" y="110" width="42" height="85" fill="#2c261f" />
           <rect x="78" y="140" width="28" height="55" fill="#26211b" />
           <rect x="308" y="122" width="52" height="73" fill="#2c261f" />
           <circle cx="330" cy="66" r="24" fill="#ca8a04" fill-opacity="0.28" />
         </svg>
       </div>`;

  const pointsHtml = POWER_POINTS.map(
    (pt) => `
      <div class="game-thirds-node" data-node="${pt.id}" aria-hidden="true" style="position:absolute;left:${(pt.x * 100).toFixed(2)}%;top:${(pt.y * 100).toFixed(2)}%;width:38px;height:38px;transform:translate(-50%,-50%);border-radius:50%;border:2px solid #f59e0b;box-shadow:0 0 12px rgba(245,158,11,0.7),inset 0 0 8px rgba(245,158,11,0.35);pointer-events:none;transition:transform 140ms ease,border-color 140ms ease,box-shadow 140ms ease;">
        <span style="position:absolute;left:50%;top:50%;width:7px;height:7px;border-radius:50%;transform:translate(-50%,-50%);background:#fde68a;"></span>
      </div>
    `,
  ).join('');

  container.innerHTML = `
    <div class="game-thirds" id="thirds-game-root" style="display:flex;flex-direction:column;gap:10px;width:100%;max-width:100%;box-sizing:border-box;">
      <div id="thirds-game-critique" aria-live="polite" style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:12px;font-weight:700;padding:8px 10px;border-radius:4px;border:1.5px solid var(--crimson,#b91c1c);background:rgba(185,28,28,0.16);color:#7f1d1d;text-align:center;">
        DEAD CENTER AGAIN — REPEAT OFFENDER!
      </div>

      <div id="thirds-game-stage" style="position:relative;width:100%;aspect-ratio:4/3;border-radius:6px;border:2px solid #1a1714;overflow:hidden;background:#131210;touch-action:none;user-select:none;cursor:crosshair;">
        ${backdropHtml}

        <!-- 3x3 grid lines -->
        <div aria-hidden="true" style="position:absolute;inset:0;pointer-events:none;">
          <div style="position:absolute;top:0;bottom:0;left:33.333%;width:1.5px;background:rgba(248,245,236,0.45);"></div>
          <div style="position:absolute;top:0;bottom:0;left:66.666%;width:1.5px;background:rgba(248,245,236,0.45);"></div>
          <div style="position:absolute;left:0;right:0;top:33.333%;height:1.5px;background:rgba(248,245,236,0.45);"></div>
          <div style="position:absolute;left:0;right:0;top:66.666%;height:1.5px;background:rgba(248,245,236,0.45);"></div>
        </div>

        <!-- Subtle center crosshair showing the danger zone -->
        <div aria-hidden="true" style="position:absolute;left:50%;top:50%;width:22px;height:22px;transform:translate(-50%,-50%);border:1px dashed rgba(239,68,68,0.6);border-radius:50%;pointer-events:none;"></div>

        <!-- 4 glowing amber power points -->
        ${pointsHtml}

        <!-- Draggable Polaroid subject marker -->
        <button id="thirds-game-marker" type="button" aria-label="Draggable Polaroid subject marker. Move with drag or arrow keys to a 3x3 power point intersection." style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-3deg);width:66px;height:78px;padding:5px 5px 14px;background:#f8f5ec;border:1.5px solid #1a1714;border-radius:2px;box-shadow:0 6px 18px rgba(0,0,0,0.62);cursor:grab;touch-action:none;display:flex;flex-direction:column;align-items:center;justify-content:center;">
          <div style="width:100%;height:100%;background:linear-gradient(180deg,#57534e 0%,#292524 100%);display:flex;align-items:center;justify-content:center;overflow:hidden;">
            <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
              <circle cx="20" cy="13" r="6.5" fill="#e7dcc2" />
              <path d="M8 36 C8 25, 32 25, 32 36 Z" fill="#e7dcc2" />
            </svg>
          </div>
          <span style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:8px;font-weight:700;color:#1a1714;letter-spacing:0.06em;margin-top:3px;line-height:1;">SUBJECT</span>
        </button>

        <!-- Acquitted stamp -->
        <div id="thirds-game-stamp" hidden style="display:none;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-10deg);padding:8px 20px;border:4px solid var(--green,#15803d);background:rgba(248,245,236,0.94);color:var(--green,#15803d);font-family:var(--font-type,'Special Elite',serif);font-size:28px;letter-spacing:0.14em;pointer-events:none;">
          ACQUITTED
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;color:var(--ink,#1a1714);opacity:0.85;">
        <span id="thirds-game-coords">POS: 50%, 50%</span>
        <span id="thirds-game-dist">OFF GRID</span>
      </div>

      <button id="thirds-game-lock-btn" type="button" style="min-height:52px;width:100%;padding:12px 16px;border-radius:6px;border:2px solid #1a1714;background:var(--crimson,#b91c1c);color:#fff;font-family:var(--font-type,'Special Elite',serif);font-size:17px;letter-spacing:0.06em;cursor:pointer;">
        LOCK SHOT
      </button>

      <div id="thirds-game-feedback" aria-live="polite" style="font-family:var(--font-sans,'IBM Plex Sans',sans-serif);font-size:13px;font-weight:500;text-align:center;color:var(--ink,#1a1714);min-height:18px;">
        Drag the Polaroid onto any glowing amber 3×3 intersection, then hit Lock Shot.
      </div>
    </div>
  `;

  const stage = container.querySelector<HTMLElement>('#thirds-game-stage')!;
  const marker = container.querySelector<HTMLButtonElement>('#thirds-game-marker')!;
  const critiqueEl = container.querySelector<HTMLElement>('#thirds-game-critique')!;
  const coordsEl = container.querySelector<HTMLElement>('#thirds-game-coords')!;
  const distEl = container.querySelector<HTMLElement>('#thirds-game-dist')!;
  const lockBtn = container.querySelector<HTMLButtonElement>('#thirds-game-lock-btn')!;
  const stampEl = container.querySelector<HTMLElement>('#thirds-game-stamp')!;
  const feedbackEl = container.querySelector<HTMLElement>('#thirds-game-feedback')!;
  const nodes = Array.from(stage.querySelectorAll<HTMLElement>('.game-thirds-node'));

  function getNearestPoint(x: number, y: number) {
    let best = POWER_POINTS[0];
    let bestDist = Infinity;
    for (const p of POWER_POINTS) {
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return { point: best, dist: bestDist };
  }

  function render(): void {
    marker.style.left = `${(posX * 100).toFixed(2)}%`;
    marker.style.top = `${(posY * 100).toFixed(2)}%`;
    coordsEl.textContent = `POS: ${Math.round(posX * 100)}%, ${Math.round(posY * 100)}%`;

    const { point, dist } = getNearestPoint(posX, posY);
    const centerDist = Math.hypot(posX - 0.5, posY - 0.5);
    const locked = dist <= WIN_RADIUS;

    nodes.forEach((n) => {
      const isHot = locked && n.dataset.node === point.id;
      n.style.borderColor = isHot ? '#22c55e' : '#f59e0b';
      n.style.boxShadow = isHot
        ? '0 0 18px rgba(34,197,94,0.9),inset 0 0 10px rgba(34,197,94,0.45)'
        : '0 0 12px rgba(245,158,11,0.7),inset 0 0 8px rgba(245,158,11,0.35)';
      n.style.transform = isHot
        ? 'translate(-50%,-50%) scale(1.22)'
        : 'translate(-50%,-50%) scale(1)';
    });

    if (locked) {
      critiqueEl.textContent = 'LOCKED ON POWER POINT!';
      critiqueEl.style.borderColor = '#15803d';
      critiqueEl.style.background = 'rgba(21,128,61,0.18)';
      critiqueEl.style.color = '#14532d';
      distEl.textContent = `DELTA: ${(dist * 100).toFixed(1)}% ✓`;
      lockBtn.style.background = '#15803d';
    } else if (centerDist <= 0.1) {
      critiqueEl.textContent = 'DEAD CENTER AGAIN — REPEAT OFFENDER!';
      critiqueEl.style.borderColor = '#b91c1c';
      critiqueEl.style.background = 'rgba(185,28,28,0.16)';
      critiqueEl.style.color = '#7f1d1d';
      distEl.textContent = 'PASSPORT PHOTO ZONE';
      lockBtn.style.background = '#b91c1c';
    } else if (posX < 0.1 || posX > 0.9 || posY < 0.1 || posY > 0.9) {
      critiqueEl.textContent = 'EDGE HUGGER! Pull subject back onto a 3×3 dot.';
      critiqueEl.style.borderColor = '#ca8a04';
      critiqueEl.style.background = 'rgba(202,138,4,0.18)';
      critiqueEl.style.color = '#713f12';
      distEl.textContent = `DIST: ${(dist * 100).toFixed(0)}%`;
      lockBtn.style.background = '#b91c1c';
    } else {
      critiqueEl.textContent = `CLOSE — NUDGE ${(dist * 100).toFixed(0)}% TO AN AMBER INTERSECTION`;
      critiqueEl.style.borderColor = '#ca8a04';
      critiqueEl.style.background = 'rgba(202,138,4,0.18)';
      critiqueEl.style.color = '#713f12';
      distEl.textContent = `NEED ≤ 11%`;
      lockBtn.style.background = '#b91c1c';
    }
  }

  function updateFromClient(clientX: number, clientY: number): void {
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    posX = clamp((clientX - rect.left) / rect.width, 0.08, 0.92);
    posY = clamp((clientY - rect.top) / rect.height, 0.1, 0.9);
    render();
  }

  function onPointerDown(e: PointerEvent): void {
    if (completed) return;
    e.preventDefault();
    dragging = true;
    marker.style.cursor = 'grabbing';
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    updateFromClient(e.clientX, e.clientY);
  }

  function onPointerMove(e: PointerEvent): void {
    if (!dragging || completed) return;
    updateFromClient(e.clientX, e.clientY);
  }

  function onPointerUp(e: PointerEvent): void {
    if (!dragging) return;
    dragging = false;
    marker.style.cursor = 'grab';
    try {
      stage.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (completed) return;
    const step = e.shiftKey ? 0.08 : 0.04;
    if (e.key === 'ArrowLeft') posX = clamp(posX - step, 0.08, 0.92);
    else if (e.key === 'ArrowRight') posX = clamp(posX + step, 0.08, 0.92);
    else if (e.key === 'ArrowUp') posY = clamp(posY - step, 0.1, 0.9);
    else if (e.key === 'ArrowDown') posY = clamp(posY + step, 0.1, 0.9);
    else return;
    e.preventDefault();
    render();
  }

  function onLock(): void {
    if (disposed || completed) return;
    const { point, dist } = getNearestPoint(posX, posY);
    if (dist <= WIN_RADIUS) {
      completed = true;
      posX = point.x;
      posY = point.y;
      render();
      playShutterClick(soundEnabled);
      playAcquittedChime(soundEnabled);
      playStampThud(soundEnabled);
      haptic([20, 35, 20]);
      stampEl.hidden = false;
      stampEl.style.display = 'block';
      lockBtn.textContent = 'DRILL CLEARED ✓';
      lockBtn.disabled = true;
      feedbackEl.style.color = '#14532d';
      feedbackEl.textContent =
        'Clean thirds composition! Your Pixel 9 Pro XL just breathed a sigh of relief.';
      opts.onComplete();
    } else {
      playGuiltyBuzzer(soundEnabled);
      haptic([55, 35, 55]);
      feedbackEl.style.color = '#991b1b';
      feedbackEl.textContent =
        Math.hypot(posX - 0.5, posY - 0.5) <= 0.1
          ? 'Still dead center! This is not a DMV license booth, Ali. Move to an amber intersection!'
          : 'Off the power point. Slide closer until the amber ring glows green!';
    }
  }

  stage.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  marker.addEventListener('keydown', onKeyDown);
  lockBtn.addEventListener('click', onLock);

  cleanups.push(() => {
    stage.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    marker.removeEventListener('keydown', onKeyDown);
    lockBtn.removeEventListener('click', onLock);
  });

  render();

  return () => {
    disposed = true;
    for (const fn of cleanups) {
      fn();
    }
  };
}

function escapeAttr(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
