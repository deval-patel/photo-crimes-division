import { describe, expect, it } from 'vitest';
import {
  analyzeImage,
  compositionScore,
  exposure,
  macroDetail,
  noise,
  sharpness,
  skyRatio,
  thumbSuspect,
} from '../src/lab/analyze';
import { pickRoast } from '../src/content/roasts';
import { evaluateCase, evaluateQuickRoast, warpReason } from '../src/lab/verdict';
import { isEyesClosed } from '../src/lab/blink';
import type { AnalysisMetrics, CaseDef, FaceResult, RoastCrimeKey } from '../src/types';

function makeImage(
  width: number,
  height: number,
  fill: (x: number, y: number) => [number, number, number],
): ImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = fill(x, y);
      const o = (y * width + x) * 4;
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    }
  }
  return { data, width, height } as ImageData;
}

function boxBlur(img: ImageData, radius: number): ImageData {
  const { data, width, height } = img;
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      for (let dy = -radius; dy <= radius; dy++) {
        const ny = Math.max(0, Math.min(height - 1, y + dy));
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = Math.max(0, Math.min(width - 1, x + dx));
          const o = (ny * width + nx) * 4;
          r += data[o];
          g += data[o + 1];
          b += data[o + 2];
          count++;
        }
      }
      const o = (y * width + x) * 4;
      out[o] = Math.round(r / count);
      out[o + 1] = Math.round(g / count);
      out[o + 2] = Math.round(b / count);
      out[o + 3] = 255;
    }
  }
  return { data: out, width, height } as ImageData;
}

function makeSkyScene(width: number, height: number, skyFraction: number): ImageData {
  const horizonY = Math.round(height * skyFraction);
  return makeImage(width, height, (x, y) => {
    if (y < horizonY) {
      // Smooth vertical blue sky gradient from deep zenith to pale horizon
      const t = horizonY > 0 ? y / horizonY : 0;
      const r = Math.round(70 + t * 120);
      const g = Math.round(135 + t * 85);
      const b = Math.round(215 + t * 30);
      return [r, g, b];
    }
    // Textured green/brown ground below the horizon
    const checker = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0 ? 1 : -1) * 28;
    const wave = Math.round(Math.sin(x * 0.45) * 18 + Math.cos(y * 0.55) * 14);
    const r = Math.max(0, Math.min(255, 82 + checker + wave));
    const g = Math.max(0, Math.min(255, 118 + checker - wave));
    const b = Math.max(0, Math.min(255, 52 + Math.round(checker * 0.6)));
    return [r, g, b];
  });
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeFace(overrides: Partial<FaceResult> = {}): FaceResult {
  return {
    box: { x: 0.25, y: 0.22, width: 0.16, height: 0.22 },
    leftBlink: 0.08,
    rightBlink: 0.09,
    eyesClosed: false,
    headCropped: false,
    faceLuminance: 145,
    ...overrides,
  };
}

function makeCase(overrides: Partial<CaseDef>): CaseDef {
  return {
    id: 3,
    slug: 'test-case',
    caseCode: 'PCD-03',
    title: 'Test Case',
    charge: 'Test Charge',
    crimeSummary: 'Summary',
    realLesson: 'Lesson',
    pixelSteps: [],
    evidenceBadImg: 'evidence/case-03-bad.webp',
    evidenceGoodImg: 'evidence/case-03-good.webp',
    evidenceBadCaption: '',
    evidenceGoodCaption: '',
    interactive: 'none',
    missionMode: 'single',
    missionBrief: '',
    checks: ['skyRatio', 'composition', 'sharpness'],
    thresholds: { minScore: 68, maxSkyRatio: 0.42 },
    ...overrides,
  };
}

function makeMetrics(overrides: Partial<AnalysisMetrics> = {}): AnalysisMetrics {
  return {
    width: 240,
    height: 180,
    sharpness: 180,
    exposure: { mean: 128, clipHi: 0, clipLo: 0 },
    skyRatio: 0.24,
    composition: 84,
    thumbSuspect: false,
    noise: 2.5,
    macroDetail: 62,
    tiltDeg: 0.5,
    faces: [],
    faceDetectorStatus: 'ok',
    ...overrides,
  };
}

describe('analyzeImage pure ImageData metrics', () => {
  it('sharpness ranks sharp checkerboard far above blurred checkerboard', () => {
    const sharp = makeImage(128, 128, (x, y) => {
      const v = (Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 0 ? 235 : 20;
      return [v, v, v];
    });
    const blurred = boxBlur(boxBlur(sharp, 4), 4);
    const sharpVal = sharpness(sharp);
    const blurredVal = sharpness(blurred);

    expect(sharpVal).toBeGreaterThan(200);
    expect(blurredVal).toBeLessThan(sharpVal * 0.25);
  });

  it('exposure measures black, white, and mid-gray accurately', () => {
    const black = makeImage(32, 32, () => [0, 0, 0]);
    const white = makeImage(32, 32, () => [255, 255, 255]);
    const mid = makeImage(32, 32, () => [128, 128, 128]);

    expect(exposure(black)).toEqual({ mean: 0, clipHi: 0, clipLo: 1 });
    expect(exposure(white)).toEqual({ mean: 255, clipHi: 1, clipLo: 0 });
    const midExp = exposure(mid);
    expect(midExp.mean).toBeCloseTo(128, 0);
    expect(midExp.clipHi).toBe(0);
    expect(midExp.clipLo).toBe(0);
  });

  it('skyRatio separates 75% sky, 25% sky, and dark textured scenes', () => {
    const sky75 = makeSkyScene(192, 160, 0.75);
    const sky25 = makeSkyScene(192, 160, 0.25);
    const darkTextured = makeImage(192, 160, (x, y) => {
      const v = ((Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0 ? 24 : 58);
      return [v, v + 4, v];
    });

    expect(skyRatio(sky75)).toBeGreaterThanOrEqual(0.6);
    expect(skyRatio(sky25)).toBeLessThanOrEqual(0.35);
    expect(skyRatio(darkTextured)).toBeLessThan(0.15);
  });

  it('compositionScore rewards rule-of-thirds placement over dead-center framing', () => {
    const makeSubjectFrame = (cx: number, cy: number) =>
      makeImage(180, 180, (x, y) => {
        const dx = x - cx * 180;
        const dy = y - cy * 180;
        if (dx * dx + dy * dy <= 16 * 16) {
          return (x + y) % 4 < 2 ? [250, 220, 60] : [20, 30, 40];
        }
        return [120, 128, 136];
      });

    const thirdsImg = makeSubjectFrame(1 / 3, 1 / 3);
    const centerImg = makeSubjectFrame(0.5, 0.5);

    expect(compositionScore(thirdsImg)).toBeGreaterThanOrEqual(75);
    expect(compositionScore(centerImg)).toBeLessThanOrEqual(55);

    const thirdsFace = [makeFace({ box: { x: 2 / 3 - 0.08, y: 1 / 3 - 0.1, width: 0.16, height: 0.2 } })];
    const centerFace = [makeFace({ box: { x: 0.5 - 0.08, y: 0.5 - 0.1, width: 0.16, height: 0.2 } })];
    expect(compositionScore(centerImg, thirdsFace)).toBeGreaterThanOrEqual(75);
    expect(compositionScore(thirdsImg, centerFace)).toBeLessThanOrEqual(55);
  });

  it('thumbSuspect catches a skin-toned out-of-focus corner blob but ignores dark vignettes and soft frames', () => {
    // Detailed scene: fine checker texture everywhere
    const scene = (x: number, y: number): [number, number, number] =>
      (x + y) % 4 < 2 ? [190, 185, 178] : [70, 75, 80];
    const clean = makeImage(120, 120, scene);
    const thumbed = makeImage(120, 120, (x, y) => (x < 28 && y < 28 ? [205, 150, 120] : scene(x, y)));
    const vignette = makeImage(120, 120, (x, y) => (x < 28 && y < 28 ? [14, 12, 12] : scene(x, y)));
    const softFrame = makeImage(120, 120, (x, y) => (x < 28 && y < 28 ? [205, 150, 120] : [140, 135, 130]));

    expect(thumbSuspect(thumbed)).toBe(true);
    expect(thumbSuspect(clean)).toBe(false);
    expect(thumbSuspect(vignette)).toBe(false);
    expect(thumbSuspect(softFrame)).toBe(false);
    // A globally soft photo (low frame sharpness) never convicts a corner
    expect(thumbSuspect(thumbed, 60)).toBe(false);
  });

  it('noise distinguishes clean frames from grainy frames', () => {
    const clean = makeImage(128, 128, (_x, y) => {
      const l = Math.round(100 + (y / 128) * 80);
      return [l, l, l];
    });
    const rand = mulberry32(42);
    const noisy = makeImage(128, 128, () => {
      const l = Math.max(0, Math.min(255, Math.round(128 + (rand() - 0.5) * 90)));
      return [l, l, l];
    });

    expect(noise(clean)).toBeLessThan(2);
    expect(noise(noisy)).toBeGreaterThan(18);
  });

  it('macroDetail rewards sharp central close-ups over flat distant frames', () => {
    const flat = makeImage(160, 160, () => [130, 130, 130]);
    const closeUp = makeImage(160, 160, (x, y) => {
      if (x >= 35 && x <= 125 && y >= 35 && y <= 125) {
        const v = (Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0 ? 245 : 20;
        return [v, v, v];
      }
      return [110, 120, 110];
    });

    expect(macroDetail(flat)).toBeLessThan(20);
    expect(macroDetail(closeUp)).toBeGreaterThanOrEqual(60);
  });

  it('analyzeImage bundles all metrics with optional tilt and beforeSharpness', () => {
    const img = makeSkyScene(160, 120, 0.25);
    const result = analyzeImage(img, [], 1.2, 60);
    expect(result.width).toBe(160);
    expect(result.height).toBe(120);
    expect(result.tiltDeg).toBe(1.2);
    expect(result.beforeSharpness).toBe(60);
    expect(result.faceDetectorStatus).toBe('ok');
    expect(result.skyRatio).toBeLessThanOrEqual(0.35);
  });
});

describe('evaluateCase verdict rules', () => {
  const case3 = makeCase({
    id: 3,
    caseCode: 'PCD-03',
    isSignatureCrime: true,
    checks: ['skyRatio', 'composition', 'sharpness'],
    thresholds: { minScore: 68, maxSkyRatio: 0.42 },
  });

  const case8 = makeCase({
    id: 8,
    caseCode: 'PCD-08',
    isSignatureCrime: true,
    checks: ['faces', 'sharpness', 'exposure'],
    thresholds: { minScore: 70, requireFaces: true, forbidClosedEyes: true },
  });

  it('Case 3 fails sky-hogging frame and acquits 25%-sky well-composed frame', () => {
    const guilty = evaluateCase(case3, makeMetrics({ skyRatio: 0.76, composition: 78, sharpness: 220 }));
    expect(guilty.passed).toBe(false);
    expect(guilty.verdictStamp).toBe('GUILTY');
    expect(guilty.primaryCrime).toBe('SKY_HOG');
    expect(guilty.roast.length).toBeGreaterThan(10);
    expect(guilty.realFix).toContain('3×3');

    const acquitted = evaluateCase(case3, makeMetrics({ skyRatio: 0.25, composition: 82, sharpness: 220 }));
    expect(acquitted.passed).toBe(true);
    expect(acquitted.verdictStamp).toBe('ACQUITTED');
    expect(acquitted.score).toBeGreaterThanOrEqual(68);
  });

  it('Case 8 fails when 2/3 people blink, fails when 0 faces, fails when detector unavailable, and passes when all 3 are open', () => {
    const blinking = evaluateCase(
      case8,
      makeMetrics({
        faces: [
          makeFace({ eyesClosed: true, leftBlink: 0.72, rightBlink: 0.68 }),
          makeFace({ eyesClosed: true, leftBlink: 0.66, rightBlink: 0.7 }),
          makeFace({ eyesClosed: false, leftBlink: 0.05, rightBlink: 0.06 }),
        ],
      }),
    );
    expect(blinking.passed).toBe(false);
    expect(blinking.primaryCrime).toBe('CLOSED_EYES');
    expect(blinking.realFix).not.toContain('Auto Best Take');
    expect(blinking.realFix).toContain('Best Take');

    const noFace = evaluateCase(case8, makeMetrics({ faces: [] }));
    expect(noFace.passed).toBe(false);
    expect(noFace.primaryCrime).toBe('NO_FACE');

    const unavailable = evaluateCase(
      case8,
      makeMetrics({ faces: [], faceDetectorStatus: 'unavailable' }),
    );
    expect(unavailable.passed).toBe(false);
    expect(unavailable.verdictStamp).toBe('GUILTY');

    const allOpen = evaluateCase(
      case8,
      makeMetrics({
        faces: [makeFace(), makeFace({ box: { x: 0.45, y: 0.22, width: 0.16, height: 0.22 } }), makeFace({ box: { x: 0.65, y: 0.24, width: 0.15, height: 0.21 } })],
      }),
    );
    expect(allOpen.passed).toBe(true);
    expect(allOpen.verdictStamp).toBe('ACQUITTED');
    expect(allOpen.score).toBeGreaterThanOrEqual(70);
  });

  it('Case 10 fails headCropped or skyRatio > 0.48', () => {
    const case10 = makeCase({
      id: 10,
      caseCode: 'PCD-10',
      checks: ['faces', 'headroom', 'skyRatio', 'composition'],
      thresholds: { minScore: 68, requireFaces: true, requireHeadroom: true, maxSkyRatio: 0.48 },
    });

    const cropped = evaluateCase(
      case10,
      makeMetrics({ skyRatio: 0.25, faces: [makeFace({ headCropped: true, box: { x: 0.3, y: 0.01, width: 0.2, height: 0.3 } })] }),
    );
    expect(cropped.passed).toBe(false);
    expect(cropped.primaryCrime).toBe('HEAD_CROPPED');

    const tooMuchSky = evaluateCase(
      case10,
      makeMetrics({ skyRatio: 0.54, faces: [makeFace({ headCropped: false })] }),
    );
    expect(tooMuchSky.passed).toBe(false);
    expect(tooMuchSky.primaryCrime).toBe('SKY_HOG');
  });

  it('Case 1 rewards before-after sharpness improvement and Case 2 checks horizon tilt', () => {
    const case1 = makeCase({
      id: 1,
      caseCode: 'PCD-01',
      missionMode: 'before-after',
      checks: ['beforeAfterSharpness', 'sharpness', 'exposure'],
      thresholds: { minScore: 60, minSharpness: 45 },
    });
    const wiped = evaluateCase(case1, makeMetrics({ beforeSharpness: 25, sharpness: 95 }));
    expect(wiped.passed).toBe(true);

    const stillBlurryStandalone = evaluateCase(
      makeCase({
        id: 1,
        caseCode: 'PCD-01',
        missionMode: 'before-after',
        checks: ['beforeAfterSharpness', 'exposure'],
        thresholds: { minScore: 60, minSharpness: 45 },
      }),
      makeMetrics({ beforeSharpness: 5, sharpness: 10 }),
    );
    expect(stillBlurryStandalone.passed).toBe(false);
    expect(stillBlurryStandalone.verdictStamp).toBe('GUILTY');
    expect(stillBlurryStandalone.primaryCrime).toBe('BLUR');
    expect(stillBlurryStandalone.findings.find((f) => f.code === 'BEFORE_AFTER')?.status).toBe('fail');

    const stillBlurryCase1 = evaluateCase(case1, makeMetrics({ beforeSharpness: 5, sharpness: 10 }));
    expect(stillBlurryCase1.passed).toBe(false);
    expect(stillBlurryCase1.verdictStamp).toBe('GUILTY');
    expect(stillBlurryCase1.primaryCrime).toBe('BLUR');

    // AFTER far blurrier than BEFORE (lens got dirtier / shots swapped) must not pass on absolute sharpness
    const gotWorse = evaluateCase(case1, makeMetrics({ beforeSharpness: 1356, sharpness: 79 }));
    expect(gotWorse.passed).toBe(false);
    expect(gotWorse.findings.find((f) => f.code === 'BEFORE_AFTER')?.status).toBe('fail');

    const case2 = makeCase({
      id: 2,
      caseCode: 'PCD-02',
      missionMode: 'live-coach',
      checks: ['tilt', 'sharpness', 'skyRatio'],
      thresholds: { minScore: 65, maxTiltDeg: 3.5, maxSkyRatio: 0.65 },
    });
    const tilted = evaluateCase(case2, makeMetrics({ tiltDeg: 8.2 }));
    expect(tilted.passed).toBe(false);
    expect(tilted.primaryCrime).toBe('DRUNK_HORIZON');

    const level = evaluateCase(case2, makeMetrics({ tiltDeg: 1.1 }));
    expect(level.passed).toBe(true);
  });

  it('evaluateQuickRoast prioritizes signature crimes and returns findings', () => {
    const res = evaluateQuickRoast(
      makeMetrics({
        skyRatio: 0.72,
        faces: [makeFace({ eyesClosed: true, leftBlink: 0.8, rightBlink: 0.8 })],
      }),
    );
    expect(res.passed).toBe(false);
    expect(res.primaryCrime).toBe('CLOSED_EYES');
    expect(res.findings.length).toBeGreaterThanOrEqual(5);
  });
});

describe('Dec 28 accuracy fixes', () => {
  const caseOf = (id: CaseDef['id'], checks: CaseDef['checks'], thresholds: CaseDef['thresholds']) =>
    makeCase({ id, caseCode: `PCD-${String(id).padStart(2, '0')}`, checks, thresholds });

  it('big grins are not blinks, but truly shut eyes still are', () => {
    // Ali-style grin: blink scores elevated by cheek squint, eyes still open (EAR ~0.19)
    expect(isEyesClosed(0.29, 0.35, 0.192, 0.93)).toBe(false);
    // Low-angle smiling selfie that the old rule flagged (EAR 0.156)
    expect(isEyesClosed(0.49, 0.37, 0.156, 0.68)).toBe(false);
    // Smiling with eyes fully shut
    expect(isEyesClosed(0.63, 0.56, 0.053, 0.93)).toBe(true);
    // Neutral face, classic blink
    expect(isEyesClosed(0.8, 0.75, 0.12, 0.05)).toBe(true);
    expect(isEyesClosed(0.1, 0.1, 0.28, 0.05)).toBe(false);
  });

  it('Case 6 convicts a backlit silhouette and acquits a lit face', () => {
    const c6 = caseOf(6, ['exposure', 'sharpness', 'faces', 'backlight'], { minScore: 65, requireFaces: true, maxBacklightGap: 45 });
    const face = [makeFace({ faceLuminance: 120 })];
    const silhouette = evaluateCase(
      c6,
      makeMetrics({ faces: [makeFace({ faceLuminance: 12 })], faceLight: { faceLum: 12, bgLum: 125, contrast: 0.09, eyeShadowRatio: 1 } }),
    );
    expect(silhouette.passed).toBe(false);
    expect(silhouette.primaryCrime).toBe('BACKLIT');
    const lit = evaluateCase(c6, makeMetrics({ faces: face, faceLight: { faceLum: 120, bgLum: 134, contrast: 0.38, eyeShadowRatio: 1.05 } }));
    expect(lit.passed).toBe(true);
  });

  it('Case 7 reads grain from the full-res crop and tolerates night darkness', () => {
    const c7 = caseOf(7, ['noise', 'sharpness', 'exposure'], { minScore: 62, maxNoise: 6, nightMode: true });
    const dark = { mean: 36, clipHi: 0, clipLo: 0.14 };
    const grainy = evaluateCase(c7, makeMetrics({ exposure: dark, noise: 6, noiseDetail: 9.8 }));
    expect(grainy.passed).toBe(false);
    expect(grainy.primaryCrime).toBe('NOISY');
    const clean = evaluateCase(c7, makeMetrics({ exposure: { mean: 60, clipHi: 0, clipLo: 0.03 }, noise: 1.9, noiseDetail: 2 }));
    expect(clean.passed).toBe(true);
    expect(clean.findings.some((f) => f.status === 'fail')).toBe(false);
  });

  it('Case 9 flags low-angle / ultrawide warp but not an eye-level portrait', () => {
    const c9 = caseOf(9, ['faces', 'headroom', 'exposure', 'sharpness', 'distortion'], {
      minScore: 68,
      requireFaces: true,
      requireHeadroom: true,
      maxFaceWidth: 0.55,
    });
    const lowAngle = makeMetrics({ faces: [makeFace({ pitch: -23, lowerFaceRatio: 6.4 })] });
    expect(warpReason(lowAngle)).toContain('below eye level');
    const warped = evaluateCase(c9, lowAngle);
    expect(warped.passed).toBe(false);
    expect(warped.primaryCrime).toBe('WARPED');
    expect(warpReason(makeMetrics({ focal35: 13, faces: [makeFace({ box: { x: 0.3, y: 0.3, width: 0.3, height: 0.35 } })] }))).toContain('Ultrawide');
    const eyeLevel = evaluateCase(c9, makeMetrics({ faces: [makeFace({ pitch: 1, lowerFaceRatio: 2.1 })] }));
    expect(eyeLevel.passed).toBe(true);
  });

  it('Case 12 convicts harsh midday light on faces', () => {
    const c12 = caseOf(12, ['sharpness', 'exposure', 'faces', 'lightQuality'], { minScore: 76, forbidClosedEyes: true, maxFaceContrast: 0.53 });
    const faces = [makeFace(), makeFace({ box: { x: 0.55, y: 0.25, width: 0.15, height: 0.2 } })];
    const harsh = evaluateCase(c12, makeMetrics({ faces, faceLight: { faceLum: 114, bgLum: 125, contrast: 0.61, eyeShadowRatio: 1.28 } }));
    expect(harsh.passed).toBe(false);
    expect(harsh.primaryCrime).toBe('HARSH_LIGHT');
    const soft = evaluateCase(c12, makeMetrics({ faces, faceLight: { faceLum: 114, bgLum: 100, contrast: 0.37, eyeShadowRatio: 1.38 } }));
    expect(soft.passed).toBe(true);
  });

  it('Case 11 treats a room full of separate objects as a wide shot', () => {
    const c11 = caseOf(11, ['macroDetail', 'sharpness', 'exposure'], { minScore: 66, minMacroDetail: 45, minSharpness: 65 });
    const person = (x: number) => ({ label: 'person', score: 0.6, box: { x, y: 0.3, width: 0.15, height: 0.3 } });
    const cafe = evaluateCase(c11, makeMetrics({ macroDetail: 84, subjects: [person(0), person(0.2), person(0.4), person(0.6)] }));
    expect(cafe.passed).toBe(false);
    expect(cafe.primaryCrime).toBe('TOO_FAR');
    const latte = evaluateCase(
      c11,
      makeMetrics({ macroDetail: 91, subjects: [{ label: 'cup', score: 0.5, box: { x: 0, y: 0, width: 1, height: 1 } }] }),
    );
    expect(latte.passed).toBe(true);
  });

  it('a possible thumb is only a warning on cases that do not grade it, and acquittals show no FAIL rows', () => {
    const c4 = caseOf(4, ['composition', 'skyRatio', 'sharpness'], { minScore: 66, minComposition: 52, maxSkyRatio: 0.58 });
    const res = evaluateCase(c4, makeMetrics({ composition: 73, thumbSuspect: true }));
    expect(res.passed).toBe(true);
    expect(res.findings.find((f) => f.code === 'THUMB')?.status).toBe('warn');
    expect(res.findings.some((f) => f.status === 'fail')).toBe(false);

    const dead = evaluateCase(c4, makeMetrics({ composition: 45 }));
    expect(dead.passed).toBe(false);
    expect(dead.primaryCrime).toBe('DEAD_CENTER');
    expect(dead.findings.find((f) => f.code === 'COMPOSITION')?.status).toBe('fail');
  });
});

describe('pickRoast interpolation & copy hygiene', () => {
  const ALL_KEYS: RoastCrimeKey[] = [
    'SKY_HOG',
    'CLOSED_EYES',
    'NO_FACE',
    'BLUR',
    'DRUNK_HORIZON',
    'DEAD_CENTER',
    'UNDEREXPOSED',
    'OVEREXPOSED',
    'THUMB',
    'NOISY',
    'HEAD_CROPPED',
    'TOO_FAR',
    'LOW_SCORE',
    'PASS_BARELY',
    'PASS_SOLID',
    'PASS_LEGEND',
  ];

  it('interpolates every RoastCrimeKey cleanly with zero leftover placeholders or Auto Best Take', () => {
    const contexts = [
      undefined,
      { closedCount: 1, totalFaces: 1, skyPct: 92, tiltDeg: 7.4 },
      { closedCount: 2, totalFaces: 2, skyPct: 24, tiltDeg: 0.5 },
      { closedCount: 2, totalFaces: 3, skyPct: 50, tiltDeg: 4.1 },
    ];

    for (const key of ALL_KEYS) {
      for (const ctx of contexts) {
        for (let i = 0; i < 12; i++) {
          const line = pickRoast(key, 40 + i, ctx);
          expect(line.trim().length).toBeGreaterThan(20);
          expect(line).not.toMatch(/\{[^}]+\}/);
          expect(line).not.toContain('Auto Best Take');
          if (key === 'CLOSED_EYES') {
            expect(line).not.toContain('all 2 out of 2');
            expect(line).not.toMatch(/the lone subject\s+(look|are|were)\b/i);
          }
        }
      }
    }

    const pairOutputs = Array.from({ length: 12 }, (_, i) =>
      pickRoast('CLOSED_EYES', 20 + i, { closedCount: 2, totalFaces: 2 }),
    );
    expect(pairOutputs.every((line) => line.includes('both subjects') || line.includes('Both subjects'))).toBe(true);
  });
});

