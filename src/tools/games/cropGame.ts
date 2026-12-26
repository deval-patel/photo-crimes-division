import { haptic, playAcquittedChime, playGuiltyBuzzer, playStampThud } from '../sound';

export interface CropGameOptions {
  imageSrc: string;
  onComplete: () => void;
  soundEnabled?: boolean;
}

const SKY_LINE = 0.76;
const MAX_WIN_SKY_PCT = 33;
const MIN_WIN_BOTTOM = 0.88;
const MIN_W = 0.3;
const MIN_H = 0.22;

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | null;

interface CropRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeSkyPct(crop: CropRect): number {
  const height = Math.max(0.01, crop.bottom - crop.top);
  const skyOverlap = Math.max(0, Math.min(crop.bottom, SKY_LINE) - crop.top);
  return Math.round((skyOverlap / height) * 100);
}

export function mountCropGame(container: HTMLElement, opts: CropGameOptions): () => void {
  const soundEnabled = opts.soundEnabled ?? true;
  let disposed = false;
  let completed = false;
  const cleanups: Array<() => void> = [];

  const crop: CropRect = { left: 0, right: 1, top: 0, bottom: 1 };
  let dragMode: DragMode = null;
  let startX = 0;
  let startY = 0;
  let startCrop: CropRect = { ...crop };

  container.innerHTML = `
    <div class="game-crop" id="crop-game-root" style="display:flex;flex-direction:column;gap:10px;width:100%;max-width:100%;box-sizing:border-box;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div id="crop-game-sky-badge" style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:13px;font-weight:700;padding:5px 10px;border-radius:4px;background:rgba(185,28,28,0.2);border:1.5px solid var(--crimson,#b91c1c);color:#7f1d1d;">
          SKY: 76%
        </div>
        <div id="crop-game-target-badge" style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;color:var(--ink,#1a1714);opacity:0.8;">
          GOAL: SKY ≤ 33% • KEEP FRIENDS
        </div>
      </div>

      <!-- Interactive 4:3 crop stage (3x bottom-anchored zoom centers couple so treeline sits accurately at y=76%) -->
      <div id="crop-game-stage" style="position:relative;width:100%;aspect-ratio:4/3;background:#1a1714;border:2px solid #1a1714;border-radius:6px;overflow:hidden;touch-action:none;user-select:none;">
        <img id="crop-game-img" src="${escapeAttr(opts.imageSrc)}" alt="Sky-heavy crime photo to crop" draggable="false" style="position:absolute;left:-51.25%;bottom:0;width:300%;height:300%;max-width:none;max-height:none;object-fit:cover;display:block;pointer-events:none;" />

        <!-- Subtle horizon guide aligned to actual treeline (y = 76%) -->
        <div aria-hidden="true" style="position:absolute;left:0;right:0;top:${(SKY_LINE * 100).toFixed(0)}%;border-top:1px dashed rgba(248,245,236,0.72);pointer-events:none;">
          <span style="position:absolute;right:4px;top:-14px;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:8.5px;font-weight:700;letter-spacing:0.06em;color:#f8f5ec;background:rgba(19,18,16,0.58);padding:1px 4px;border-radius:2px;">HORIZON</span>
        </div>

        <!-- Darkened masks outside crop -->
        <div id="crop-mask-top" style="position:absolute;left:0;right:0;top:0;height:0;background:rgba(13,11,9,0.72);pointer-events:none;"></div>
        <div id="crop-mask-bottom" style="position:absolute;left:0;right:0;bottom:0;height:0;background:rgba(13,11,9,0.72);pointer-events:none;"></div>
        <div id="crop-mask-left" style="position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(13,11,9,0.72);pointer-events:none;"></div>
        <div id="crop-mask-right" style="position:absolute;right:0;top:0;bottom:0;width:0;background:rgba(13,11,9,0.72);pointer-events:none;"></div>

        <!-- Active draggable crop frame -->
        <div id="crop-game-box" data-drag="move" style="position:absolute;left:0;top:0;width:100%;height:100%;border:2.5px solid #facc15;box-sizing:border-box;cursor:move;touch-action:none;">
          <!-- 3x3 grid inside active frame -->
          <div aria-hidden="true" style="position:absolute;inset:0;pointer-events:none;">
            <span style="position:absolute;top:0;bottom:0;left:33.333%;width:1px;background:rgba(248,245,236,0.5);"></span>
            <span style="position:absolute;top:0;bottom:0;left:66.666%;width:1px;background:rgba(248,245,236,0.5);"></span>
            <span style="position:absolute;left:0;right:0;top:33.333%;height:1px;background:rgba(248,245,236,0.5);"></span>
            <span style="position:absolute;left:0;right:0;top:66.666%;height:1px;background:rgba(248,245,236,0.5);"></span>
          </div>

          <!-- Top & bottom edge drag bars (44px hit height) -->
          <div data-drag="n" aria-label="Drag top edge down" style="position:absolute;left:22px;right:22px;top:-16px;height:36px;cursor:ns-resize;display:flex;align-items:center;justify-content:center;touch-action:none;">
            <span style="width:44px;height:5px;border-radius:3px;background:#facc15;border:1px solid #131210;pointer-events:none;"></span>
          </div>
          <div data-drag="s" aria-label="Drag bottom edge" style="position:absolute;left:22px;right:22px;bottom:-16px;height:36px;cursor:ns-resize;display:flex;align-items:center;justify-content:center;touch-action:none;">
            <span style="width:44px;height:5px;border-radius:3px;background:#facc15;border:1px solid #131210;pointer-events:none;"></span>
          </div>

          <!-- 4 corner handles (generous touch areas) -->
          <div data-drag="nw" style="position:absolute;left:-10px;top:-10px;width:44px;height:44px;cursor:nwse-resize;touch-action:none;">
            <span style="position:absolute;left:8px;top:8px;width:16px;height:16px;border-top:4px solid #fff;border-left:4px solid #fff;pointer-events:none;"></span>
          </div>
          <div data-drag="ne" style="position:absolute;right:-10px;top:-10px;width:44px;height:44px;cursor:nesw-resize;touch-action:none;">
            <span style="position:absolute;right:8px;top:8px;width:16px;height:16px;border-top:4px solid #fff;border-right:4px solid #fff;pointer-events:none;"></span>
          </div>
          <div data-drag="sw" style="position:absolute;left:-10px;bottom:-10px;width:44px;height:44px;cursor:nesw-resize;touch-action:none;">
            <span style="position:absolute;left:8px;bottom:8px;width:16px;height:16px;border-bottom:4px solid #fff;border-left:4px solid #fff;pointer-events:none;"></span>
          </div>
          <div data-drag="se" style="position:absolute;right:-10px;bottom:-10px;width:44px;height:44px;cursor:nwse-resize;touch-action:none;">
            <span style="position:absolute;right:8px;bottom:8px;width:16px;height:16px;border-bottom:4px solid #fff;border-right:4px solid #fff;pointer-events:none;"></span>
          </div>
        </div>

        <!-- Stamp overlay on win -->
        <div id="crop-game-stamp" hidden style="display:none;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-11deg);padding:8px 20px;border:4px solid var(--green,#15803d);background:rgba(248,245,236,0.94);color:var(--green,#15803d);font-family:var(--font-type,'Special Elite',serif);font-size:28px;letter-spacing:0.14em;pointer-events:none;">
          ACQUITTED
        </div>
      </div>

      <!-- Sliders for precision on mobile & accessibility -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;background:rgba(26,23,20,0.06);padding:8px 10px;border-radius:6px;border:1px solid rgba(26,23,20,0.16);">
        <label style="display:flex;flex-direction:column;gap:4px;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;font-weight:600;color:var(--ink,#1a1714);">
          <span>TRIM TOP: <strong id="crop-top-val">0%</strong></span>
          <input id="crop-game-top-slider" type="range" min="0" max="74" step="1" value="0" style="width:100%;min-height:36px;accent-color:#ca8a04;" />
        </label>
        <label style="display:flex;flex-direction:column;gap:4px;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;font-weight:600;color:var(--ink,#1a1714);">
          <span>BOTTOM: <strong id="crop-bottom-val">100%</strong></span>
          <input id="crop-game-bottom-slider" type="range" min="45" max="100" step="1" value="100" style="width:100%;min-height:36px;accent-color:#ca8a04;" />
        </label>
      </div>

      <!-- Quick preset buttons -->
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
        <button id="crop-preset-crime" type="button" style="min-height:48px;padding:6px 4px;border-radius:5px;border:1px solid #1a1714;background:#f8f5ec;color:#1a1714;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;font-weight:700;cursor:pointer;">Reset</button>
        <button id="crop-preset-half" type="button" style="min-height:48px;padding:6px 4px;border-radius:5px;border:1px solid #1a1714;background:#f8f5ec;color:#1a1714;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;font-weight:700;cursor:pointer;">Half Sky</button>
        <button id="crop-preset-thirds" type="button" style="min-height:48px;padding:6px 4px;border-radius:5px;border:1px solid var(--green,#15803d);background:rgba(21,128,61,0.12);color:#14532d;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;font-weight:700;cursor:pointer;">Crop to Friends</button>
      </div>

      <button id="crop-game-submit-btn" type="button" style="min-height:52px;width:100%;padding:12px 16px;border-radius:6px;border:2px solid #1a1714;background:var(--crimson,#b91c1c);color:#fff;font-family:var(--font-type,'Special Elite',serif);font-size:17px;letter-spacing:0.05em;cursor:pointer;">
        LOCK CROP &amp; JUDGE
      </button>

      <div id="crop-game-feedback" aria-live="polite" style="font-family:var(--font-sans,'IBM Plex Sans',sans-serif);font-size:13px;font-weight:600;color:var(--ink,#1a1714);min-height:20px;text-align:center;line-height:1.35;">
        Drag the yellow top handle down until sky is 33% or less — without amputating your friends!
      </div>
    </div>
  `;

  const stage = container.querySelector<HTMLElement>('#crop-game-stage')!;
  const box = container.querySelector<HTMLElement>('#crop-game-box')!;
  const maskTop = container.querySelector<HTMLElement>('#crop-mask-top')!;
  const maskBottom = container.querySelector<HTMLElement>('#crop-mask-bottom')!;
  const maskLeft = container.querySelector<HTMLElement>('#crop-mask-left')!;
  const maskRight = container.querySelector<HTMLElement>('#crop-mask-right')!;
  const skyBadge = container.querySelector<HTMLElement>('#crop-game-sky-badge')!;
  const topSlider = container.querySelector<HTMLInputElement>('#crop-game-top-slider')!;
  const bottomSlider = container.querySelector<HTMLInputElement>('#crop-game-bottom-slider')!;
  const topVal = container.querySelector<HTMLElement>('#crop-top-val')!;
  const bottomVal = container.querySelector<HTMLElement>('#crop-bottom-val')!;
  const presetCrime = container.querySelector<HTMLButtonElement>('#crop-preset-crime')!;
  const presetHalf = container.querySelector<HTMLButtonElement>('#crop-preset-half')!;
  const presetThirds = container.querySelector<HTMLButtonElement>('#crop-preset-thirds')!;
  const submitBtn = container.querySelector<HTMLButtonElement>('#crop-game-submit-btn')!;
  const stampEl = container.querySelector<HTMLElement>('#crop-game-stamp')!;
  const feedbackEl = container.querySelector<HTMLElement>('#crop-game-feedback')!;

  function render(): void {
    const lPct = crop.left * 100;
    const tPct = crop.top * 100;
    const wPct = (crop.right - crop.left) * 100;
    const hPct = (crop.bottom - crop.top) * 100;
    const bPct = (1 - crop.bottom) * 100;
    const rPct = (1 - crop.right) * 100;

    box.style.left = `${lPct.toFixed(2)}%`;
    box.style.top = `${tPct.toFixed(2)}%`;
    box.style.width = `${wPct.toFixed(2)}%`;
    box.style.height = `${hPct.toFixed(2)}%`;

    maskTop.style.height = `${tPct.toFixed(2)}%`;
    maskBottom.style.height = `${bPct.toFixed(2)}%`;
    maskLeft.style.top = `${tPct.toFixed(2)}%`;
    maskLeft.style.bottom = `${bPct.toFixed(2)}%`;
    maskLeft.style.width = `${lPct.toFixed(2)}%`;
    maskRight.style.top = `${tPct.toFixed(2)}%`;
    maskRight.style.bottom = `${bPct.toFixed(2)}%`;
    maskRight.style.width = `${rPct.toFixed(2)}%`;

    topSlider.value = String(Math.round(tPct));
    bottomSlider.value = String(Math.round(crop.bottom * 100));
    topVal.textContent = `${Math.round(tPct)}%`;
    bottomVal.textContent = `${Math.round(crop.bottom * 100)}%`;

    const skyPct = computeSkyPct(crop);
    const friendsSafe = crop.bottom >= MIN_WIN_BOTTOM;
    const winningNow = skyPct <= MAX_WIN_SKY_PCT && friendsSafe;

    skyBadge.textContent = `SKY: ${skyPct}%`;
    if (winningNow) {
      skyBadge.style.background = 'rgba(21,128,61,0.22)';
      skyBadge.style.borderColor = '#15803d';
      skyBadge.style.color = '#14532d';
      box.style.borderColor = '#22c55e';
    } else if (skyPct <= 50) {
      skyBadge.style.background = 'rgba(202,138,4,0.22)';
      skyBadge.style.borderColor = '#ca8a04';
      skyBadge.style.color = '#713f12';
      box.style.borderColor = '#facc15';
    } else {
      skyBadge.style.background = 'rgba(185,28,28,0.2)';
      skyBadge.style.borderColor = '#b91c1c';
      skyBadge.style.color = '#7f1d1d';
      box.style.borderColor = '#facc15';
    }
  }

  function applyPreset(left: number, right: number, top: number, bottom: number, note: string): void {
    if (completed) return;
    crop.left = left;
    crop.right = right;
    crop.top = top;
    crop.bottom = bottom;
    feedbackEl.style.color = '#1a1714';
    feedbackEl.textContent = note;
    render();
  }

  function onPointerDown(e: PointerEvent): void {
    if (completed) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-drag]');
    if (!target) return;
    const mode = target.dataset.drag as DragMode;
    if (!mode) return;
    e.preventDefault();
    dragMode = mode;
    startX = e.clientX;
    startY = e.clientY;
    startCrop = { ...crop };
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  function onPointerMove(e: PointerEvent): void {
    if (!dragMode || completed) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dx = (e.clientX - startX) / rect.width;
    const dy = (e.clientY - startY) / rect.height;

    if (dragMode === 'move') {
      const w = startCrop.right - startCrop.left;
      const h = startCrop.bottom - startCrop.top;
      crop.left = clamp(startCrop.left + dx, 0, 1 - w);
      crop.right = crop.left + w;
      crop.top = clamp(startCrop.top + dy, 0, 1 - h);
      crop.bottom = crop.top + h;
    } else {
      if (dragMode.includes('n')) {
        crop.top = clamp(startCrop.top + dy, 0, startCrop.bottom - MIN_H);
      }
      if (dragMode.includes('s')) {
        crop.bottom = clamp(startCrop.bottom + dy, startCrop.top + MIN_H, 1);
      }
      if (dragMode.includes('w')) {
        crop.left = clamp(startCrop.left + dx, 0, startCrop.right - MIN_W);
      }
      if (dragMode.includes('e')) {
        crop.right = clamp(startCrop.right + dx, startCrop.left + MIN_W, 1);
      }
    }
    render();
  }

  function onPointerUp(e: PointerEvent): void {
    if (!dragMode) return;
    dragMode = null;
    try {
      stage.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
  }

  function onTopSlider(): void {
    if (completed) return;
    const val = parseFloat(topSlider.value) / 100;
    crop.top = clamp(val, 0, crop.bottom - MIN_H);
    render();
  }

  function onBottomSlider(): void {
    if (completed) return;
    const val = parseFloat(bottomSlider.value) / 100;
    crop.bottom = clamp(val, crop.top + MIN_H, 1);
    render();
  }

  function onSubmit(): void {
    if (disposed || completed) return;
    const skyPct = computeSkyPct(crop);
    const friendsSafe = crop.bottom >= MIN_WIN_BOTTOM;
    if (skyPct <= MAX_WIN_SKY_PCT && friendsSafe) {
      completed = true;
      stampEl.hidden = false;
      stampEl.style.display = 'block';
      submitBtn.textContent = 'DRILL CLEARED ✓';
      submitBtn.style.background = '#15803d';
      submitBtn.disabled = true;
      feedbackEl.style.color = '#14532d';
      feedbackEl.textContent = `ACQUITTED! ${skyPct}% sky and the actual humans survived the crop. That's how you frame a Pixel photo!`;
      playAcquittedChime(soundEnabled);
      playStampThud(soundEnabled);
      haptic([25, 40, 25]);
      opts.onComplete();
    } else if (!friendsSafe) {
      playGuiltyBuzzer(soundEnabled);
      haptic([60, 40, 60]);
      feedbackEl.style.color = '#991b1b';
      feedbackEl.textContent =
        'GUILTY OF ABANDONMENT! You cropped off the friends band (keep Bottom ≥ 88%). Bring the humans back!';
    } else {
      playGuiltyBuzzer(soundEnabled);
      haptic([60, 40, 60]);
      feedbackEl.style.color = '#991b1b';
      feedbackEl.textContent = `STILL ${skyPct}% EMPTY SKY! We don't need a meteorological report — trim top down until Sky ≤ 33%.`;
    }
  }

  stage.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  topSlider.addEventListener('input', onTopSlider);
  bottomSlider.addEventListener('input', onBottomSlider);
  submitBtn.addEventListener('click', onSubmit);

  const onResetClick = () => applyPreset(0, 1, 0, 1, 'Back to the crime scene: 76% empty atmosphere.');
  const onHalfClick = () => applyPreset(0.05, 0.95, 0.45, 1, 'Getting warmer — still too much sky for a portrait.');
  const onThirdsClick = () => applyPreset(0.14, 0.86, 0.65, 1, 'Tightened onto the friends — check SKY% and tap Lock Crop!');
  presetCrime.addEventListener('click', onResetClick);
  presetHalf.addEventListener('click', onHalfClick);
  presetThirds.addEventListener('click', onThirdsClick);

  cleanups.push(() => {
    stage.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    topSlider.removeEventListener('input', onTopSlider);
    bottomSlider.removeEventListener('input', onBottomSlider);
    submitBtn.removeEventListener('click', onSubmit);
    presetCrime.removeEventListener('click', onResetClick);
    presetHalf.removeEventListener('click', onHalfClick);
    presetThirds.removeEventListener('click', onThirdsClick);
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
