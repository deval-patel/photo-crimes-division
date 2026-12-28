import type { AnalysisMetrics, FaceLightStats, FaceResult, SubjectResult } from '../types';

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
 * The detector's main subject: the largest confident detection covering at least
 * 0.5% of the frame. Exported so verdict logic can reuse the same choice.
 */
export function mainSubject(subjects?: SubjectResult[]): SubjectResult | null {
  if (!subjects) return null;
  // Ignore frame-filling boxes (e.g. a macro "dining table"): they say nothing about placement.
  const ok = subjects.filter((s) => {
    const area = s.box.width * s.box.height;
    return s.score >= 0.4 && area >= 0.005 && area <= 0.85;
  });
  if (!ok.length) return null;
  return ok.reduce((a, b) => (b.box.width * b.box.height > a.box.width * a.box.height ? b : a));
}

/**
 * Scores subject placement (0..100) relative to the four rule-of-thirds intersections
 * while penalizing dead-center framing. Locates the subject from (1) area-weighted
 * face centroids, (2) the object detector's main subject, or (3) a saliency map.
 */
export function compositionScore(img: ImageData, faces?: FaceResult[], subjects?: SubjectResult[]): number {
  let cx: number;
  let cy: number;

  const main = mainSubject(subjects);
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
  } else if (main) {
    cx = main.box.x + main.box.width * 0.5;
    // For people, the eye-line/torso (upper ~40%) is what viewers lock onto.
    cy = main.box.y + main.box.height * (main.label === 'person' ? 0.4 : 0.5);
  } else {
    const { width, height } = img;
    if (width < 3 || height < 3) return 0;
    const subject = salientSubjectCentroid(img);
    if (!subject) return 30;
    cx = subject.x;
    cy = subject.y;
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
 * Finds the main subject without faces using a centre-surround saliency map:
 * the frame is split into a coarse grid, the border ring of cells is treated as
 * "background", and cells whose colour differs most from that background (boosted
 * by local edge detail) are taken as the subject. Returns the weighted centroid of
 * the most salient cells in normalized 0..1 coordinates, or null for flat frames.
 */
export function salientSubjectCentroid(img: ImageData): { x: number; y: number } | null {
  const { data, width, height } = img;
  const cols = 16;
  const rows = 12;
  const cellW = width / cols;
  const cellH = height / rows;
  const n = cols * rows;
  const mr = new Float32Array(n);
  const mg = new Float32Array(n);
  const mb = new Float32Array(n);
  const edge = new Float32Array(n);
  const gray = toGrayscale(img);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = Math.floor(c * cellW);
      const x1 = Math.max(x0 + 1, Math.floor((c + 1) * cellW));
      const y0 = Math.floor(r * cellH);
      const y1 = Math.max(y0 + 1, Math.floor((r + 1) * cellH));
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let se = 0;
      let cnt = 0;
      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const idx = y * width + x;
          const o = idx * 4;
          sr += data[o];
          sg += data[o + 1];
          sb += data[o + 2];
          se += localMaxGradient(gray, width, height, x, y);
          cnt++;
        }
      }
      const i = r * cols + c;
      mr[i] = sr / cnt;
      mg[i] = sg / cnt;
      mb[i] = sb / cnt;
      edge[i] = se / cnt;
    }
  }

  // Background colour = median of the border ring cells (robust to a subject touching an edge)
  const ringR: number[] = [];
  const ringG: number[] = [];
  const ringB: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) {
        const i = r * cols + c;
        ringR.push(mr[i]);
        ringG.push(mg[i]);
        ringB.push(mb[i]);
      }
    }
  }
  const bgR = median(ringR);
  const bgG = median(ringG);
  const bgB = median(ringB);
  const edgeMed = median(Array.from(edge)) || 1;

  const sal: Array<{ i: number; s: number }> = [];
  for (let i = 0; i < n; i++) {
    const colorDist = Math.hypot(mr[i] - bgR, mg[i] - bgG, mb[i] - bgB);
    const edgeBoost = 0.6 + 0.4 * clamp(edge[i] / (edgeMed * 2), 0, 1.5);
    sal.push({ i, s: colorDist * edgeBoost });
  }
  sal.sort((a, b) => b.s - a.s);
  const top = sal.slice(0, Math.max(4, Math.round(n * 0.12)));
  if (top[0].s < 12) return null;

  let wx = 0;
  let wy = 0;
  let wt = 0;
  for (const { i, s } of top) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    wx += ((c + 0.5) / cols) * s;
    wy += ((r + 0.5) / rows) * s;
    wt += s;
  }
  return wt > 0 ? { x: wx / wt, y: wy / wt } : null;
}

/**
 * Looks for a finger creeping into a corner: a smooth, completely out-of-focus,
 * skin-toned (warm) blob that stands apart from the rest of the frame. Plain dark
 * corners, vignettes, and shadows are deliberately NOT counted.
 */
export interface ThumbCornerStats {
  meanL: number;
  stdDev: number;
  r: number;
  g: number;
  b: number;
  meanGrad: number;
  centerMeanL: number;
  centerGrad: number;
}

/** Per-corner statistics used by {@link thumbSuspect} (exported for calibration). */
export function thumbCornerStats(img: ImageData): ThumbCornerStats[] {
  const { data, width, height } = img;
  if (width < 6 || height < 6) return [];
  const gray = toGrayscale(img);

  const x0c = Math.floor(width * 0.3);
  const x1c = Math.max(x0c + 1, Math.ceil(width * 0.7));
  const y0c = Math.floor(height * 0.3);
  const y1c = Math.max(y0c + 1, Math.ceil(height * 0.7));

  let centerSum = 0;
  let centerGradSum = 0;
  let centerCount = 0;
  for (let y = y0c; y < y1c; y++) {
    const row = y * width;
    for (let x = x0c; x < x1c; x++) {
      centerSum += gray[row + x];
      centerGradSum += localMaxGradient(gray, width, height, x, y);
      centerCount++;
    }
  }
  const centerMeanL = centerCount > 0 ? centerSum / centerCount : 0;
  const centerGrad = centerCount > 0 ? centerGradSum / centerCount : 0;

  const cw = Math.max(2, Math.round(width * 0.2));
  const ch = Math.max(2, Math.round(height * 0.2));
  const corners: ReadonlyArray<readonly [number, number]> = [
    [0, 0],
    [width - cw, 0],
    [0, height - ch],
    [width - cw, height - ch],
  ];

  const out: ThumbCornerStats[] = [];
  for (const [startX, startY] of corners) {
    let sum = 0;
    let sumSq = 0;
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let grad = 0;
    const count = cw * ch;
    for (let y = startY; y < startY + ch; y++) {
      const row = y * width;
      for (let x = startX; x < startX + cw; x++) {
        const idx = row + x;
        const l = gray[idx];
        sum += l;
        sumSq += l * l;
        const o = idx * 4;
        sr += data[o];
        sg += data[o + 1];
        sb += data[o + 2];
        grad += localMaxGradient(gray, width, height, x, y);
      }
    }
    const meanL = sum / count;
    out.push({
      meanL,
      stdDev: Math.sqrt(Math.max(0, sumSq / count - meanL * meanL)),
      r: sr / count,
      g: sg / count,
      b: sb / count,
      meanGrad: grad / count,
      centerMeanL,
      centerGrad,
    });
  }
  return out;
}

/** True when a corner looks like a finger: warm skin tone, totally out of focus, and unlike the scene. */
export function isThumbCorner(c: ThumbCornerStats): boolean {
  const skinToned = c.r >= 60 && c.r > c.g && c.g >= c.b * 0.85 && c.r - c.b >= 18;
  const outOfFocus = c.stdDev < 22 && c.meanGrad < 4;
  const standsApart = Math.abs(c.centerMeanL - c.meanL) > 25;
  // A finger is a blur blob against an otherwise in-focus scene; a soft/greasy frame is blurry everywhere.
  const sceneIsSharp = c.centerGrad >= Math.max(6, c.meanGrad * 3);
  return skinToned && outOfFocus && standsApart && sceneIsSharp;
}

/**
 * Finger-in-corner suspicion. When the frame's overall sharpness is known and low,
 * the whole shot is soft (greasy lens / shake) and a smooth corner proves nothing.
 */
export function thumbSuspect(img: ImageData, frameSharpness?: number): boolean {
  if (frameSharpness !== undefined && frameSharpness < 120) return false;
  return thumbCornerStats(img).some(isThumbCorner);
}

/**
 * Lighting stats for the largest detected face: face vs background brightness,
 * shadow contrast inside the face, and eye-socket vs cheek brightness.
 */
export function faceLightStats(img: ImageData, faces: FaceResult[]): FaceLightStats | null {
  if (!faces.length) return null;
  const { data, width, height } = img;
  const face = faces.reduce((a, f) => (f.box.width * f.box.height > a.box.width * a.box.height ? f : a));
  const bx0 = Math.max(0, Math.floor(face.box.x * width));
  const by0 = Math.max(0, Math.floor(face.box.y * height));
  const bx1 = Math.min(width, Math.ceil((face.box.x + face.box.width) * width));
  const by1 = Math.min(height, Math.ceil((face.box.y + face.box.height) * height));
  if (bx1 - bx0 < 4 || by1 - by0 < 4) return null;

  const lum = (x: number, y: number): number => {
    const o = (y * width + x) * 4;
    return luminance(data[o], data[o + 1], data[o + 2]);
  };
  const inAnyFace = (x: number, y: number): boolean =>
    faces.some(
      (f) =>
        x >= f.box.x * width &&
        x <= (f.box.x + f.box.width) * width &&
        y >= f.box.y * height &&
        y <= (f.box.y + f.box.height) * height,
    );

  // Inner face only (skip hair/background at the mesh edges)
  const fw = bx1 - bx0;
  const fh = by1 - by0;
  const ix0 = bx0 + Math.round(fw * 0.2);
  const ix1 = bx1 - Math.round(fw * 0.2);
  const faceVals: number[] = [];
  let eyeSum = 0;
  let eyeN = 0;
  let cheekSum = 0;
  let cheekN = 0;
  for (let y = by0 + Math.round(fh * 0.15); y < by1 - Math.round(fh * 0.1); y++) {
    const rel = (y - by0) / fh;
    for (let x = ix0; x < ix1; x++) {
      const l = lum(x, y);
      faceVals.push(l);
      if (rel >= 0.3 && rel < 0.48) {
        eyeSum += l;
        eyeN++;
      } else if (rel >= 0.55 && rel < 0.75) {
        cheekSum += l;
        cheekN++;
      }
    }
  }
  if (faceVals.length < 16) return null;
  faceVals.sort((a, b) => a - b);
  const p = (q: number) => faceVals[Math.min(faceVals.length - 1, Math.floor(q * faceVals.length))];
  const faceLum = faceVals.reduce((s, v) => s + v, 0) / faceVals.length;

  let bgSum = 0;
  let bgN = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (!inAnyFace(x, y)) {
        bgSum += lum(x, y);
        bgN++;
      }
    }
  }

  return {
    faceLum,
    bgLum: bgN > 0 ? bgSum / bgN : faceLum,
    contrast: (p(0.9) - p(0.1)) / 255,
    eyeShadowRatio: eyeN > 0 && cheekN > 0 ? eyeSum / eyeN / Math.max(1, cheekSum / cheekN) : 1,
  };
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
  extras: { detailImg?: ImageData | null; focal35?: number | null; subjects?: SubjectResult[] } = {},
): AnalysisMetrics {
  const largestFaceWidth = faces.length ? Math.max(...faces.map((f) => f.box.width)) : undefined;
  const faceLight = faceLightStats(img, faces);
  const sharp = sharpness(img);
  return {
    ...(extras.detailImg ? { noiseDetail: noise(extras.detailImg) } : {}),
    ...(faceLight ? { faceLight } : {}),
    ...(largestFaceWidth !== undefined ? { largestFaceWidth } : {}),
    ...(extras.focal35 ? { focal35: extras.focal35 } : {}),
    ...(extras.subjects ? { subjects: extras.subjects } : {}),
    width: img.width,
    height: img.height,
    sharpness: sharp,
    exposure: exposure(img),
    skyRatio: skyRatio(img),
    composition: compositionScore(img, faces, extras.subjects),
    thumbSuspect: thumbSuspect(img, sharp),
    noise: noise(img),
    macroDetail: macroDetail(img),
    tiltDeg: tiltDeg ?? null,
    faces,
    faceDetectorStatus,
    ...(beforeSharpness !== undefined ? { beforeSharpness } : {}),
  };
}
