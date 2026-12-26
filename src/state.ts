import type { AppState, CaseId, CaseRecord, VerdictResult } from './types';

export const STORAGE_KEY = 'pcd_ali_v1';

export interface TransientVerdict {
  verdict: VerdictResult;
  previewDataUrl: string | null;
  createdAt: number;
}

const transientVerdicts = new Map<string, TransientVerdict>();

function createDefaultCases(): Record<number, CaseRecord> {
  const cases: Record<number, CaseRecord> = {};
  for (let i = 1; i <= 12; i++) {
    cases[i] = {
      caseId: i as CaseId,
      cleared: false,
      bestScore: 0,
      attempts: 0,
    };
  }
  return cases;
}

export function createDefaultState(): AppState {
  return {
    defendantName: 'Ali Fagfri',
    judgeName: 'Baba Gemini',
    bookingNumber: 'PCD-2026-AF-009',
    intakeDone: false,
    mugshotDataUrl: null,
    soundEnabled: true,
    gamesCompleted: {},
    cases: createDefaultCases(),
    quickRoastCount: 0,
  };
}

let cachedState: AppState | null = null;

function normalizeState(raw: unknown): AppState {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<AppState>;

  const cases = createDefaultCases();
  if (obj.cases && typeof obj.cases === 'object') {
    for (let i = 1; i <= 12; i++) {
      const incoming = obj.cases[i];
      if (incoming && typeof incoming === 'object') {
        cases[i] = {
          caseId: i as CaseId,
          cleared: Boolean(incoming.cleared),
          bestScore: typeof incoming.bestScore === 'number' && Number.isFinite(incoming.bestScore)
            ? incoming.bestScore
            : 0,
          attempts: typeof incoming.attempts === 'number' && Number.isFinite(incoming.attempts)
            ? incoming.attempts
            : 0,
          lastVerdict:
            incoming.lastVerdict === 'ACQUITTED' || incoming.lastVerdict === 'GUILTY'
              ? incoming.lastVerdict
              : undefined,
          lastRoast: typeof incoming.lastRoast === 'string' ? incoming.lastRoast : undefined,
          thumbDataUrl:
            typeof incoming.thumbDataUrl === 'string' ? incoming.thumbDataUrl : undefined,
          clearedAt: typeof incoming.clearedAt === 'string' ? incoming.clearedAt : undefined,
        };
      }
    }
  }

  const gamesCompleted: Record<number, boolean> = {};
  if (obj.gamesCompleted && typeof obj.gamesCompleted === 'object') {
    for (const [k, v] of Object.entries(obj.gamesCompleted)) {
      const id = Number(k);
      if (Number.isInteger(id) && id >= 1 && id <= 12 && v) {
        gamesCompleted[id] = true;
      }
    }
  }

  return {
    defendantName:
      typeof obj.defendantName === 'string' && obj.defendantName.trim()
        ? obj.defendantName
        : base.defendantName,
    judgeName:
      typeof obj.judgeName === 'string' && obj.judgeName.trim()
        ? obj.judgeName
        : base.judgeName,
    bookingNumber:
      typeof obj.bookingNumber === 'string' && obj.bookingNumber.trim()
        ? obj.bookingNumber
        : base.bookingNumber,
    intakeDone: Boolean(obj.intakeDone),
    mugshotDataUrl: typeof obj.mugshotDataUrl === 'string' ? obj.mugshotDataUrl : null,
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : true,
    gamesCompleted,
    cases,
    quickRoastCount:
      typeof obj.quickRoastCount === 'number' && Number.isFinite(obj.quickRoastCount)
        ? Math.max(0, Math.floor(obj.quickRoastCount))
        : 0,
  };
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

export function loadState(): AppState {
  if (cachedState) return cachedState;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cachedState = createDefaultState();
      return cachedState;
    }
    const parsed: unknown = JSON.parse(raw);
    cachedState = normalizeState(parsed);
    return cachedState;
  } catch {
    cachedState = createDefaultState();
    return cachedState;
  }
}

export function saveState(state: AppState): void {
  cachedState = state;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return;
  } catch (err) {
    if (!isQuotaError(err)) {
      return;
    }
  }

  // Quota exceeded: strip oldest case thumbnails one by one until save succeeds.
  const thumbEntries = Object.values(state.cases)
    .filter((rec) => Boolean(rec.thumbDataUrl))
    .sort((a, b) => {
      const ta = a.clearedAt ? Date.parse(a.clearedAt) : 0;
      const tb = b.clearedAt ? Date.parse(b.clearedAt) : 0;
      if (ta !== tb) return ta - tb;
      return a.caseId - b.caseId;
    });

  for (const rec of thumbEntries) {
    rec.thumbDataUrl = undefined;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return;
    } catch (err) {
      if (!isQuotaError(err)) return;
    }
  }

  // Last resort: drop mugshotDataUrl so progress records still persist.
  if (state.mugshotDataUrl) {
    const fallbackCopy: AppState = { ...state, mugshotDataUrl: null };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallbackCopy));
    } catch {
      // Storage unavailable or strictly full — keep working in memory.
    }
  }
}

export function setTransientVerdict(
  key: string | number,
  verdict: VerdictResult,
  previewDataUrl: string | null,
): void {
  transientVerdicts.set(String(key), {
    verdict,
    previewDataUrl,
    createdAt: Date.now(),
  });
}

export function getTransientVerdict(key: string | number): TransientVerdict | undefined {
  return transientVerdicts.get(String(key));
}

export function recordVerdict(
  caseId: CaseId,
  verdict: VerdictResult,
  thumbDataUrl?: string,
  previewDataUrl?: string | null,
): AppState {
  const state = loadState();
  const prev = state.cases[caseId] ?? {
    caseId,
    cleared: false,
    bestScore: 0,
    attempts: 0,
  };

  const newlyCleared = !prev.cleared && verdict.passed;
  const updated: CaseRecord = {
    ...prev,
    caseId,
    cleared: prev.cleared || verdict.passed,
    bestScore: Math.max(prev.bestScore, verdict.score),
    attempts: prev.attempts + 1,
    lastVerdict: verdict.verdictStamp,
    lastRoast: verdict.roast,
    thumbDataUrl: thumbDataUrl ?? prev.thumbDataUrl,
    clearedAt: newlyCleared ? new Date().toISOString() : prev.clearedAt,
  };

  state.cases[caseId] = updated;
  setTransientVerdict(caseId, verdict, previewDataUrl ?? thumbDataUrl ?? null);
  saveState(state);
  return state;
}

export function recordQuickVerdict(
  verdict: VerdictResult,
  previewDataUrl: string | null,
): AppState {
  const state = loadState();
  state.quickRoastCount += 1;
  setTransientVerdict('quick', verdict, previewDataUrl);
  saveState(state);
  return state;
}

export function markGameComplete(caseId: CaseId): AppState {
  const state = loadState();
  state.gamesCompleted[caseId] = true;
  saveState(state);
  return state;
}

export function setMugshot(mugshotDataUrl: string): AppState {
  const state = loadState();
  state.mugshotDataUrl = mugshotDataUrl;
  state.intakeDone = true;
  saveState(state);
  return state;
}

export function toggleSound(): AppState {
  const state = loadState();
  state.soundEnabled = !state.soundEnabled;
  saveState(state);
  return state;
}

export function resetProgress(): AppState {
  transientVerdicts.clear();
  cachedState = createDefaultState();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors on reset.
  }
  return cachedState;
}

export function getClearedCount(state: AppState = loadState()): number {
  let count = 0;
  for (let i = 1; i <= 12; i++) {
    if (state.cases[i]?.cleared) count++;
  }
  return count;
}

export function isGraduated(state: AppState = loadState()): boolean {
  return getClearedCount(state) >= 12;
}
