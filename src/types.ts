export type CaseId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type MissionMode = 'single' | 'before-after' | 'live-coach';
export type InteractiveKind =
  | 'none'
  | 'live-coach'
  | 'crop-game'
  | 'thirds-game'
  | 'blinker-game'
  | 'lineup-zoom'
  | 'lineup-portrait'
  | 'lineup-crop';

export type CheckName =
  | 'sharpness'
  | 'exposure'
  | 'skyRatio'
  | 'composition'
  | 'thumb'
  | 'noise'
  | 'faces'
  | 'headroom'
  | 'tilt'
  | 'macroDetail'
  | 'beforeAfterSharpness'
  | 'backlight'
  | 'distortion'
  | 'lightQuality';

export type RankId =
  | 'menace'
  | 'repeat-offender'
  | 'probation'
  | 'community-service'
  | 'reformed'
  | 'licensed'
  | 'legend';

export type RoastCrimeKey =
  | 'SKY_HOG'
  | 'CLOSED_EYES'
  | 'NO_FACE'
  | 'BLUR'
  | 'DRUNK_HORIZON'
  | 'DEAD_CENTER'
  | 'UNDEREXPOSED'
  | 'OVEREXPOSED'
  | 'THUMB'
  | 'NOISY'
  | 'HEAD_CROPPED'
  | 'TOO_FAR'
  | 'BACKLIT'
  | 'WARPED'
  | 'HARSH_LIGHT'
  | 'LOW_SCORE'
  | 'PASS_BARELY'
  | 'PASS_SOLID'
  | 'PASS_LEGEND';

export interface RoastContext {
  skyPct?: number;
  closedCount?: number;
  totalFaces?: number;
  tiltDeg?: number;
}

export interface RankDef {
  id: RankId;
  title: string;
  minCleared: number;
  badgeCode: string;
  tagline: string;
}

export interface PixelStep {
  label: string;
  path: string;
  tip?: string;
}

export interface CaseThresholds {
  minScore: number;
  maxSkyRatio?: number;
  minSharpness?: number;
  maxTiltDeg?: number;
  requireFaces?: boolean;
  forbidClosedEyes?: boolean;
  requireHeadroom?: boolean;
  maxNoise?: number;
  minComposition?: number;
  minMacroDetail?: number;
  /** Night scenes: only flag underexposure when the frame is nearly black. */
  nightMode?: boolean;
  /** Max allowed (background − face) luminance gap before a face counts as silhouetted. */
  maxBacklightGap?: number;
  /** Max fraction of frame width the largest face may occupy before it reads as a close-up warp. */
  maxFaceWidth?: number;
  /** Max face shadow-contrast (0..1) before light counts as harsh. */
  maxFaceContrast?: number;
}

export interface CaseDef {
  id: CaseId;
  slug: string;
  caseCode: string;
  title: string;
  charge: string;
  isSignatureCrime?: boolean;
  crimeSummary: string;
  realLesson: string;
  pixelSteps: PixelStep[];
  evidenceBadImg: string;
  evidenceGoodImg: string;
  evidenceBadCaption: string;
  evidenceGoodCaption: string;
  interactive: InteractiveKind;
  missionMode: MissionMode;
  missionBrief: string;
  checks: CheckName[];
  thresholds: CaseThresholds;
}

export interface FaceResult {
  box: { x: number; y: number; width: number; height: number };
  leftBlink: number;
  rightBlink: number;
  eyesClosed: boolean;
  headCropped: boolean;
  faceLuminance: number;
  /** Average mouthSmile blendshape (0..1); big grins squint the eyes. */
  smile?: number;
  /** Mean eye aspect ratio across both eyes. */
  ear?: number;
  /** Head pitch in degrees from the face transform (≈0 at eye level; strongly negative = camera below the chin). */
  pitch?: number;
  /** Head yaw in degrees (0 = facing the camera). */
  yaw?: number;
  /** Nose width ÷ face width; close-range wide-angle shots inflate the nose. */
  noseRatio?: number;
  /** (nose→chin) ÷ (eyes→nose) vertical distance; low-angle shots stretch the lower face. */
  lowerFaceRatio?: number;
}

export interface SubjectResult {
  /** COCO label from the on-device object detector (e.g. "person", "cup"). */
  label: string;
  score: number;
  box: { x: number; y: number; width: number; height: number };
}

export interface FaceLightStats {
  /** Mean face luminance (0..255). */
  faceLum: number;
  /** Mean luminance of everything outside the face boxes. */
  bgLum: number;
  /** Shadow contrast inside the face: (p90 − p10) / 255. */
  contrast: number;
  /** Eye band brightness ÷ cheek band brightness (low = deep eye-socket shadows). */
  eyeShadowRatio: number;
}

export interface AnalysisMetrics {
  width: number;
  height: number;
  sharpness: number;
  exposure: { mean: number; clipHi: number; clipLo: number };
  skyRatio: number;
  composition: number;
  thumbSuspect: boolean;
  noise: number;
  macroDetail: number;
  tiltDeg: number | null;
  faces: FaceResult[];
  faceDetectorStatus: 'ok' | 'unavailable';
  /** Noise measured on a native-resolution centre crop (grain survives no downscale). */
  noiseDetail?: number;
  /** Lighting stats for the largest face, measured against the rest of the frame. */
  faceLight?: FaceLightStats | null;
  /** Largest face width as a fraction of frame width. */
  largestFaceWidth?: number;
  /** 35mm-equivalent focal length from EXIF, when the file carries it. */
  focal35?: number | null;
  /** On-device object detections (normalized boxes), largest first. */
  subjects?: SubjectResult[];
  beforeSharpness?: number;
}

export interface FindingItem {
  code: string;
  label: string;
  value: string;
  status: 'pass' | 'warn' | 'fail';
}

export interface VerdictResult {
  passed: boolean;
  verdictStamp: 'ACQUITTED' | 'GUILTY';
  score: number;
  primaryCrime: string;
  roast: string;
  realFix: string;
  findings: FindingItem[];
  metrics: AnalysisMetrics;
}

export interface CaseRecord {
  caseId: CaseId;
  cleared: boolean;
  bestScore: number;
  attempts: number;
  lastVerdict?: 'ACQUITTED' | 'GUILTY';
  lastRoast?: string;
  thumbDataUrl?: string;
  clearedAt?: string;
}

export interface AppState {
  defendantName: string;
  judgeName: string;
  bookingNumber: string;
  intakeDone: boolean;
  mugshotDataUrl: string | null;
  soundEnabled: boolean;
  gamesCompleted: Record<number, boolean>;
  cases: Record<number, CaseRecord>;
  quickRoastCount: number;
}
