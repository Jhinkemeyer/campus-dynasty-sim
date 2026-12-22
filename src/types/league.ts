import type { OffensiveScheme, DefensiveScheme } from "./team";

export type DifficultyLevel =
  | "Forgiving"
  | "Easy"
  | "Default"
  | "Hard"
  | "Ruthless";
export type SimDifficulty = "Default" | "Hard" | "Extreme";
export type DraftExitRule =
  | "Protected"
  | "Final Year"
  | "Fewer Exits"
  | "Realistic";
export type PortalIntensity = "Off" | "Standard" | "Wild West";

export interface DynastyRulesConfig {
  // Permanent Rules (Set at creation)
  enableRedshirting: boolean;
  enableConfRealignment: boolean;
  enableFourTierPyramid: boolean; // JuCo + D3 + D2 + D1 active

  // Adjustable Anytime Rules
  difficulty?: "Casual" | "Standard" | "Hardcore";
  enableInjuries: boolean;
  autoRecruit: boolean;
  enableAdFiring: boolean; // Turn AD Expectations / Hot Seat on or off
  portalMode: PortalIntensity; // Turn Transfer Portal off, standard, or chaotic
  enableMysteryRolls: boolean; // Positive/Negative potential & academic events
  recruitingDifficulty: DifficultyLevel;
  gameSimDifficulty: SimDifficulty;
  draftDifficulty: DraftExitRule;
}

export type CriticalMomentType =
  | "OPPONENT_RUN" // Opponent on a 10-0+ run; adjust scheme or pace
  | "FOUL_TROUBLE" // Star starter hits 2 fouls in 1st half or 4 in 2nd half
  | "HOT_HAND" // Starter heating up (16+ pts on 60%+ shooting)
  | "FINAL_POSSESSION" // Under 30s left, 1-possession game
  | "CRUNCH_TIME" // Under 4:00 left in 2nd half, score within 8 pts (Drops into 2D court!)
  | "BLOWOUT_SUBS"; // Up/Down 18+ with <6:00 left; sub bench for confidence/POT boost

export type LivePaceSetting = "Milk Clock" | "Normal" | "Shoot Early";
export type QuickLineupPreset =
  | "Standard Rotation"
  | "Defensive Lock"
  | "3PT Barrage"
  | "Empty Bench (Develop)";

export interface CriticalMomentPrompt {
  id: string;
  type: CriticalMomentType;
  half: 1 | 2;
  secondsRemaining: number;
  homeScore: number;
  awayScore: number;
  headline: string;
  description: string;
  recommendedAction: string;
}

export type PlayCallId =
  | "ISO_STAR"
  | "PICK_AND_ROLL"
  | "KICK_OUT_3"
  | "POUND_PAINT"
  | "TRAP_BALL"
  | "PROTECT_PAINT"
  | "LOCK_STAR";

export interface LiveTacticalState {
  pace: LivePaceSetting;
  offensiveScheme: OffensiveScheme;
  defensiveScheme: DefensiveScheme;
  activePreset: QuickLineupPreset;
  pressActive: boolean;
  intentionalFoul: boolean;
  queuedPlayCall?: PlayCallId | null;
}

export interface LiveTacticalState {
  pace: LivePaceSetting;
  offensiveScheme: OffensiveScheme;
  defensiveScheme: DefensiveScheme;
  activePreset: QuickLineupPreset;
  pressActive: boolean;
  intentionalFoul: boolean;
}
