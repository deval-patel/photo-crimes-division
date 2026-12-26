import type { AnalysisMetrics, FaceResult } from '../types';

/**
 * Pure ImageData computer-vision metrics for the Forensics Lab.
 * Contains zero DOM references so Vitest can run these functions in Node.
 */

const THIRD_POINTS: ReadonlyArray<readonly [number, number]> = [
  [1 / 3, 1 / 3],
  [2 / 3, 1 / 3],
  [1 / 3, 2 / 3],
  [2 / 3, 2 / 3],
];

function luminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function toGrayscale(img: ImageData): Float32Array {
  const { data, width, height } = img;
  const count = width * height;
  const gray = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    gray[i] = luminance(data[o], data[o + 1], data[o + 2]);
  }
  return gray;
}

function localMaxGradient(gray: Float32Array, width: number, height: number, x: number, y: number): number {
  const c = gray[y * width + x];
  const dxL = x > 0 ? Math.abs(c - gray[y * width + x - 1]) : 0;
  const dxR = x + 1 < width ? Math.abs(gray[y * width + x + 1] - c) : 0;
  const dyU = y > 0 ? Math.abs(c - gray[(y - 1) * width + x]) : 0;
  const dyD = y + 1 < height ? Math.abs(gray[(y + 1) * width + x] - c) : 0;
  const dx = dxL > dxR ? dxL : dxR;
  const dy = dyU > dyD ? dyU : dyD;
  return Math.hypot(dx, dy);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) * 0.5;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Variance of the 3x3 Laplacian [0,1,0,1,-4,1,0,1,0] over interior grayscale pixels.
 */
export function sharpness(img: ImageData): number {
  const { width, height } = img;
  if (width < 3 || height < 3) return 0;
  const gray = toGrayscale(img);
  const count = (width - 2) * (height - 2);
  let sum = 0;
  let sumSq = 0;

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      const lap =
        gray[idx - width] +
        gray[idx - 1] -
        4 * gray[idx] +
        gray[idx + 1] +
        gray[idx + width];
      sum += lap;
      sumSq += lap * lap;
    }
  }

  const mean = sum / count;
  return Math.max(0, sumSq / count - mean * mean);
}

/**
 * Rec.601 luminance mean (0..255) and highlight/shadow clipping fractions.
 */
export function exposure(img: ImageData): { mean: number; clipHi: number; clipLo: number } {
  const { data, width, height } = img;
  const total = width * height;
  if (total <= 0) return { mean: 0, clipHi: 0, clipLo: 0 };

  let sum = 0;
  let clipHi = 0;
  let clipLo = 0;

  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const l = luminance(data[o], data[o + 1], data[o + 2]);
    sum += l;
    if (l >= 248) clipHi++;
    if (l <= 10) clipLo++;
  }

  return {
    mean: sum / total,
    clipHi: clipHi / total,
    clipLo: clipLo / total,
  };
}

/**
 * Estimates the fraction of the frame occupied by smooth sky/ceiling from the top edge.
 * Samples 64 vertical columns, validates a bright/smooth top 6% patch, and walks
 * downward while tracking a smooth running RGB reference until hitting a sustained
 * edge, abrupt color jump, or dark obstacle.
 */
export function skyRatio(img: ImageData): number {
  const { data, width, height } = img;
  if (width < 4 || height < 4) return 0;

  const gray = toGrayscale(img);
  const numCols = Math.min(64, width);
  const patchRows = Math.max(2, Math.round(height * 0.06));
  const stopDepths: number[] = [];

  for (let c = 0; c < numCols; c++) {
    const x = Math.min(width - 1, Math.floor(((c + 0.5) / numCols) * width));

    let patchL = 0;
    let patchGrad = 0;
    let patchR = 0;
    let patchG = 0;
    let patchB = 0;

    for (let y = 0; y < patchRows; y++) {
      const idx = y * width + x;
      const o = idx * 4;
      patchR += data[o];
      patchG += data[o + 1];
      patchB += data[o + 2];
      patchL += gray[idx];
      patchGrad += localMaxGradient(gray, width, height, x, y);
    }

    const meanL = patchL / patchRows;
    const meanGrad = patchGrad / patchRows;

    if (meanL < 95 || meanGrad >= 20) {
      stopDepths.push(0);
      continue;
    }

    let refR = patchR / patchRows;
    let refG = patchG / patchRows;
    let refB = patchB / patchRows;
    let consecutiveEdge = 0;
    let stopY = height;

    for (let y = 0; y < height; y++) {
      const idx = y * width + x;
      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const l = gray[idx];
      const grad = localMaxGradient(gray, width, height, x, y);

      if (l < 72) {
        stopY = y;
        break;
      }

      const colorDist = Math.hypot(r - refR, g - refG, b - refB);
      if (colorDist > 58) {
        stopY = y;
        break;
      }

      if (grad >= 22) {
        consecutiveEdge++;
        if (consecutiveEdge >= 3) {
          stopY = Math.max(0, y - 2);
          break;
        }
      } else {
        consecutiveEdge = 0;
        refR = refR * 0.9 + r * 0.1;
        refG = refG * 0.9 + g * 0.1;
        refB = refB * 0.9 + b * 0.1;
      }
    }

    stopDepths.push(clamp(stopY / height, 0, 1));
  }

  return clamp(median(stopDepths), 0, 1);
}

/**
 * Scores subject placement (0..100) relative to the four rule-of-thirds intersections
 * while penalizing dead-center framing. Uses area-weighted face centroids when faces
 * are available, otherwise Sobel edge-energy centroid.
 */
export function compositionScore(img: ImageData, faces?: FaceResult[]): number {
  let cx: number;
  let cy: number;

  if (faces && faces.length > 0) {
    let totalWeight = 0;
    let wx = 0;
    let wy = 0;
    for (const face of faces) {
      const area = Math.max(0.0001, face.box.width * face.box.height);
      wx += (face.box.x + face.box.width * 0.5) * area;
      wy += (face.box.y + face.box.height * 0.5) * area;
      totalWeight += area;
    }
    cx = wx / totalWeight;
    cy = wy / totalWeight;
  } else {
    const { width, height } = img;
    if (width < 3 || height < 3) return 0;
    const gray = toGrayscale(img);
    let totalEnergy = 0;
    let wx = 0;
    let wy = 0;

    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const tl = gray[row - width + x - 1];
        const tc = gray[row - width + x];
        const tr = gray[row - width + x + 1];
        const ml = gray[row + x - 1];
        const mr = gray[row + x + 1];
        const bl = gray[row + width + x - 1];
        const bc = gray[row + width + x];
        const br = gray[row + width + x + 1];

        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const mag = Math.hypot(gx, gy);

        if (mag > 20) {
          totalEnergy += mag;
          wx += mag * (x / width);
          wy += mag * (y / height);
        }
      }
    }

    if (totalEnergy <= 0) {
      return 30;
    }
    cx = wx / totalEnergy;
    cy = wy / totalEnergy;
  }

  let dThird = Infinity;
  for (const [px, py] of THIRD_POINTS) {
    const d = Math.hypot(cx - px, cy - py);
    if (d < dThird) dThird = d;
  }
  const dCenter = Math.hypot(cx - 0.5, cy - 0.5);

  const thirdsProximity = Math.max(0, 1 - dThird / 0.35);
  const centerPenalty = dCenter < 0.15 ? ((0.15 - dCenter) / 0.15) * 18 : 0;
  return Math.round(clamp(28 + thirdsProximity * 72 - centerPenalty, 0, 100));
}

/**
 * Checks all four 18%x18% corners for a smooth dark finger/case obstruction
 * contrasting sharply against a brighter center.
 */
export function thumbSuspect(img: ImageData): boolean {
  const { width, height } = img;
  if (width < 6 || height < 6) return false;
  const gray = toGrayscale(img);

  const x0c = Math.floor(width * 0.3);
  const x1c = Math.max(x0c + 1, Math.ceil(width * 0.7));
  const y0c = Math.floor(height * 0.3);
  const y1c = Math.max(y0c + 1, Math.ceil(height * 0.7));

  let centerSum = 0;
  let centerCount = 0;
  for (let y = y0c; y < y1c; y++) {
    const row = y * width;
    for (let x = x0c; x < x1c; x++) {
      centerSum += gray[row + x];
      centerCount++;
    }
  }
  const centerMeanL = centerCount > 0 ? centerSum / centerCount : 0;

  const cw = Math.max(1, Math.round(width * 0.18));
  const ch = Math.max(1, Math.round(height * 0.18));
  const corners: ReadonlyArray<readonly [number, number]> = [
    [0, 0],
    [width - cw, 0],
    [0, height - ch],
    [width - cw, height - ch],
  ];

  for (const [startX, startY] of corners) {
    let sum = 0;
    let sumSq = 0;
    const count = cw * ch;
    for (let y = startY; y < startY + ch; y++) {
      const row = y * width;
      for (let x = startX; x < startX + cw; x++) {
        const l = gray[row + x];
        sum += l;
        sumSq += l * l;
      }
    }
    const meanL = sum / count;
    const stdDev = Math.sqrt(Math.max(0, sumSq / count - meanL * meanL));
    if (meanL < 38 && stdDev < 18 && centerMeanL - meanL > 45) {
      return true;
    }
  }

  return false;
}

/**
 * Estimates high-frequency luminance noise (in 0..255 units) over the smoothest
 * 25% of 8x8 blocks ranked by gradient magnitude. Uses a linear-gradient-canceling
 * residual scaled by 1/sqrt(1.25) so smooth skies don't register as noise.
 */
export function noise(img: ImageData): number {
  const { width, height } = img;
  const blockSize = 8;
  if (width < blockSize + 2 || height < blockSize + 2) return 0;

  const gray = toGrayscale(img);
  const blocks: Array<{ avgGrad: number; sigma: number }> = [];

  for (let by = 1; by + blockSize <= height - 1; by += blockSize) {
    for (let bx = 1; bx + blockSize <= width - 1; bx += blockSize) {
      let gradSum = 0;
      let residSqSum = 0;
      let n = 0;

      for (let y = by; y < by + blockSize; y++) {
        const row = y * width;
        for (let x = bx; x < bx + blockSize; x++) {
          const idx = row + x;
          const c = gray[idx];
          const avgN =
            (gray[idx - 1] + gray[idx + 1] + gray[idx - width] + gray[idx + width]) * 0.25;
          const resid = c - avgN;
          const gx = Math.abs(gray[idx + 1] - gray[idx - 1]) * 0.5;
          const gy = Math.abs(gray[idx + width] - gray[idx - width]) * 0.5;
          gradSum += gx + gy;
          residSqSum += resid * resid;
          n++;
        }
      }

      if (n > 0) {
        blocks.push({
          avgGrad: gradSum / n,
          sigma: Math.sqrt(residSqSum / n) / Math.sqrt(1.25),
        });
      }
    }
  }

  if (blocks.length === 0) return 0;
  blocks.sort((a, b) => a.avgGrad - b.avgGrad);
  const take = Math.max(1, Math.ceil(blocks.length * 0.25));
  let sum = 0;
  for (let i = 0; i < take; i++) {
    sum += blocks[i].sigma;
  }
  return sum / take;
}

/**
 * Scores close-up macro detail (0..100) from Sobel edge magnitude and edge density
 * inside the central 60%x60% region relative to the full frame.
 */
export function macroDetail(img: ImageData): number {
  const { width, height } = img;
  if (width < 5 || height < 5) return 0;

  const gray = toGrayscale(img);
  const x0 = Math.floor(width * 0.2);
  const x1 = Math.ceil(width * 0.8);
  const y0 = Math.floor(height * 0.2);
  const y1 = Math.ceil(height * 0.8);

  let wholeEdges = 0;
  let wholeCount = 0;
  let centerEdges = 0;
  let centerMagSum = 0;
  let centerCount = 0;

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    const inY = y >= y0 && y < y1;
    for (let x = 1; x < width - 1; x++) {
      const tl = gray[row - width + x - 1];
      const tc = gray[row - width + x];
      const tr = gray[row - width + x + 1];
      const ml = gray[row + x - 1];
      const mr = gray[row + x + 1];
      const bl = gray[row + width + x - 1];
      const bc = gray[row + width + x];
      const br = gray[row + width + x + 1];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.hypot(gx, gy);
      const isEdge = mag > 28;

      wholeCount++;
      if (isEdge) wholeEdges++;

      if (inY && x >= x0 && x < x1) {
        centerCount++;
        centerMagSum += mag;
        if (isEdge) centerEdges++;
      }
    }
  }

  if (centerCount === 0 || wholeCount === 0) return 0;

  const centerEdgeMag = centerMagSum / centerCount;
  const centerDensity = centerEdges / centerCount;
  const wholeDensity = wholeEdges / wholeCount;

  const magScore = clamp(centerEdgeMag / 65, 0, 1);
  const densityScore = clamp(centerDensity / 0.35, 0, 1);
  const ratio = wholeDensity > 0.005 ? centerDensity / wholeDensity : 0;
  const densityGate = clamp(centerDensity / 0.06, 0, 1);
  const relScore = clamp(ratio / 1.8, 0, 1) * densityGate;

  return Math.round(clamp(100 * (0.45 * magScore + 0.3 * densityScore + 0.25 * relScore), 0, 100));
}

/**
 * Runs the full pure-ImageData forensic analysis bundle.
 */
export function analyzeImage(
  img: ImageData,
  faces: FaceResult[],
  tiltDeg: number | null = null,
  beforeSharpness?: number,
  faceDetectorStatus: 'ok' | 'unavailable' = 'ok',
): AnalysisMetrics {
  return {
    width: img.width,
    height: img.height,
    sharpness: sharpness(img),
    exposure: exposure(img),
    skyRatio: skyRatio(img),
    composition: compositionScore(img, faces),
    thumbSuspect: thumbSuspect(img),
    noise: noise(img),
    macroDetail: macroDetail(img),
    tiltDeg: tiltDeg ?? null,
    faces,
    faceDetectorStatus,
    ...(beforeSharpness !== undefined ? { beforeSharpness } : {}),
  };
}
