import type { LeagueTier, OffensiveScheme, DefensiveScheme } from "./team";

export type CoachMasteryBadge =
  | "Diamond_Polisher" // Increases positive Mystery POT roll chance by +12%
  | "Positional_Guru" // Reduces out-of-position fluidity penalties by 50%
  | "Giant_Killer" // +5 team IQ and shooting boost vs opponents with +15 higher Prestige
  | "Portal_Shark" // +20% interest boost when recruiting JuCo & Transfer Portal players
  | "Mentor_Discipline"; // Slashes JuCo/underclassman negative academic/focus roll chance in half

export type FocusCampId =
  | "SHOOTING_CLINIC"
  | "DEFENSIVE_BOOTCAMP"
  | "CONDITIONING_LAB"
  | "PORTAL_BLITZ";

export interface AssistantStaff {
  offCoord: number; // 0-3 stars
  defCoord: number; // 0-3 stars
  recruitingAce: number; // 0-3 stars
}

export interface CoachAvatar {
  skinTone: string;
  hairStyle: "Short" | "Buzz" | "Parted" | "Bald" | "Curly";
  facialHair: "None" | "Stubble" | "Beard" | "Mustache" | "Goatee";
  glasses: "None" | "Round" | "Square";
  hairColor: string;
  suitColor: string;
}

export interface CoachSeasonHistory {
  year: number;
  teamId: string;
  teamName: string;
  tier: LeagueTier;
  prestigeAtEnd: number;
  wins: number;
  losses: number;
  confWins: number;
  confLosses: number;
  postseasonResult: string; // e.g., "Missed", "NIT R1", "D3 Elite 8", "NCAA Sweet 16", "National Champ"
  conferenceId?: string;
  wonConfTitle?: boolean;
  wonNatlTitle?: boolean;
  drafteesCount?: number;
}

export interface RetiredCoachRecord {
  id: string;
  name: string;
  generation: number;
  retiredYear: number;
  seasons: number;
  wins: number;
  losses: number;
  championships: number;
  hofScore: number;
  hofTier: string;
  inducted: boolean;
  primaryTeam: string;
}

export interface Coach {
  id: string;
  firstName: string;
  lastName: string;
  age: number;
  almaMater: string;
  currentTeamId: string;
  prestige: number;
  xpPoints: number;

  // Core 4 Attributes (Start at 40-60 depending on Starting Experience)
  offense: number;
  defense: number;
  recruit: number;
  develop: number;

  preferredOffense: OffensiveScheme;
  preferredDefense: DefensiveScheme;
  avatar: CoachAvatar;
  badges: CoachMasteryBadge[];
  badgeTiers?: Partial<Record<CoachMasteryBadge, 1 | 2 | 3>>; // 1=Bronze, 2=Silver, 3=Gold
  activeFocusCamp?: FocusCampId | null;
  assistantStaff?: AssistantStaff;
  nilWarChestPts?: number; // Extra recruiting points bought with Booster Funds for next class

  // Career Totals (Matching "My Dynasty" screen)
  careerWins: number;
  careerLosses: number;
  confWins: number;
  confLosses: number;
  confTourneyWins: number;
  confTourneyLosses: number;
  ncaaTourneyWins: number;
  ncaaTourneyLosses: number;
  tournamentsMade: number;
  finalFours: number;
  championships: number;
  playersDrafted: number;
  proAlumni?: number;
  confRegTitles?: number;
  confTourneyTitles?: number;
  nitTitles?: number;
  nbaLotteryPicks?: number;
  nbaDraftees?: number; // Non-lottery NBA picks
  gLeagueAlumni?: number;
  euroLeagueAlumni?: number;
  otherProAlumni?: number;
  jobSecurity?: number; // 0-100; <= 0 triggers firing when AD Firing is enabled
  rivalTeamId?: string;
  pendingBuyGameId?: string;
  programFunds?: number; // Earned from Buy Games & wins (also powers Phase 16 facilities)
  secretAwards?: string[];
  generation?: number;
  lineageNote?: string;
  retiredLegends?: RetiredCoachRecord[];
  hallOfFamers: number;
  natlCoachOfYear: number;
  confCoachOfYear: number;
  history: CoachSeasonHistory[];
}
