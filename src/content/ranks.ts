import type { RankDef } from '../types';

export const RANKS: RankDef[] = [
  {
    id: 'menace',
    title: 'Menace to Society',
    minCleared: 0,
    badgeCode: 'PCD-000',
    tagline: 'Active hazard to group chats, family albums, and innocent horizons.',
  },
  {
    id: 'repeat-offender',
    title: 'Repeat Offender',
    minCleared: 2,
    badgeCode: 'PCD-RPT',
    tagline: 'Has wiped the lens once and immediately returned to suspicious sky ratios.',
  },
  {
    id: 'probation',
    title: 'On Probation',
    minCleared: 4,
    badgeCode: 'PCD-PRB',
    tagline: 'Allowed near a Pixel 9 Pro XL only under strict 3×3 grid supervision.',
  },
  {
    id: 'community-service',
    title: 'Community Service Grunt',
    minCleared: 6,
    badgeCode: 'PCD-CSV',
    tagline: 'Halfway rehabilitated. Ordered to retake every photo ruined in 2024.',
  },
  {
    id: 'reformed',
    title: 'Reformed Citizen',
    minCleared: 8,
    badgeCode: 'PCD-REF',
    tagline: 'Subjects now have eyes, heads, and at least one visible photon on their face.',
  },
  {
    id: 'licensed',
    title: 'Licensed to Shoot',
    minCleared: 10,
    badgeCode: 'PCD-LIC',
    tagline: 'Trusted at weddings, dinners, and golden hour without an escort.',
  },
  {
    id: 'legend',
    title: 'Lens Legend',
    minCleared: 12,
    badgeCode: 'PCD-LGD',
    tagline: 'Record expunged by The Honourable Judge Baba Gemini. Frame it in the Louvre.',
  },
];

export function getRankForCleared(count: number): RankDef {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (safeCount >= rank.minCleared) {
      current = rank;
    } else {
      break;
    }
  }
  return current;
}

export function getNextRank(count: number): RankDef | null {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  for (const rank of RANKS) {
    if (rank.minCleared > safeCount) {
      return rank;
    }
  }
  return null;
}
