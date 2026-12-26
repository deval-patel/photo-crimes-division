import { pickRoast } from '../content/roasts';
import type {
  AnalysisMetrics,
  CaseDef,
  CheckName,
  FindingItem,
  RoastContext,
  RoastCrimeKey,
  VerdictResult,
} from '../types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

const REAL_FIXES: Record<RoastCrimeKey, string> = {
  SKY_HOG:
    'Pixel 9 Pro XL fix: Settings → More settings → Composition → Grid type → 3×3, then tilt down until the horizon sits on the TOP third line (or the subject fills the bottom two-thirds).',
  CLOSED_EYES:
    'Pixel 9 Pro XL fix: Turn on Settings → Top Shot → Auto and Frequent Faces → On, shoot 3–5 frames, then open Google Photos → Edit → Actions/Tools → Best Take to swap in open eyes.',
  NO_FACE:
    'Pixel 9 Pro XL fix: Step closer or tap the 2×/5× optical stop at eye level so at least one clear face is detected before hitting the shutter.',
  BLUR:
    'Pixel 9 Pro XL fix: Wipe all 3 rear visor lenses with a microfiber cloth, brace your elbows, tap your subject to lock focus, and stick to 0.5× / 1× / 2× / 5× optical stops.',
  DRUNK_HORIZON:
    'Pixel 9 Pro XL fix: Enable Settings → More settings → Composition → Framing hints and align the yellow and white level bars until the Pixel buzzes before shooting.',
  DEAD_CENTER:
    'Pixel 9 Pro XL fix: Turn on the 3×3 Grid, place the main subject on a grid intersection instead of the dead center, and tap to focus and lock exposure.',
  UNDEREXPOSED:
    'Pixel 9 Pro XL fix: Face your subject toward the light, tap them on screen, open the bottom-right controls icon, and nudge Brightness & Shadows up—or switch to Night Sight in dim rooms.',
  OVEREXPOSED:
    'Pixel 9 Pro XL fix: Tap the brightest highlight/subject on screen, open the bottom-right controls icon, and pull Brightness down slightly so highlights stop blowing out.',
  THUMB:
    'Pixel 9 Pro XL fix: Keep your grip behind the camera visor bar and glance at all four corners of the preview frame before pressing the shutter.',
  NOISY:
    'Pixel 9 Pro XL fix: Stop pinch-zooming past optical stops (use 0.5× / 1× / 2× / 5×) and switch the mode carousel to Night Sight while bracing your elbows against a solid surface.',
  HEAD_CROPPED:
    'Pixel 9 Pro XL fix: Use the 3×3 Grid at eye level, leave a clean slice of headroom above the hair, and keep eyes near the top third line instead of chopping foreheads.',
  TOO_FAR:
    'Pixel 9 Pro XL fix: Enable Macro Focus → Auto/On in Settings, step physically closer until the yellow flower icon appears, and stand off-axis so you do not shade your subject.',
  LOW_SCORE:
    'Pixel 9 Pro XL fix: Clean the visor lenses, switch on 3×3 Grid + Framing hints, face the best light source, and shoot at an optical stop (0.5× / 1× / 2× / 5×).',
  PASS_BARELY:
    'Pixel 9 Pro XL fix: You survived—next time lock focus on the subject, trim any leftover dead sky, and check Framing hints for an instant upgrade.',
  PASS_SOLID:
    'Pixel 9 Pro XL fix: Strong work—save this framing instinct and pair it with Top Shot → Auto + golden-hour/window light for easy legends.',
  PASS_LEGEND:
    'Pixel 9 Pro XL fix: No notes for the hardware today—frame it in Google Photos and try Add Me on your next group shot so you finally appear in one.',
};

function scoreSharpness(value: number, minSharp: number): number {
  if (value >= minSharp) {
    return clamp(72 + ((value - minSharp) / Math.max(1, minSharp * 2.5)) * 28, 72, 100);
  }
  return clamp((value / Math.max(1, minSharp)) * 62, 0, 62);
}

function scoreExposure(exp: AnalysisMetrics['exposure']): number {
  let s = 96;
  if (exp.mean < 78) s -= (78 - exp.mean) * 1.15;
  if (exp.mean > 182) s -= (exp.mean - 182) * 1.15;
  if (exp.clipHi > 0.08) s -= (exp.clipHi - 0.08) * 140;
  if (exp.clipLo > 0.12) s -= (exp.clipLo - 0.12) * 130;
  return clamp(s, 0, 100);
}

function scoreSky(sky: number, maxSky: number): number {
  if (sky <= maxSky) {
    return clamp(78 + ((maxSky - sky) / Math.max(0.1, maxSky)) * 22, 78, 100);
  }
  return clamp(62 - ((sky - maxSky) / Math.max(0.1, 1 - maxSky)) * 90, 0, 62);
}

function scoreNoise(noiseVal: number, maxNoise: number): number {
  if (noiseVal <= maxNoise) {
    return clamp(74 + ((maxNoise - noiseVal) / Math.max(1, maxNoise)) * 26, 74, 100);
  }
  return clamp(58 - ((noiseVal - maxNoise) / Math.max(1, maxNoise)) * 75, 0, 58);
}

function buildRoastContext(metrics: AnalysisMetrics): RoastContext {
  const closedCount = metrics.faces.filter((f) => f.eyesClosed).length;
  return {
    skyPct: Math.round(metrics.skyRatio * 100),
    closedCount,
    totalFaces: metrics.faces.length,
    ...(metrics.tiltDeg !== null ? { tiltDeg: Math.round(Math.abs(metrics.tiltDeg) * 10) / 10 } : {}),
  };
}

function formatExposureLabel(exp: AnalysisMetrics['exposure']): string {
  const parts = [`L ${Math.round(exp.mean)}`];
  if (exp.clipHi >= 0.05) parts.push(`hi ${Math.round(exp.clipHi * 100)}%`);
  if (exp.clipLo >= 0.05) parts.push(`lo ${Math.round(exp.clipLo * 100)}%`);
  return parts.join(' · ');
}

function hasExposureIssue(exp: AnalysisMetrics['exposure']): 'UNDEREXPOSED' | 'OVEREXPOSED' | null {
  if (exp.mean < 58 || exp.clipLo > 0.35) return 'UNDEREXPOSED';
  if (exp.mean > 205 || exp.clipHi > 0.28) return 'OVEREXPOSED';
  return null;
}

/**
 * Evaluates a submitted photo against a specific case's checks, thresholds,
 * and signature-crime hard-fail rules.
 */
export function evaluateCase(caseDef: CaseDef, metrics: AnalysisMetrics): VerdictResult {
  const { thresholds, checks } = caseDef;
  const findings: FindingItem[] = [];
  const subscores: Array<{ score: number; weight: number }> = [];
  const hardFailCrimes: RoastCrimeKey[] = [];

  const detectorOk = metrics.faceDetectorStatus === 'ok';
  const closedCount = metrics.faces.filter((f) => f.eyesClosed).length;
  const anyHeadCropped = metrics.faces.some((f) => f.headCropped);
  const expIssue = hasExposureIssue(metrics.exposure);

  const pushScore = (score: number, weight = 1) => {
    subscores.push({ score: clamp(score, 0, 100), weight });
  };

  for (const check of checks as CheckName[]) {
    switch (check) {
      case 'beforeAfterSharpness': {
        const minSharp = thresholds.minSharpness ?? 45;
        const before = metrics.beforeSharpness;
        const after = metrics.sharpness;
        if (before !== undefined && before > 0) {
          const deltaPct = Math.round(((after - before) / before) * 100);
          const improved = deltaPct >= 15 || after >= before + 15;
          const cleanAbs = after >= minSharp;
          let s: number;
          let status: FindingItem['status'];
          if (improved && cleanAbs) {
            s = clamp(82 + Math.min(18, deltaPct * 0.25), 82, 100);
            status = 'pass';
          } else if (cleanAbs) {
            s = clamp(scoreSharpness(after, minSharp), 70, 96);
            status = 'pass';
          } else if (improved && after >= minSharp * 0.75) {
            s = clamp(60 + Math.min(10, deltaPct * 0.12), 60, 70);
            status = 'warn';
          } else {
            s = clamp(Math.min(50, scoreSharpness(after, minSharp) * 0.7), 0, 50);
            status = 'fail';
            hardFailCrimes.push('BLUR');
          }
          findings.push({
            code: 'BEFORE_AFTER',
            label: 'Lens Wipe Gain',
            value: `${Math.round(before)} → ${Math.round(after)} (${deltaPct >= 0 ? '+' : ''}${deltaPct}%)`,
            status,
          });
          pushScore(s, 1.5);
        } else {
          const s = scoreSharpness(after, minSharp);
          const ok = after >= minSharp;
          if (!ok) hardFailCrimes.push('BLUR');
          findings.push({
            code: 'BEFORE_AFTER',
            label: 'Lens Sharpness',
            value: `${Math.round(after)} (min ${minSharp})`,
            status: ok ? 'pass' : 'fail',
          });
          pushScore(s, 1.5);
        }
        break;
      }

      case 'sharpness': {
        const minSharp = thresholds.minSharpness ?? 40;
        const s = scoreSharpness(metrics.sharpness, minSharp);
        const ok = metrics.sharpness >= minSharp;
        if (!ok && thresholds.minSharpness !== undefined) {
          hardFailCrimes.push('BLUR');
        }
        findings.push({
          code: 'SHARPNESS',
          label: 'Sharpness',
          value: `${Math.round(metrics.sharpness)} (min ${minSharp})`,
          status: ok ? 'pass' : metrics.sharpness >= minSharp * 0.75 ? 'warn' : 'fail',
        });
        pushScore(s, thresholds.minSharpness !== undefined ? 1.4 : 1);
        break;
      }

      case 'exposure': {
        const s = scoreExposure(metrics.exposure);
        const status: FindingItem['status'] =
          expIssue !== null ? 'fail' : s >= 68 ? 'pass' : 'warn';
        findings.push({
          code: 'EXPOSURE',
          label: 'Exposure',
          value: formatExposureLabel(metrics.exposure),
          status,
        });
        pushScore(s, 1);
        break;
      }

      case 'skyRatio': {
        const maxSky = thresholds.maxSkyRatio ?? 0.45;
        const skyPct = Math.round(metrics.skyRatio * 100);
        const maxPct = Math.round(maxSky * 100);
        const s = scoreSky(metrics.skyRatio, maxSky);
        const ok = metrics.skyRatio <= maxSky;
        if (!ok && (caseDef.id === 3 || caseDef.id === 10 || thresholds.maxSkyRatio !== undefined)) {
          if (caseDef.id === 3 || caseDef.id === 10 || metrics.skyRatio > maxSky + 0.08) {
            hardFailCrimes.push('SKY_HOG');
          }
        }
        findings.push({
          code: 'SKY_RATIO',
          label: 'Empty Sky / Top',
          value: `${skyPct}% (max ${maxPct}%)`,
          status: ok ? 'pass' : 'fail',
        });
        pushScore(s, caseDef.id === 3 ? 1.8 : 1.1);
        break;
      }

      case 'composition': {
        const minComp = thresholds.minComposition ?? 50;
        const s = metrics.composition;
        const ok = s >= minComp;
        if (!ok && thresholds.minComposition !== undefined) {
          hardFailCrimes.push('DEAD_CENTER');
        }
        findings.push({
          code: 'COMPOSITION',
          label: 'Rule of Thirds',
          value: `${Math.round(s)}/100 (min ${minComp})`,
          status: ok ? 'pass' : s >= minComp - 12 ? 'warn' : 'fail',
        });
        pushScore(s, thresholds.minComposition !== undefined ? 1.5 : 1);
        break;
      }

      case 'thumb': {
        const s = metrics.thumbSuspect ? 10 : 95;
        if (metrics.thumbSuspect) {
          hardFailCrimes.push('THUMB');
        }
        findings.push({
          code: 'THUMB',
          label: 'Corner Obstruction',
          value: metrics.thumbSuspect ? 'Dark corner blob' : 'Clear',
          status: metrics.thumbSuspect ? 'fail' : 'pass',
        });
        pushScore(s, 1);
        break;
      }

      case 'noise': {
        const maxNoise = thresholds.maxNoise ?? 15;
        const s = scoreNoise(metrics.noise, maxNoise);
        const ok = metrics.noise <= maxNoise;
        if (!ok && thresholds.maxNoise !== undefined) {
          hardFailCrimes.push('NOISY');
        }
        findings.push({
          code: 'NOISE',
          label: 'Grain / Noise',
          value: `${metrics.noise.toFixed(1)} (max ${maxNoise})`,
          status: ok ? 'pass' : 'fail',
        });
        pushScore(s, thresholds.maxNoise !== undefined ? 1.4 : 1);
        break;
      }

      case 'faces': {
        if (!detectorOk) {
          const mustConfirm = Boolean(thresholds.requireFaces) || caseDef.id === 8;
          findings.push({
            code: 'FACES',
            label: 'Face & Blink Lab',
            value: 'Detector unavailable',
            status: mustConfirm ? 'fail' : 'warn',
          });
          if (mustConfirm) {
            hardFailCrimes.push('NO_FACE');
            pushScore(20, 1.8);
          }
          break;
        }

        if (metrics.faces.length === 0) {
          const required = Boolean(thresholds.requireFaces);
          if (required) {
            hardFailCrimes.push('NO_FACE');
          }
          findings.push({
            code: 'FACES',
            label: 'Faces & Eyes',
            value: required ? '0 faces found' : 'No faces in frame',
            status: required ? 'fail' : 'warn',
          });
          pushScore(required ? 10 : 72, required ? 1.8 : 0.6);
          break;
        }

        const forbidClosed = Boolean(thresholds.forbidClosedEyes);
        if (closedCount > 0) {
          if (forbidClosed) {
            hardFailCrimes.push('CLOSED_EYES');
          }
          findings.push({
            code: 'FACES',
            label: 'Faces & Eyes',
            value: `${closedCount}/${metrics.faces.length} blinking`,
            status: forbidClosed ? 'fail' : 'warn',
          });
          pushScore(Math.max(10, 50 - (closedCount / metrics.faces.length) * 45), forbidClosed ? 1.8 : 1);
        } else {
          const avgFaceLum =
            metrics.faces.reduce((sum, f) => sum + f.faceLuminance, 0) / metrics.faces.length;
          const wellLit = avgFaceLum >= 60;
          findings.push({
            code: 'FACES',
            label: 'Faces & Eyes',
            value: `${metrics.faces.length}/${metrics.faces.length} eyes open`,
            status: wellLit ? 'pass' : 'warn',
          });
          pushScore(wellLit ? 96 : 76, forbidClosed ? 1.8 : 1);
        }
        break;
      }

      case 'headroom': {
        if (!detectorOk) {
          findings.push({
            code: 'HEADROOM',
            label: 'Headroom',
            value: 'Detector unavailable',
            status: thresholds.requireHeadroom ? 'fail' : 'warn',
          });
          if (thresholds.requireHeadroom) {
            hardFailCrimes.push('NO_FACE');
            pushScore(25, 1.5);
          }
          break;
        }

        if (metrics.faces.length === 0) {
          findings.push({
            code: 'HEADROOM',
            label: 'Headroom',
            value: 'No face to measure',
            status: thresholds.requireHeadroom ? 'fail' : 'warn',
          });
          if (thresholds.requireHeadroom) {
            hardFailCrimes.push('NO_FACE');
            pushScore(20, 1.5);
          }
          break;
        }

        if (anyHeadCropped) {
          if (thresholds.requireHeadroom || caseDef.id === 10) {
            hardFailCrimes.push('HEAD_CROPPED');
          }
          findings.push({
            code: 'HEADROOM',
            label: 'Headroom',
            value: 'Forehead clipped',
            status: 'fail',
          });
          pushScore(15, 1.5);
        } else {
          findings.push({
            code: 'HEADROOM',
            label: 'Headroom',
            value: 'Clean clearance',
            status: 'pass',
          });
          pushScore(95, 1.2);
        }
        break;
      }

      case 'tilt': {
        const maxTilt = thresholds.maxTiltDeg ?? 3.5;
        if (metrics.tiltDeg === null) {
          findings.push({
            code: 'TILT',
            label: 'Horizon Level',
            value: 'No sensor angle',
            status: 'warn',
          });
          pushScore(70, 0.8);
          break;
        }

        const absTilt = Math.abs(metrics.tiltDeg);
        const ok = absTilt <= maxTilt;
        if (!ok) {
          hardFailCrimes.push('DRUNK_HORIZON');
        }
        findings.push({
          code: 'TILT',
          label: 'Horizon Level',
          value: `${absTilt.toFixed(1)}° (max ${maxTilt}°)`,
          status: ok ? 'pass' : 'fail',
        });
        const s = ok
          ? clamp(78 + ((maxTilt - absTilt) / Math.max(0.5, maxTilt)) * 22, 78, 100)
          : clamp(55 - (absTilt - maxTilt) * 8, 5, 55);
        pushScore(s, 1.6);
        break;
      }

      case 'macroDetail': {
        const minMacro = thresholds.minMacroDetail ?? 45;
        const s =
          metrics.macroDetail >= minMacro
            ? clamp(74 + ((metrics.macroDetail - minMacro) / Math.max(1, 100 - minMacro)) * 26, 74, 100)
            : clamp((metrics.macroDetail / Math.max(1, minMacro)) * 62, 0, 62);
        const ok = metrics.macroDetail >= minMacro;
        if (!ok) {
          hardFailCrimes.push('TOO_FAR');
        }
        findings.push({
          code: 'MACRO',
          label: 'Close-Up Detail',
          value: `${Math.round(metrics.macroDetail)}/100 (min ${minMacro})`,
          status: ok ? 'pass' : 'fail',
        });
        pushScore(s, 1.6);
        break;
      }
    }
  }

  // Flag obvious finger obstruction even on cases that don't explicitly list 'thumb'
  let thumbPenalty = 0;
  if (metrics.thumbSuspect && !checks.includes('thumb')) {
    hardFailCrimes.push('THUMB');
    thumbPenalty = 20;
    findings.push({
      code: 'THUMB',
      label: 'Corner Obstruction',
      value: 'Dark corner blob',
      status: 'fail',
    });
  }

  // Explicit Case 8 & Case 10 signature guards in case thresholds were customized
  if (caseDef.id === 8) {
    if (!detectorOk && !hardFailCrimes.includes('NO_FACE')) {
      hardFailCrimes.push('NO_FACE');
    } else if (metrics.faces.length === 0 && !hardFailCrimes.includes('NO_FACE')) {
      hardFailCrimes.push('NO_FACE');
    } else if (closedCount > 0 && !hardFailCrimes.includes('CLOSED_EYES')) {
      hardFailCrimes.push('CLOSED_EYES');
    }
  }

  if (caseDef.id === 10) {
    if (anyHeadCropped && !hardFailCrimes.includes('HEAD_CROPPED')) {
      hardFailCrimes.push('HEAD_CROPPED');
    }
    if (metrics.skyRatio > 0.48 && !hardFailCrimes.includes('SKY_HOG')) {
      hardFailCrimes.push('SKY_HOG');
    }
  }

  const totalWeight = subscores.reduce((sum, item) => sum + item.weight, 0);
  const rawScore =
    totalWeight > 0
      ? subscores.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight
      : 50;
  const score = Math.round(clamp(rawScore - thumbPenalty, 0, 100));

  const passed = hardFailCrimes.length === 0 && score >= thresholds.minScore;

  let primaryCrime: RoastCrimeKey;
  if (passed) {
    primaryCrime = score >= 90 ? 'PASS_LEGEND' : score >= 78 ? 'PASS_SOLID' : 'PASS_BARELY';
  } else if (hardFailCrimes.length > 0) {
    const priority: RoastCrimeKey[] = [
      'CLOSED_EYES',
      'SKY_HOG',
      'HEAD_CROPPED',
      'NO_FACE',
      'DRUNK_HORIZON',
      'THUMB',
      'BLUR',
      'NOISY',
      'TOO_FAR',
      'DEAD_CENTER',
    ];
    primaryCrime = priority.find((c) => hardFailCrimes.includes(c)) ?? hardFailCrimes[0];
  } else if (expIssue) {
    primaryCrime = expIssue;
  } else if (metrics.skyRatio > (thresholds.maxSkyRatio ?? 0.5)) {
    primaryCrime = 'SKY_HOG';
  } else if (metrics.sharpness < (thresholds.minSharpness ?? 40)) {
    primaryCrime = 'BLUR';
  } else if (metrics.composition < (thresholds.minComposition ?? 50)) {
    primaryCrime = 'DEAD_CENTER';
  } else {
    primaryCrime = 'LOW_SCORE';
  }

  let roast = pickRoast(primaryCrime, score, buildRoastContext(metrics));
  if (caseDef.id === 8 && !detectorOk) {
    roast =
      'Face detector unavailable on this device—the court refuses to auto-acquit Case 8 without confirmed open eyes.';
  }

  return {
    passed,
    verdictStamp: passed ? 'ACQUITTED' : 'GUILTY',
    score,
    primaryCrime,
    roast,
    realFix: REAL_FIXES[primaryCrime],
    findings,
    metrics,
  };
}

/**
 * Runs an instant general-purpose forensic roast on any uploaded photo outside case missions.
 */
export function evaluateQuickRoast(metrics: AnalysisMetrics): VerdictResult {
  const findings: FindingItem[] = [];
  const crimes: RoastCrimeKey[] = [];
  const closedCount = metrics.faces.filter((f) => f.eyesClosed).length;
  const anyHeadCropped = metrics.faces.some((f) => f.headCropped);
  const expIssue = hasExposureIssue(metrics.exposure);

  const skyS = scoreSky(metrics.skyRatio, 0.45);
  if (metrics.skyRatio > 0.48) crimes.push('SKY_HOG');
  findings.push({
    code: 'SKY_RATIO',
    label: 'Empty Sky / Top',
    value: `${Math.round(metrics.skyRatio * 100)}%`,
    status: metrics.skyRatio <= 0.45 ? 'pass' : metrics.skyRatio <= 0.52 ? 'warn' : 'fail',
  });

  let faceScore = 80;
  if (metrics.faceDetectorStatus === 'unavailable') {
    findings.push({
      code: 'FACES',
      label: 'Faces & Eyes',
      value: 'Detector unavailable',
      status: 'warn',
    });
  } else if (metrics.faces.length > 0) {
    if (closedCount > 0) {
      crimes.push('CLOSED_EYES');
      faceScore = Math.max(10, 50 - (closedCount / metrics.faces.length) * 45);
      findings.push({
        code: 'FACES',
        label: 'Faces & Eyes',
        value: `${closedCount}/${metrics.faces.length} blinking`,
        status: 'fail',
      });
    } else if (anyHeadCropped) {
      crimes.push('HEAD_CROPPED');
      faceScore = 30;
      findings.push({
        code: 'HEADROOM',
        label: 'Headroom',
        value: 'Forehead clipped',
        status: 'fail',
      });
    } else {
      faceScore = 95;
      findings.push({
        code: 'FACES',
        label: 'Faces & Eyes',
        value: `${metrics.faces.length}/${metrics.faces.length} eyes open`,
        status: 'pass',
      });
    }
  } else {
    findings.push({
      code: 'FACES',
      label: 'Faces & Eyes',
      value: 'No faces in frame',
      status: 'pass',
    });
  }

  const sharpS = scoreSharpness(metrics.sharpness, 45);
  if (metrics.sharpness < 35) crimes.push('BLUR');
  findings.push({
    code: 'SHARPNESS',
    label: 'Sharpness',
    value: `${Math.round(metrics.sharpness)}`,
    status: metrics.sharpness >= 45 ? 'pass' : metrics.sharpness >= 30 ? 'warn' : 'fail',
  });

  const expS = scoreExposure(metrics.exposure);
  if (expIssue) crimes.push(expIssue);
  findings.push({
    code: 'EXPOSURE',
    label: 'Exposure',
    value: formatExposureLabel(metrics.exposure),
    status: expIssue ? 'fail' : expS >= 68 ? 'pass' : 'warn',
  });

  const compS = metrics.composition;
  if (compS < 42) crimes.push('DEAD_CENTER');
  findings.push({
    code: 'COMPOSITION',
    label: 'Composition',
    value: `${Math.round(compS)}/100`,
    status: compS >= 58 ? 'pass' : compS >= 42 ? 'warn' : 'fail',
  });

  const noiseS = scoreNoise(metrics.noise, 15);
  if (metrics.noise > 18) crimes.push('NOISY');
  findings.push({
    code: 'NOISE',
    label: 'Noise',
    value: `${metrics.noise.toFixed(1)}`,
    status: metrics.noise <= 15 ? 'pass' : metrics.noise <= 18 ? 'warn' : 'fail',
  });

  if (metrics.thumbSuspect) {
    crimes.push('THUMB');
    findings.push({
      code: 'THUMB',
      label: 'Corner Obstruction',
      value: 'Dark corner blob',
      status: 'fail',
    });
  }

  if (metrics.tiltDeg !== null && Math.abs(metrics.tiltDeg) > 4) {
    crimes.push('DRUNK_HORIZON');
    findings.push({
      code: 'TILT',
      label: 'Horizon Level',
      value: `${Math.abs(metrics.tiltDeg).toFixed(1)}°`,
      status: 'fail',
    });
  }

  const weighted =
    skyS * 0.22 +
    sharpS * 0.2 +
    expS * 0.16 +
    compS * 0.16 +
    noiseS * 0.1 +
    faceScore * 0.16 -
    (metrics.thumbSuspect ? 20 : 0);
  const score = Math.round(clamp(weighted, 0, 100));

  const severeCrimes = crimes.filter((c) => c !== 'DEAD_CENTER');
  const passed = severeCrimes.length === 0 && score >= 68;

  let primaryCrime: RoastCrimeKey;
  if (passed) {
    primaryCrime = score >= 90 ? 'PASS_LEGEND' : score >= 78 ? 'PASS_SOLID' : 'PASS_BARELY';
  } else if (crimes.length > 0) {
    const priority: RoastCrimeKey[] = [
      'CLOSED_EYES',
      'SKY_HOG',
      'THUMB',
      'HEAD_CROPPED',
      'BLUR',
      'DRUNK_HORIZON',
      'OVEREXPOSED',
      'UNDEREXPOSED',
      'NOISY',
      'DEAD_CENTER',
    ];
    primaryCrime = priority.find((c) => crimes.includes(c)) ?? crimes[0];
  } else {
    primaryCrime = 'LOW_SCORE';
  }

  return {
    passed,
    verdictStamp: passed ? 'ACQUITTED' : 'GUILTY',
    score,
    primaryCrime,
    roast: pickRoast(primaryCrime, score, buildRoastContext(metrics)),
    realFix: REAL_FIXES[primaryCrime],
    findings,
    metrics,
  };
}
