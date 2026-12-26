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
  | 'beforeAfterSharpness';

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
