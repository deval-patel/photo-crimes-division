import { analyzeImage } from '../lab/analyze';
import { detectFaces } from '../lab/faces';
import { canvasToImageData, loadImageToCanvas, makeThumbnailDataUrl } from '../lab/imageUtils';
import { evaluateQuickRoast } from '../lab/verdict';
import { loadState, recordQuickVerdict } from '../state';
import { navigate } from '../router';
import { haptic, playShutterClick } from '../tools/sound';
import { blobToDataUrl, escapeHtml, nextFrame, showScannerOverlay } from './shell';

export function renderQuickLabView(container: HTMLElement): () => void {
  const state = loadState();
  let disposed = false;

  container.innerHTML = `
    <div class="back-row">
      <button type="button" id="btn-quick-back" class="btn btn--ghost btn--sm">← Case Board</button>
      <span class="font-mono" style="font-size:11px;color:var(--amber-bright);">PARTY MODE</span>
    </div>

    <div class="tape-banner" aria-hidden="true">
      INSTANT ROAST LAB • ALL DETECTORS ARMED
    </div>

    <div>
      <div class="folder-tab folder-tab--amber">EXPRESS COURT</div>
      <section class="manila-surface quick-hero">
        <h1 class="quick-hero__title">Quick Roast Lab</h1>
        <p class="arraignment-charges">
          Hand the Pixel 9 Pro XL to anyone at the party. Upload or snap <strong>any photo</strong>
          and Judge ${escapeHtml(state.judgeName)} will instantly run every forensic detector
          and deliver a brutal on-device ruling.
        </p>
        <div class="quick-counter" id="quick-roast-counter">
          ROASTS ISSUED: ${state.quickRoastCount}
        </div>
      </section>
    </div>

    <div id="quick-error" class="error-banner hidden" role="alert"></div>

    <div class="upload-slot">
      <div class="upload-slot__label">Drop Evidence for Instant Roast</div>
      <div class="upload-slot__empty" style="aspect-ratio:16/9;">
        <span style="font-family:var(--font-type);font-size:18px;color:var(--amber-bright);">SNAP OR UPLOAD ANY PHOTO</span>
        <span>Analysis starts automatically • Zero cloud uploads</span>
      </div>
      <label class="btn btn--amber btn--block file-btn" for="quick-lab-input">
        <span>Choose / Snap Photo to Roast →</span>
        <input id="quick-lab-input" type="file" accept="image/*" />
      </label>
    </div>

    <section class="section-card" aria-label="Detectors active in Quick Roast Lab">
      <div class="section-card__kicker">
        <span>Active Forensic Suite</span>
        <span>ON-DEVICE</span>
      </div>
      <div class="check-pills">
        <span class="check-pill">Sky Ratio %</span>
        <span class="check-pill">Blink Detection</span>
        <span class="check-pill">Headroom Crop</span>
        <span class="check-pill">Sharpness</span>
        <span class="check-pill">Exposure</span>
        <span class="check-pill">Noise / ISO</span>
        <span class="check-pill">Thumb Corner</span>
        <span class="check-pill">Rule of Thirds</span>
      </div>
    </section>
  `;

  container.querySelector<HTMLButtonElement>('#btn-quick-back')?.addEventListener('click', () => {
    haptic(15);
    navigate('#/board');
  });

  const errorEl = container.querySelector<HTMLElement>('#quick-error')!;
  const input = container.querySelector<HTMLInputElement>('#quick-lab-input')!;

  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;

    errorEl.classList.add('hidden');
    errorEl.textContent = '';
    playShutterClick(loadState().soundEnabled);
    haptic(25);

    let previewUrl: string | null = null;
    try {
      previewUrl = await blobToDataUrl(file);
    } catch {
      previewUrl = null;
    }

    const scanner = showScannerOverlay(previewUrl, 'Preparing all 8 forensic detectors…');
    try {
      await nextFrame();
      const [analysisCanvas, faceCanvas] = await Promise.all([
        loadImageToCanvas(file, 512),
        loadImageToCanvas(file, 1024),
      ]);

      scanner.update('Scanning faces for closed eyes & headroom…');
      const faceOutcome = await detectFaces(faceCanvas);

      scanner.update('Measuring sky hogging, blur, exposure & thirds…');
      const imgData = canvasToImageData(analysisCanvas);
      const metrics = analyzeImage(imgData, faceOutcome.faces);
      metrics.faceDetectorStatus = faceOutcome.status;

      const verdict = evaluateQuickRoast(metrics);
      const displayPreview = makeThumbnailDataUrl(faceCanvas, 900);
      recordQuickVerdict(verdict, displayPreview);

      scanner.close();
      if (!disposed) {
        navigate('#/verdict/quick');
      }
    } catch (err) {
      scanner.close();
      const msg = err instanceof Error ? err.message : 'Unable to analyze that photo.';
      errorEl.textContent = `Quick Lab error: ${msg}`;
      errorEl.classList.remove('hidden');
    }
  });

  return () => {
    disposed = true;
  };
}
