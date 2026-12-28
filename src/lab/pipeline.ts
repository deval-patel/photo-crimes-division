import { analyzeImage } from './analyze';
import { detectFaces } from './faces';
import { detectSubjects } from './subjects';
import { canvasToImageData, loadCenterCropImageData, loadImageToCanvas, readFocal35 } from './imageUtils';
import type { AnalysisMetrics } from '../types';

export interface ForensicsResult {
  metrics: AnalysisMetrics;
  analysisCanvas: HTMLCanvasElement;
  faceCanvas: HTMLCanvasElement;
}

/**
 * The single on-device forensics pipeline used by missions, the Quick Lab and the
 * test harness: 512px frame for global metrics, 1024px frame for face mesh, a
 * near-native centre crop for grain, and EXIF focal length for lens warp.
 */
export async function runForensics(
  blob: Blob,
  opts: { tiltDeg?: number | null; beforeBlob?: Blob | null; onStage?: (msg: string) => void } = {},
): Promise<ForensicsResult> {
  let beforeSharpness: number | undefined;
  if (opts.beforeBlob) {
    opts.onStage?.('Measuring greasy BEFORE lens haze…');
    const beforeCanvas = await loadImageToCanvas(opts.beforeBlob, 512);
    beforeSharpness = analyzeImage(canvasToImageData(beforeCanvas), []).sharpness;
  }

  opts.onStage?.('Scaling exhibit & running on-device face scan…');
  const [analysisCanvas, faceCanvas, detailImg, focal35] = await Promise.all([
    loadImageToCanvas(blob, 512),
    loadImageToCanvas(blob, 1024),
    loadCenterCropImageData(blob).catch(() => null),
    readFocal35(blob),
  ]);

  const faceOutcome = await detectFaces(faceCanvas);
  opts.onStage?.('Locating the subject…');
  const subjects = await detectSubjects(faceCanvas);
  opts.onStage?.('Checking sky ratio, horizon, light, grain & sharpness…');
  const metrics = analyzeImage(
    canvasToImageData(analysisCanvas),
    faceOutcome.faces,
    opts.tiltDeg ?? null,
    beforeSharpness,
    faceOutcome.status,
    { detailImg, focal35, subjects },
  );
  return { metrics, analysisCanvas, faceCanvas };
}
