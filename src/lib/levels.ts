export type LevelBadgeIcon =
  | "spoon"
  | "compass"
  | "star-plate"
  | "trophy"
  | "crown";

export interface LevelTier {
  level: number;
  badgeName: string;
  mission: string;
  minPlaces: number;
  nextTarget: number;
  icon: LevelBadgeIcon;
}

export const LEVEL_TIERS: LevelTier[] = [
  {
    level: 1,
    badgeName: "Pencicip Pemula",
    mission: "Catat 10 tempat makan pertama",
    minPlaces: 0,
    nextTarget: 10,
    icon: "spoon",
  },
  {
    level: 2,
    badgeName: "Pemburu Rasa",
    mission: "Capai 25 tempat makan tercatat",
    minPlaces: 10,
    nextTarget: 25,
    icon: "compass",
  },
  {
    level: 3,
    badgeName: "Kurator Kuliner",
    mission: "Capai 50 tempat makan tercatat",
    minPlaces: 25,
    nextTarget: 50,
    icon: "star-plate",
  },
  {
    level: 4,
    badgeName: "Jawara Lidah",
    mission: "Capai 100 tempat makan tercatat",
    minPlaces: 50,
    nextTarget: 100,
    icon: "trophy",
  },
  {
    level: 5,
    badgeName: "Legenda MAM!",
    mission: "Level tertinggi tercapai",
    minPlaces: 100,
    nextTarget: 100,
    icon: "crown",
  },
];

export interface LevelProgress {
  level: number;
  badgeName: string;
  mission: string;
  icon: LevelBadgeIcon;
  currentMin: number;
  nextTarget: number;
  totalPlaces: number;
  progressInLevel: number;
  neededInLevel: number;
  remaining: number;
  progressPct: number;
  isMaxLevel: boolean;
}

export function getLevelProgress(totalPlaces: number): LevelProgress {
  const safeTotal = Number.isFinite(totalPlaces) ? Math.max(0, Math.floor(totalPlaces)) : 0;

  let activeTier = LEVEL_TIERS[0];
  for (const tier of LEVEL_TIERS) {
    if (safeTotal >= tier.minPlaces) {
      activeTier = tier;
    }
  }

  const isMaxLevel = activeTier.level === LEVEL_TIERS[LEVEL_TIERS.length - 1].level;
  if (isMaxLevel) {
    return {
      level: activeTier.level,
      badgeName: activeTier.badgeName,
      mission: activeTier.mission,
      icon: activeTier.icon,
      currentMin: activeTier.minPlaces,
      nextTarget: activeTier.nextTarget,
      totalPlaces: safeTotal,
      progressInLevel: safeTotal - activeTier.minPlaces,
      neededInLevel: 0,
      remaining: 0,
      progressPct: 100,
      isMaxLevel: true,
    };
  }

  const neededInLevel = Math.max(1, activeTier.nextTarget - activeTier.minPlaces);
  const progressInLevel = Math.min(neededInLevel, Math.max(0, safeTotal - activeTier.minPlaces));
  const remaining = Math.max(0, activeTier.nextTarget - safeTotal);
  const progressPct = Math.min(100, Math.round((progressInLevel / neededInLevel) * 100));

  return {
    level: activeTier.level,
    badgeName: activeTier.badgeName,
    mission: activeTier.mission,
    icon: activeTier.icon,
    currentMin: activeTier.minPlaces,
    nextTarget: activeTier.nextTarget,
    totalPlaces: safeTotal,
    progressInLevel,
    neededInLevel,
    remaining,
    progressPct,
    isMaxLevel: false,
  };
}
