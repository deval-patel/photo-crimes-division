import { getCaseById } from '../content/cases';
import { analyzeImage } from '../lab/analyze';
import { detectFaces } from '../lab/faces';
import { canvasToImageData, loadImageToCanvas, makeThumbnailDataUrl } from '../lab/imageUtils';
import { evaluateCase } from '../lab/verdict';
import { loadState, recordVerdict } from '../state';
import { navigate } from '../router';
import { mountLiveCoach } from '../tools/liveCoach';
import { haptic, playShutterClick } from '../tools/sound';
import type { CaseId } from '../types';
import { blobToDataUrl, escapeHtml, nextFrame, showScannerOverlay } from './shell';

export function renderMissionView(container: HTMLElement, caseId: CaseId): () => void {
  const c = getCaseById(caseId);
  if (!c) {
    navigate('#/board');
    return () => {};
  }

  const state = loadState();
  const objectUrls: string[] = [];
  let cleanupCoach: (() => void) | null = null;
  let disposed = false;

  const trackUrl = (file: Blob): string => {
    const url = URL.createObjectURL(file);
    objectUrls.push(url);
    return url;
  };

  container.innerHTML = `
    <div class="back-row">
      <button type="button" id="btn-mission-back" class="btn btn--ghost btn--sm">← ${escapeHtml(c.caseCode)} File</button>
      <span class="font-mono text-muted" style="font-size:11px;">FIELD MISSION</span>
    </div>

    <div>
      <div class="folder-tab ${c.isSignatureCrime ? 'folder-tab--crimson' : 'folder-tab--amber'}">
        ${escapeHtml(c.caseCode)} • SUBMIT EVIDENCE
      </div>
      <section class="manila-surface mission-brief">
        <h1 class="mission-brief__title">${escapeHtml(c.title)}</h1>
        <p class="mission-brief__text">${escapeHtml(c.missionBrief)}</p>
      </section>
    </div>

    <div id="mission-error" class="error-banner hidden" role="alert"></div>
    <div id="mission-body"></div>
  `;

  container.querySelector<HTMLButtonElement>('#btn-mission-back')?.addEventListener('click', () => {
    haptic(15);
    navigate(`#/case/${c.id}`);
  });

  const errorEl = container.querySelector<HTMLElement>('#mission-error')!;
  const bodyEl = container.querySelector<HTMLElement>('#mission-body')!;

  const showError = (msg: string): void => {
    errorEl.textContent = msg;
    errorEl.classList.remove('hidden');
  };

  const clearError = (): void => {
    errorEl.textContent = '';
    errorEl.classList.add('hidden');
  };

  const runAnalysis = async (
    targetBlob: Blob,
    opts?: { tiltDeg?: number | null; beforeBlob?: Blob | null },
  ): Promise<void> => {
    clearError();
    let previewUrl: string | null = null;
    try {
      previewUrl = await blobToDataUrl(targetBlob);
    } catch {
      previewUrl = null;
    }

    const scanner = showScannerOverlay(previewUrl, 'Loading exhibit into evidence frame…');
    try {
      await nextFrame();
      let beforeSharpness: number | undefined;
      if (opts?.beforeBlob) {
        scanner.update('Measuring greasy BEFORE lens haze…');
        const beforeCanvas = await loadImageToCanvas(opts.beforeBlob, 512);
        const beforeData = canvasToImageData(beforeCanvas);
        const beforeMetrics = analyzeImage(beforeData, []);
        beforeSharpness = beforeMetrics.sharpness;
      }

      scanner.update('Scaling exhibit & running on-device face scan…');
      const [analysisCanvas, faceCanvas] = await Promise.all([
        loadImageToCanvas(targetBlob, 512),
        loadImageToCanvas(targetBlob, 1024),
      ]);

      const faceOutcome = await detectFaces(faceCanvas);
      scanner.update('Checking sky ratio, horizon, exposure & sharpness…');
      const imgData = canvasToImageData(analysisCanvas);
      const metrics = analyzeImage(imgData, faceOutcome.faces, opts?.tiltDeg ?? null, beforeSharpness);
      metrics.faceDetectorStatus = faceOutcome.status;

      const verdict = evaluateCase(c, metrics);
      const thumbDataUrl = makeThumbnailDataUrl(analysisCanvas, 180);
      const displayPreview = makeThumbnailDataUrl(faceCanvas, 900);

      recordVerdict(c.id, verdict, thumbDataUrl, displayPreview);
      scanner.close();
      if (!disposed) {
        navigate(`#/verdict/${c.id}`);
      }
    } catch (err) {
      scanner.close();
      const message = err instanceof Error ? err.message : 'Unable to analyze that image.';
      showError(`Forensics Lab error: ${message}. Try another JPEG/PNG/WebP photo.`);
    }
  };

  if (c.missionMode === 'live-coach') {
    bodyEl.innerHTML = `
      <section class="coach-host" aria-label="Live horizon coach">
        <div class="section-card__kicker" style="margin-bottom:8px;">
          <span>Live Horizon Coach</span>
          <span>TARGET ≤ ±${c.thresholds.maxTiltDeg ?? 3.5}°</span>
        </div>
        <div id="live-coach-mount"></div>
      </section>
    `;
    const mountEl = bodyEl.querySelector<HTMLElement>('#live-coach-mount')!;
    cleanupCoach = mountLiveCoach(mountEl, {
      soundEnabled: state.soundEnabled,
      onCapture: (blob: Blob, tiltDeg: number) => {
        void runAnalysis(blob, { tiltDeg });
      },
    });
  } else if (c.missionMode === 'before-after') {
    let beforeFile: File | null = null;
    let afterFile: File | null = null;

    bodyEl.innerHTML = `
      <div class="dual-slots">
        <div class="upload-slot" id="slot-before">
          <div class="upload-slot__label">1. Greasy BEFORE Photo (Recommended)</div>
          <div id="before-preview-wrap" class="upload-slot__empty">
            <span>Shoot BEFORE wiping the Pixel visor.</span>
          </div>
          <label class="btn btn--paper btn--block file-btn" for="mission-before-input">
            <span>Select / Snap BEFORE</span>
            <input id="mission-before-input" type="file" accept="image/*" />
          </label>
        </div>

        <div class="upload-slot" id="slot-after">
          <div class="upload-slot__label">2. Clean AFTER Photo (Graded)</div>
          <div id="after-preview-wrap" class="upload-slot__empty">
            <span>Wipe all 3 lenses with Exhibit A, then shoot.</span>
          </div>
          <label class="btn btn--paper btn--block file-btn" for="mission-after-input">
            <span>Select / Snap AFTER</span>
            <input id="mission-after-input" type="file" accept="image/*" />
          </label>
        </div>

        <button type="button" id="btn-run-forensics" class="btn btn--primary btn--block" disabled>
          Run Forensics Lab →
        </button>
      </div>
    `;

    const beforeInput = bodyEl.querySelector<HTMLInputElement>('#mission-before-input')!;
    const afterInput = bodyEl.querySelector<HTMLInputElement>('#mission-after-input')!;
    const beforeWrap = bodyEl.querySelector<HTMLElement>('#before-preview-wrap')!;
    const afterWrap = bodyEl.querySelector<HTMLElement>('#after-preview-wrap')!;
    const beforeSlot = bodyEl.querySelector<HTMLElement>('#slot-before')!;
    const afterSlot = bodyEl.querySelector<HTMLElement>('#slot-after')!;
    const submitBtn = bodyEl.querySelector<HTMLButtonElement>('#btn-run-forensics')!;

    const syncSubmit = (): void => {
      submitBtn.disabled = !afterFile;
    };

    beforeInput.addEventListener('change', () => {
      const f = beforeInput.files?.[0] ?? null;
      if (!f) return;
      beforeFile = f;
      beforeSlot.classList.add('has-file');
      beforeWrap.className = '';
      beforeWrap.innerHTML = `<img class="upload-slot__preview" src="${trackUrl(f)}" alt="Greasy lens before preview" />`;
      clearError();
      syncSubmit();
    });

    afterInput.addEventListener('change', () => {
      const f = afterInput.files?.[0] ?? null;
      if (!f) return;
      afterFile = f;
      afterSlot.classList.add('has-file');
      afterWrap.className = '';
      afterWrap.innerHTML = `<img class="upload-slot__preview" src="${trackUrl(f)}" alt="Clean lens after preview" />`;
      clearError();
      syncSubmit();
    });

    submitBtn.addEventListener('click', () => {
      if (!afterFile) return;
      playShutterClick(loadState().soundEnabled);
      haptic(25);
      void runAnalysis(afterFile, { beforeBlob: beforeFile });
    });
  } else {
    let selectedFile: File | null = null;

    bodyEl.innerHTML = `
      <div class="dual-slots">
        <div class="upload-slot" id="slot-single">
          <div class="upload-slot__label">Evidence Photo (${escapeHtml(c.caseCode)})</div>
          <div id="single-preview-wrap" class="upload-slot__empty">
            <span>Tap below to shoot with Pixel Camera or pick from Gallery.</span>
            <span class="text-muted">Runs 100% locally on-device.</span>
          </div>
          <label class="btn btn--paper btn--block file-btn" for="mission-file-input">
            <span id="mission-file-btn-label">Choose / Capture Photo</span>
            <input id="mission-file-input" type="file" accept="image/*" />
          </label>
        </div>

        <button type="button" id="btn-run-forensics" class="btn btn--primary btn--block" disabled>
          Run Forensics Lab →
        </button>
      </div>
    `;

    const fileInput = bodyEl.querySelector<HTMLInputElement>('#mission-file-input')!;
    const previewWrap = bodyEl.querySelector<HTMLElement>('#single-preview-wrap')!;
    const slot = bodyEl.querySelector<HTMLElement>('#slot-single')!;
    const btnLabel = bodyEl.querySelector<HTMLElement>('#mission-file-btn-label')!;
    const submitBtn = bodyEl.querySelector<HTMLButtonElement>('#btn-run-forensics')!;

    fileInput.addEventListener('change', () => {
      const f = fileInput.files?.[0] ?? null;
      if (!f) return;
      selectedFile = f;
      slot.classList.add('has-file');
      previewWrap.className = '';
      previewWrap.innerHTML = `<img class="upload-slot__preview" src="${trackUrl(f)}" alt="Submitted evidence preview" />`;
      btnLabel.textContent = 'Swap Evidence Photo';
      submitBtn.disabled = false;
      clearError();
    });

    submitBtn.addEventListener('click', () => {
      if (!selectedFile) return;
      playShutterClick(loadState().soundEnabled);
      haptic(25);
      void runAnalysis(selectedFile);
    });
  }

  return () => {
    disposed = true;
    cleanupCoach?.();
    for (const url of objectUrls) {
      URL.revokeObjectURL(url);
    }
  };
}
