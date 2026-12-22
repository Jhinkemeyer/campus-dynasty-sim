export type LeagueTier = "JUCO" | "D3" | "D2" | "D1";

export type InstitutionalCulture =
  | "Standard"
  | "Military_Academy" // High conditioning, high discipline filter, boosted POT breakthrough roll
  | "Academic_Elite" // Ivy-style: high IQ/PASS generation, strict academic filter, slow-pace boost
  | "JuCo_Talent_Pool" // 2-year max eligibility, high raw talent, higher off-court setback risk
  | "D3_Homegrown" // Non-scholarship, regional recruits, "Late-Bloomer / Gym Rat" roll bonus
  | "Blue_Blood"; // High expectations, high draft exits, elite recruiting pull

export type OffensiveScheme =
  | "Balanced"
  | "Slow Motion / Princeton"
  | "Pace & Space"
  | "Inside-Out"
  | "Drive & Kick"
  | "Five-Out Motion"
  | "Dribble Drive"
  | "Twin Towers Post";

export type DefensiveScheme =
  | "Man-to-Man"
  | "Pack Line"
  | "2-3 Zone"
  | "Box-and-One"
  | "Full-Court Press"
  | "1-3-1 Trap"
  | "Switch Everything"
  | "Havoc Press";

export interface QuadrantRecord {
  q1: { w: number; l: number };
  q2: { w: number; l: number };
  q3: { w: number; l: number };
  q4: { w: number; l: number };
}

export interface TeamSeasonRecord {
  year: number;
  wins: number;
  losses: number;
  confWins: number;
  confLosses: number;
  madeTournament: boolean;
  wonChampionship: boolean;
  prestige: number;
}

export interface Team {
  id: string;
  name: string; // e.g., "Sacred Heart"
  mascot: string; // e.g., "Pioneers"
  abbreviation: string; // e.g., "SHU"
  state: string;
  tier: LeagueTier;
  conferenceId: string;
  division?: "North" | "South";
  recentHistory?: TeamSeasonRecord[];
  lastRealignedYear?: number;
  culture: InstitutionalCulture;
  primaryColor: string;
  secondaryColor: string;

  // Prestige vs. Power System
  prestige: number; // 1-99 Historical reputation
  legacy: number; // 1-99 All-time program weight
  buzz: "Quiet" | "Building" | "Hot" | "Electric";
  power: number; // 1-99 Live roster/scheme strength
  offRating: number; // 1-99
  defRating: number; // 1-99

  // Active Coaching & Schemes
  coachId: string;
  offensiveScheme: OffensiveScheme;
  defensiveScheme: DefensiveScheme;

  // Season Record & Selection Metrics (NET / WAB / AP)
  wins: number;
  losses: number;
  confWins: number;
  confLosses: number;
  streak: number; // Positive = win streak, Negative = losing streak
  apRank: number | null; // 1-25 or null
  netRank: number; // 1-365+
  sos: number; // Strength of Schedule (e.g., 0.500)
  wab: number; // Wins Above Bubble
  projectedSeed: number | null;
  quadrants: QuadrantRecord;
  adPatience: number; // 0-100 (Job security meter if AD Expectations enabled)

  facilities?: {
    arena: number; // 1-5 stars
    practice: number; // 1-5 stars
    campusNil: number; // 1-5 stars
  };
  courtName?: string;
  arenaName?: string;
}
