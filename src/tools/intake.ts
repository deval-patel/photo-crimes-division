import { haptic, playShutterClick, playStampThud } from './sound';

export interface MugshotBoothOptions {
  defendantName: string;
  bookingNumber: string;
  onBooked: (mugshotDataUrl: string) => void;
  soundEnabled?: boolean;
}

const HEIGHT_MARKS = ["6'4\"", "6'2\"", "6'0\"", "5'10\"", "5'8\"", "5'6\"", "5'4\"", "5'2\"", "5'0\""];

function drawHeightChart(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  ink = false,
): void {
  const topY = Math.round(h * 0.08);
  const bottomY = Math.round(h * 0.77);
  const step = (bottomY - topY) / (HEIGHT_MARKS.length - 1);
  // Light lines for dark photo backdrops; graphite lines for the paper sketch
  const majorLine = ink ? 'rgba(38, 33, 27, 0.3)' : 'rgba(248, 245, 236, 0.36)';
  const minorLine = ink ? 'rgba(38, 33, 27, 0.22)' : 'rgba(248, 245, 236, 0.2)';

  ctx.save();
  ctx.font = `600 ${Math.round(w * 0.032)}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'middle';

  HEIGHT_MARKS.forEach((label, idx) => {
    const y = topY + idx * step;
    // Major horizontal line
    ctx.strokeStyle = majorLine;
    ctx.lineWidth = idx % 2 === 0 ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();

    // Left and right labels
    ctx.fillStyle = 'rgba(19, 18, 16, 0.6)';
    ctx.fillRect(6, y - 11, w * 0.13, 22);
    ctx.fillRect(w - 6 - w * 0.13, y - 11, w * 0.13, 22);

    ctx.fillStyle = 'rgba(248, 245, 236, 0.92)';
    ctx.textAlign = 'left';
    ctx.fillText(label, 12, y);
    ctx.textAlign = 'right';
    ctx.fillText(label, w - 12, y);

    // Half-mark tick between rows
    if (idx < HEIGHT_MARKS.length - 1) {
      const midY = y + step * 0.5;
      ctx.strokeStyle = minorLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w * 0.09, midY);
      ctx.moveTo(w * 0.91, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();
    }
  });
  ctx.restore();
}

function drawSlatePlacard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  defendantName: string,
  bookingNumber: string,
): void {
  const plateW = Math.round(w * 0.84);
  const plateH = Math.round(h * 0.19);
  const plateX = Math.round((w - plateW) / 2);
  const plateY = h - plateH - Math.round(h * 0.035);

  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fillRect(plateX + 6, plateY + 6, plateW, plateH);

  // Dark precinct placard
  ctx.fillStyle = '#151412';
  ctx.fillRect(plateX, plateY, plateW, plateH);

  // Cream border
  ctx.strokeStyle = '#e7dcc2';
  ctx.lineWidth = 4;
  ctx.strokeRect(plateX + 6, plateY + 6, plateW - 12, plateH - 12);

  // Header divider strip
  const headerH = Math.round(plateH * 0.28);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(plateX + 10, plateY + 10, plateW - 20, headerH);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#f8f5ec';
  ctx.font = `700 ${Math.round(w * 0.034)}px "JetBrains Mono", monospace`;
  ctx.fillText('PHOTO CRIMES DIV.', w / 2, plateY + 10 + headerH / 2);

  // Defendant name scaled safely to fit width
  const nameUpper = defendantName.toUpperCase();
  let nameSize = Math.round(w * 0.072);
  ctx.font = `700 ${nameSize}px "Special Elite", Georgia, serif`;
  while (ctx.measureText(nameUpper).width > plateW - 44 && nameSize > 22) {
    nameSize -= 2;
    ctx.font = `700 ${nameSize}px "Special Elite", Georgia, serif`;
  }
  ctx.fillStyle = '#f8f5ec';
  ctx.fillText(nameUpper, w / 2, plateY + headerH + plateH * 0.31);

  ctx.fillStyle = '#e7dcc2';
  ctx.font = `600 ${Math.round(w * 0.034)}px "JetBrains Mono", monospace`;
  ctx.fillText(bookingNumber, w / 2, plateY + plateH - Math.round(plateH * 0.16));
  ctx.restore();
}

function applyNoirTone(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Manual warm-noir contrast grade so it works identically across Safari/Chrome/headless
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    // Blend 68% warm monochrome with 32% original color + slight contrast curve
    const cLum = Math.max(0, Math.min(255, (lum - 128) * 1.16 + 122));
    d[i] = Math.min(255, cLum * 0.72 + d[i] * 0.28 + 6);
    d[i + 1] = Math.min(255, cLum * 0.7 + d[i + 1] * 0.28 + 2);
    d[i + 2] = Math.max(0, cLum * 0.63 + d[i + 2] * 0.28 - 4);
  }
  ctx.putImageData(img, 0, 0);

  // Subtle corner vignette
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.22, w * 0.5, h * 0.5, h * 0.72);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(13,11,9,0.58)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function compositeMugshot(
  source: HTMLVideoElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  opts: MugshotBoothOptions,
  mirror: boolean,
): string {
  const w = 640;
  const h = 800;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#26231e';
  ctx.fillRect(0, 0, w, h);

  // Cover-fit crop
  const targetRatio = w / h;
  const srcRatio = srcW / srcH;
  let drawW = w;
  let drawH = h;
  let dx = 0;
  let dy = 0;
  if (srcRatio > targetRatio) {
    drawW = h * srcRatio;
    dx = (w - drawW) / 2;
  } else {
    drawH = w / srcRatio;
    dy = (h - drawH) * 0.35; // slight top bias keeps heads under height lines
  }

  ctx.save();
  if (mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, dx, dy, drawW, drawH);
  ctx.restore();

  applyNoirTone(ctx, w, h);
  drawHeightChart(ctx, w, h);
  drawSlatePlacard(ctx, w, h, opts.defendantName, opts.bookingNumber);

  return canvas.toDataURL('image/jpeg', 0.88);
}

const SUSPECT_SKETCH_URL = `${import.meta.env.BASE_URL}evidence/suspect-sketch.webp`;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

/** Forensic composite sketch of the defendant, booked with height chart + slate. */
async function renderSuspectSketchMugshot(opts: MugshotBoothOptions): Promise<string> {
  const sketch = await loadImage(SUSPECT_SKETCH_URL);
  const w = 640;
  const h = 800;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e7dcc2';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(sketch, 0, 0, w, h);

  // Faint manila wash so the paper matches the case-file palette
  ctx.fillStyle = 'rgba(231, 220, 194, 0.16)';
  ctx.fillRect(0, 0, w, h);

  drawHeightChart(ctx, w, h, true);

  // Soft edge burn like an old file photo
  const burn = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.3, w * 0.5, h * 0.5, h * 0.74);
  burn.addColorStop(0, 'rgba(60, 48, 32, 0)');
  burn.addColorStop(1, 'rgba(60, 48, 32, 0.3)');
  ctx.fillStyle = burn;
  ctx.fillRect(0, 0, w, h);

  const badgeText = 'COMPOSITE SKETCH • REFUSED CAM';
  ctx.save();
  ctx.font = '700 15px "JetBrains Mono", monospace';
  const badgeW = Math.max(256, Math.ceil(ctx.measureText(badgeText).width) + 22);
  ctx.fillStyle = 'rgba(185, 28, 28, 0.92)';
  ctx.fillRect((w - badgeW) / 2, 14, badgeW, 30);
  ctx.fillStyle = '#f8f5ec';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, w / 2, 29);
  ctx.restore();

  drawSlatePlacard(ctx, w, h, opts.defendantName, opts.bookingNumber);

  return canvas.toDataURL('image/jpeg', 0.88);
}

/** Offline-safe fallback if the sketch asset can't be loaded. */
function renderSilhouetteMugshot(opts: MugshotBoothOptions): string {
  const w = 640;
  const h = 800;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Aged warm precinct backdrop wall
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.36, 40, w * 0.5, h * 0.48, h * 0.68);
  bg.addColorStop(0, '#5a5245');
  bg.addColorStop(0.58, '#302b24');
  bg.addColorStop(1, '#191714');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Draw height chart behind suspect silhouette
  drawHeightChart(ctx, w, h);

  // Subtle detective spotlight halo
  const halo = ctx.createRadialGradient(w * 0.5, h * 0.32, 10, w * 0.5, h * 0.32, w * 0.36);
  halo.addColorStop(0, 'rgba(231, 220, 194, 0.24)');
  halo.addColorStop(1, 'rgba(231, 220, 194, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Classic noir trench-coat & fedora suspect silhouette holding a glowing phone/camera outline
  ctx.save();
  ctx.fillStyle = '#12100e';
  ctx.strokeStyle = 'rgba(231, 220, 194, 0.38)';
  ctx.lineWidth = 3;

  // Shoulders & trench coat
  ctx.beginPath();
  ctx.moveTo(w * 0.14, h * 0.82);
  ctx.quadraticCurveTo(w * 0.16, h * 0.55, w * 0.36, h * 0.51);
  ctx.lineTo(w * 0.42, h * 0.44);
  ctx.lineTo(w * 0.58, h * 0.44);
  ctx.lineTo(w * 0.64, h * 0.51);
  ctx.quadraticCurveTo(w * 0.84, h * 0.55, w * 0.86, h * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Collar lapels
  ctx.strokeStyle = 'rgba(231, 220, 194, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.39, h * 0.48);
  ctx.lineTo(w * 0.5, h * 0.66);
  ctx.lineTo(w * 0.61, h * 0.48);
  ctx.stroke();

  // Neck + head silhouette
  ctx.fillStyle = '#12100e';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.33, w * 0.115, h * 0.125, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(231, 220, 194, 0.35)';
  ctx.stroke();

  // Classic camera aperture emblem over face (noir sketch redacted feel)
  ctx.save();
  ctx.strokeStyle = 'rgba(202, 138, 4, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.33, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.33, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ca8a04';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NO PHOTO', w * 0.5, h * 0.32);
  ctx.fillText('ON FILE', w * 0.5, h * 0.35);
  ctx.restore();

  // Subtle corner "POLICE SKETCH" badge
  const badgeText = 'FILE SKETCH • REFUSED CAM';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  const badgeW = Math.max(256, Math.ceil(ctx.measureText(badgeText).width) + 22);
  ctx.fillStyle = 'rgba(185, 28, 28, 0.9)';
  ctx.fillRect(w * 0.08, h * 0.045, badgeW, 30);
  ctx.fillStyle = '#f8f5ec';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, w * 0.08 + 11, h * 0.045 + 15);

  ctx.restore();

  // Slate placard on bottom
  drawSlatePlacard(ctx, w, h, opts.defendantName, opts.bookingNumber);

  return canvas.toDataURL('image/jpeg', 0.88);
}

export function mountMugshotBooth(
  container: HTMLElement,
  opts: MugshotBoothOptions,
): () => void {
  const soundEnabled = opts.soundEnabled ?? true;
  let disposed = false;
  let stream: MediaStream | null = null;
  let booked = false;
  const cleanups: Array<() => void> = [];

  const heightOverlayHtml = HEIGHT_MARKS.map((mark, i) => {
    const pct = 8 + (i / (HEIGHT_MARKS.length - 1)) * 69;
    return `
      <div style="position:absolute;left:0;right:0;top:${pct.toFixed(2)}%;border-top:${i % 2 === 0 ? '1.5px' : '1px'} solid rgba(248,245,236,0.34);pointer-events:none;">
        <span style="position:absolute;left:6px;top:-9px;padding:1px 4px;background:rgba(19,18,16,0.65);color:rgba(248,245,236,0.88);font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:10px;font-weight:600;">${mark}</span>
        <span style="position:absolute;right:6px;top:-9px;padding:1px 4px;background:rgba(19,18,16,0.65);color:rgba(248,245,236,0.88);font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:10px;font-weight:600;">${mark}</span>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="pcd-mugshot-booth" id="mugshot-booth-root" style="display:flex;flex-direction:column;gap:12px;width:100%;max-width:100%;box-sizing:border-box;">
      <div class="pcd-mugshot-frame" id="mugshot-frame" style="position:relative;width:100%;aspect-ratio:4/5;max-height:430px;background:#26231e;border:3px solid var(--paper,#e7dcc2);border-radius:6px;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,0.48);">
        <video id="mugshot-video" autoplay playsinline muted style="width:100%;height:100%;object-fit:cover;transform:scaleX(-1);filter:grayscale(0.65) sepia(0.18) contrast(1.12);display:block;"></video>
        <img id="mugshot-preview-img" alt="Booked mugshot preview" hidden style="display:none;width:100%;height:100%;object-fit:cover;" />

        <!-- Height chart lines -->
        <div id="mugshot-height-lines" aria-hidden="true" style="position:absolute;inset:0;pointer-events:none;">
          ${heightOverlayHtml}
        </div>

        <!-- Camera fallback message inside frame -->
        <div id="mugshot-no-cam" hidden style="position:absolute;inset:0 0 24% 0;display:none;flex-direction:column;align-items:center;justify-content:center;padding:20px 58px;text-align:center;gap:8px;">
          <span style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:10.5px;letter-spacing:0.1em;padding:3px 8px;border:1px solid var(--amber,#ca8a04);color:#fde68a;background:rgba(19,18,16,0.78);">CAMERA STANDBY</span>
          <span style="font-family:var(--font-type,'Special Elite',serif);font-size:16.5px;line-height:1.2;color:var(--paper,#e7dcc2);">NO FRONT CAMERA DETECTED</span>
          <span style="font-family:var(--font-sans,'IBM Plex Sans',sans-serif);font-size:12.5px;line-height:1.35;color:rgba(231,220,194,0.84);max-width:230px;">Upload a photo or book with the Official Suspect Sketch below.</span>
        </div>

        <!-- Precinct slate placard -->
        <div id="mugshot-slate" style="position:absolute;left:8%;right:8%;bottom:3.5%;background:#151412;border:2px solid var(--paper,#e7dcc2);box-shadow:4px 4px 0 rgba(0,0,0,0.5);pointer-events:none;text-align:center;overflow:hidden;">
          <div style="background:var(--crimson,#b91c1c);color:#f8f5ec;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:10px;font-weight:700;letter-spacing:0.12em;padding:3px 6px;">PHOTO CRIMES DIV.</div>
          <div style="padding:6px 8px 7px;">
            <div style="font-family:var(--font-type,'Special Elite',serif);font-size:18px;color:#f8f5ec;letter-spacing:0.06em;line-height:1.15;word-break:break-word;">${escapeHtml(opts.defendantName.toUpperCase())}</div>
            <div style="font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:10px;color:var(--paper,#e7dcc2);letter-spacing:0.08em;margin-top:2px;">${escapeHtml(opts.bookingNumber)}</div>
          </div>
        </div>

        <!-- Flash/stamp confirmation overlay -->
        <div id="mugshot-stamp" hidden style="position:absolute;top:18%;left:50%;transform:translate(-50%,-50%) rotate(-12deg);display:none;padding:8px 18px;border:4px solid var(--crimson,#b91c1c);color:var(--crimson,#b91c1c);background:rgba(248,245,236,0.92);font-family:var(--font-type,'Special Elite',serif);font-size:28px;letter-spacing:0.14em;pointer-events:none;">BOOKED</div>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;">
        <button id="mugshot-capture-btn" type="button" style="min-height:54px;width:100%;padding:12px 16px;border-radius:6px;border:2px solid var(--paper,#e7dcc2);background:var(--crimson,#b91c1c);color:#fff;font-family:var(--font-type,'Special Elite',serif);font-size:17px;letter-spacing:0.06em;cursor:pointer;">
          SNAP MUGSHOT &amp; BOOK
        </button>

        <div style="display:grid;grid-template-columns:1fr;gap:8px;">
          <div style="position:relative;">
            <input id="mugshot-upload-input" type="file" accept="image/*" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;" />
            <label for="mugshot-upload-input" id="mugshot-upload-label" style="display:flex;align-items:center;justify-content:center;min-height:48px;width:100%;padding:10px 14px;box-sizing:border-box;border-radius:6px;border:1.5px solid var(--paper,#e7dcc2);background:rgba(231,220,194,0.12);color:var(--paper,#e7dcc2);font-family:var(--font-sans,'IBM Plex Sans',sans-serif);font-size:14px;font-weight:600;cursor:pointer;text-align:center;">
              Upload Mugshot Photo
            </label>
          </div>

          <button id="mugshot-silhouette-btn" type="button" style="min-height:48px;width:100%;padding:10px 14px;border-radius:6px;border:1.5px dashed var(--amber,#ca8a04);background:rgba(202,138,4,0.12);color:#fde68a;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:12px;font-weight:700;letter-spacing:0.04em;cursor:pointer;">
            Use Official Suspect Sketch
          </button>
        </div>

        <p id="mugshot-status" style="margin:0;text-align:center;font-family:var(--font-mono,'JetBrains Mono',monospace);font-size:11px;color:rgba(231,220,194,0.72);min-height:16px;"></p>
      </div>
    </div>
  `;

  const videoEl = container.querySelector<HTMLVideoElement>('#mugshot-video')!;
  const previewImg = container.querySelector<HTMLImageElement>('#mugshot-preview-img')!;
  const heightLines = container.querySelector<HTMLElement>('#mugshot-height-lines')!;
  const slateEl = container.querySelector<HTMLElement>('#mugshot-slate')!;
  const noCamEl = container.querySelector<HTMLElement>('#mugshot-no-cam')!;
  const stampEl = container.querySelector<HTMLElement>('#mugshot-stamp')!;
  const captureBtn = container.querySelector<HTMLButtonElement>('#mugshot-capture-btn')!;
  const uploadInput = container.querySelector<HTMLInputElement>('#mugshot-upload-input')!;
  const silhouetteBtn = container.querySelector<HTMLButtonElement>('#mugshot-silhouette-btn')!;
  const statusEl = container.querySelector<HTMLElement>('#mugshot-status')!;

  function finishBooking(dataUrl: string, message: string): void {
    if (disposed || booked) return;
    booked = true;
    playStampThud(soundEnabled);
    haptic([25, 35, 25]);
    videoEl.style.display = 'none';
    noCamEl.hidden = true;
    noCamEl.style.display = 'none';
    heightLines.style.display = 'none';
    slateEl.style.display = 'none';
    previewImg.src = dataUrl;
    previewImg.hidden = false;
    previewImg.style.display = 'block';
    stampEl.hidden = false;
    stampEl.style.display = 'block';
    statusEl.textContent = message;
    opts.onBooked(dataUrl);
  }

  function showCameraFallback(reason: string): void {
    if (disposed) return;
    videoEl.style.display = 'none';
    noCamEl.hidden = false;
    noCamEl.style.display = 'flex';
    captureBtn.disabled = true;
    captureBtn.style.opacity = '0.45';
    captureBtn.style.cursor = 'not-allowed';
    statusEl.textContent = reason;
  }

  function onCaptureClick(): void {
    if (disposed || booked) return;
    if (!videoEl.videoWidth || !videoEl.videoHeight) {
      statusEl.textContent = 'Camera still initializing — try the sketch or upload.';
      return;
    }
    playShutterClick(soundEnabled);
    const dataUrl = compositeMugshot(
      videoEl,
      videoEl.videoWidth,
      videoEl.videoHeight,
      opts,
      true,
    );
    finishBooking(dataUrl, 'Mugshot entered into evidence.');
  }

  function onUploadChange(): void {
    const file = uploadInput.files?.[0];
    if (!file || disposed || booked) return;
    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        if (!disposed && !booked) {
          playShutterClick(soundEnabled);
          const dataUrl = compositeMugshot(img, img.naturalWidth, img.naturalHeight, opts, false);
          finishBooking(dataUrl, 'Uploaded photo stamped & filed.');
        }
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      if (!disposed) {
        statusEl.textContent = 'Could not read that image. Try another photo or sketch.';
      }
    };
    img.src = objUrl;
    uploadInput.value = '';
  }

  function onSilhouetteClick(): void {
    if (disposed || booked || silhouetteBtn.disabled) return;
    silhouetteBtn.disabled = true;
    statusEl.textContent = 'Sketch artist pulling the file…';
    renderSuspectSketchMugshot(opts)
      .then((dataUrl) => finishBooking(dataUrl, 'Forensic composite sketch filed.'))
      .catch(() => finishBooking(renderSilhouetteMugshot(opts), 'Suspect silhouette sketch filed.'))
      .finally(() => {
        if (!disposed) silhouetteBtn.disabled = false;
      });
  }

  captureBtn.addEventListener('click', onCaptureClick);
  uploadInput.addEventListener('change', onUploadChange);
  silhouetteBtn.addEventListener('click', onSilhouetteClick);
  cleanups.push(() => {
    captureBtn.removeEventListener('click', onCaptureClick);
    uploadInput.removeEventListener('change', onUploadChange);
    silhouetteBtn.removeEventListener('click', onSilhouetteClick);
  });

  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    showCameraFallback('Camera unavailable — upload a photo or use the sketch.');
  } else {
    statusEl.textContent = 'Opening precinct mugshot camera…';
    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 720 },
          height: { ideal: 960 },
        },
        audio: false,
      })
      .then((mediaStream) => {
        if (disposed) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        videoEl.srcObject = mediaStream;
        videoEl.play().catch(() => {
          /* ignore */
        });
        statusEl.textContent = 'Chin up, defendant. Look into the lens.';
      })
      .catch(() => {
        if (!disposed) {
          showCameraFallback('Front camera blocked — upload a photo or use the sketch.');
        }
      });
  }

  return () => {
    disposed = true;
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    videoEl.srcObject = null;
    for (const fn of cleanups) {
      fn();
    }
  };
}

function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
