import { FilesetResolver, ObjectDetector } from '@mediapipe/tasks-vision';
import type { SubjectResult } from '../types';

let detectorPromise: Promise<ObjectDetector | null> | null = null;

function getBaseUrl(): string {
  const raw = import.meta.env.BASE_URL || '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

async function createDetector(): Promise<ObjectDetector | null> {
  try {
    const base = getBaseUrl();
    const vision = await FilesetResolver.forVisionTasks(`${base}models/wasm`);
    const options = (delegate: 'CPU') => ({
      baseOptions: { modelAssetPath: `${base}models/efficientdet_lite0.tflite`, delegate },
      runningMode: 'IMAGE' as const,
      scoreThreshold: 0.3,
      maxResults: 12,
    });
    // CPU on purpose: EfficientDet-Lite0 is tiny, and some GPU delegates return stale boxes.
    return await ObjectDetector.createFromOptions(vision, options('CPU'));
  } catch {
    return null;
  }
}

/**
 * Runs the on-device EfficientDet-Lite0 object detector so the lab knows WHERE the
 * subject is (rule of thirds) and HOW BIG it is (get-closer checks), even when no
 * face is visible. Returns normalized boxes sorted largest first; [] on any failure.
 */
export async function detectSubjects(canvas: HTMLCanvasElement): Promise<SubjectResult[]> {
  try {
    if (!detectorPromise) detectorPromise = createDetector();
    const detector = await detectorPromise;
    if (!detector) return [];
    const result = detector.detect(canvas);
    const w = canvas.width;
    const h = canvas.height;
    const out: SubjectResult[] = [];
    for (const det of result.detections ?? []) {
      const bb = det.boundingBox;
      const cat = det.categories?.[0];
      if (!bb || !cat) continue;
      const x = Math.max(0, bb.originX / w);
      const y = Math.max(0, bb.originY / h);
      out.push({
        label: cat.categoryName || 'object',
        score: cat.score,
        box: {
          x,
          y,
          width: Math.min(1 - x, bb.width / w),
          height: Math.min(1 - y, bb.height / h),
        },
      });
    }
    out.sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height);
    return out;
  } catch {
    return [];
  }
}
