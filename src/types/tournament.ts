import type { LeagueTier } from "./team";

export interface BracketMatchup {
  id: string;
  round: number; // 1 = QF (or SF in 4-team), 2 = SF, 3 = Final
  region?: "East" | "West" | "South" | "Midwest";
  seedA: number;
  seedB: number;
  teamAId: string;
  teamBId: string;
  scoreA?: number;
  scoreB?: number;
  winnerId?: string;
}

export interface PostseasonBracket {
  tier: LeagueTier;
  title: string;
  totalRounds: number;
  currentRound: number;
  userQualified: boolean;
  userEliminated: boolean;
  championId: string | null;
  stage?: "CONFERENCE" | "NATIONAL" | "NIT";
  hasRegions?: boolean;
  divisionNote?: string;
  matchups: BracketMatchup[];
}
