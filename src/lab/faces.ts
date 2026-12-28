import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import type { FaceResult } from '../types';
import { isEyesClosed } from './blink';

const LEFT_EYE_IDX = [33, 160, 158, 133, 153, 144] as const;
const RIGHT_EYE_IDX = [362, 385, 387, 263, 373, 380] as const;
const MAX_DETECT_DIM = 1024;

let landmarkerPromise: Promise<FaceLandmarker | null> | null = null;

function getBaseUrl(): string {
  const raw = import.meta.env.BASE_URL || '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

async function createLandmarker(): Promise<FaceLandmarker | null> {
  try {
    const base = getBaseUrl();
    const wasmPath = `${base}models/wasm`;
    const modelPath = `${base}models/face_landmarker.task`;
    const vision = await FilesetResolver.forVisionTasks(wasmPath);

    try {
      return await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: modelPath,
          delegate: 'GPU',
        },
        runningMode: 'IMAGE',
        numFaces: 8,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
    } catch {
      return await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: modelPath,
          delegate: 'CPU',
        },
        runningMode: 'IMAGE',
        numFaces: 8,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      });
    }
  } catch {
    return null;
  }
}

function getLandmarker(): Promise<FaceLandmarker | null> {
  if (!landmarkerPromise) {
    landmarkerPromise = createLandmarker();
  }
  return landmarkerPromise;
}

function scaleCanvasIfNeeded(canvas: HTMLCanvasElement, maxDim: number): HTMLCanvasElement {
  const longest = Math.max(canvas.width, canvas.height);
  if (longest <= maxDim) return canvas;
  const scale = maxDim / longest;
  const target = document.createElement('canvas');
  target.width = Math.max(1, Math.round(canvas.width * scale));
  target.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = target.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, target.width, target.height);
  return target;
}

function computeEar(
  landmarks: ReadonlyArray<{ x: number; y: number }>,
  indices: readonly [number, number, number, number, number, number],
  width: number,
  height: number,
): number {
  const p = indices.map((i) => landmarks[i]);
  if (p.some((pt) => !pt)) return 1;
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
  const horiz = dist(p[0], p[3]);
  if (horiz <= 1e-6) return 1;
  return (dist(p[1], p[5]) + dist(p[2], p[4])) / (2 * horiz);
}

function sampleFaceLuminance(
  imageData: ImageData | null,
  box: { x: number; y: number; width: number; height: number },
): number {
  if (!imageData) return 128;
  const { data, width, height } = imageData;
  const x0 = Math.max(0, Math.floor(box.x * width));
  const y0 = Math.max(0, Math.floor(box.y * height));
  const x1 = Math.min(width, Math.ceil((box.x + box.width) * width));
  const y1 = Math.min(height, Math.ceil((box.y + box.height) * height));
  if (x1 <= x0 || y1 <= y0) return 128;

  const stepX = Math.max(1, Math.floor((x1 - x0) / 32));
  const stepY = Math.max(1, Math.floor((y1 - y0) / 32));
  let sum = 0;
  let count = 0;

  for (let y = y0; y < y1; y += stepY) {
    const row = y * width;
    for (let x = x0; x < x1; x += stepX) {
      const o = (row + x) * 4;
      sum += 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
      count++;
    }
  }

  return count > 0 ? sum / count : 128;
}

/** Nose-width and lower-face ratios from mesh landmarks (pixel space). */
function faceGeometry(
  lm: ReadonlyArray<{ x: number; y: number }>,
  width: number,
  height: number,
): { noseRatio?: number; lowerFaceRatio?: number } {
  const pt = (i: number) => lm[i];
  const need = [1, 10, 152, 33, 133, 362, 263, 234, 454, 129, 358];
  if (need.some((i) => !pt(i))) return {};
  const px = (i: number) => ({ x: pt(i).x * width, y: pt(i).y * height });
  const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const faceW = d(px(234), px(454));
  const noseW = d(px(129), px(358));
  const eyeMid = {
    x: (px(33).x + px(133).x + px(362).x + px(263).x) / 4,
    y: (px(33).y + px(133).y + px(362).y + px(263).y) / 4,
  };
  const nose = px(1);
  const chin = px(152);
  const upper = d(eyeMid, nose);
  const lower = d(nose, chin);
  return {
    ...(faceW > 1 ? { noseRatio: noseW / faceW } : {}),
    ...(upper > 1 ? { lowerFaceRatio: lower / upper } : {}),
  };
}

/** Pitch/yaw (degrees) from MediaPipe's column-major 4x4 facial transformation matrix. */
function poseFromMatrix(data?: ArrayLike<number>): { pitch?: number; yaw?: number } {
  if (!data || data.length < 16) return {};
  const m = (r: number, c: number) => data[c * 4 + r];
  const pitch = (Math.atan2(m(2, 1), m(2, 2)) * 180) / Math.PI;
  const yaw = (Math.asin(Math.max(-1, Math.min(1, -m(2, 0)))) * 180) / Math.PI;
  return Number.isFinite(pitch) && Number.isFinite(yaw) ? { pitch, yaw } : {};
}

/**
 * Runs on-device MediaPipe FaceLandmarker detection on a canvas, returning normalized
 * face boxes, blink blendshapes, EAR-assisted eyesClosed flag, headroom check, and
 * average face luminance. Falls back gracefully to status: 'unavailable' on any error.
 */
export async function detectFaces(
  canvas: HTMLCanvasElement,
): Promise<{ faces: FaceResult[]; status: 'ok' | 'unavailable' }> {
  try {
    const landmarker = await getLandmarker();
    if (!landmarker) {
      return { faces: [], status: 'unavailable' };
    }

    const workCanvas = scaleCanvasIfNeeded(canvas, MAX_DETECT_DIM);
    const result = landmarker.detect(workCanvas);
    const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
    const imgData = ctx
      ? ctx.getImageData(0, 0, workCanvas.width, workCanvas.height)
      : null;

    const faces: FaceResult[] = [];
    const landmarkSets = result.faceLandmarks ?? [];

    for (let i = 0; i < landmarkSets.length; i++) {
      const landmarks = landmarkSets[i];
      if (!landmarks || landmarks.length === 0) continue;

      let minX = 1;
      let minY = 1;
      let maxX = 0;
      let maxY = 0;
      for (const pt of landmarks) {
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
      }

      minX = Math.max(0, Math.min(1, minX));
      minY = Math.max(0, Math.min(1, minY));
      maxX = Math.max(minX, Math.min(1, maxX));
      maxY = Math.max(minY, Math.min(1, maxY));

      const box = {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
      };

      const categories = result.faceBlendshapes?.[i]?.categories ?? [];
      let leftBlink = 0;
      let rightBlink = 0;
      let smileL = 0;
      let smileR = 0;
      for (const cat of categories) {
        if (cat.categoryName === 'eyeBlinkLeft') leftBlink = cat.score;
        else if (cat.categoryName === 'eyeBlinkRight') rightBlink = cat.score;
        else if (cat.categoryName === 'mouthSmileLeft') smileL = cat.score;
        else if (cat.categoryName === 'mouthSmileRight') smileR = cat.score;
      }
      const smile = (smileL + smileR) * 0.5;

      const leftEar = computeEar(landmarks, LEFT_EYE_IDX, workCanvas.width, workCanvas.height);
      const rightEar = computeEar(landmarks, RIGHT_EYE_IDX, workCanvas.width, workCanvas.height);
      const ear = (leftEar + rightEar) * 0.5;

      const eyesClosed = isEyesClosed(leftBlink, rightBlink, ear, smile);

      const geo = faceGeometry(landmarks, workCanvas.width, workCanvas.height);
      const pose = poseFromMatrix(result.facialTransformationMatrixes?.[i]?.data);

      const headCropped = box.y < 0.03;
      const faceLuminance = sampleFaceLuminance(imgData, box);

      faces.push({
        box,
        leftBlink,
        rightBlink,
        eyesClosed,
        headCropped,
        faceLuminance,
        smile,
        ear,
        ...geo,
        ...pose,
      });
    }

    return { faces, status: 'ok' };
  } catch {
    return { faces: [], status: 'unavailable' };
  }
}
