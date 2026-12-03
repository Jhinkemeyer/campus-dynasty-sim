export type Position = "PG" | "SG" | "SF" | "PF" | "C";

export type ClassYear = "FR" | "SO" | "JR" | "SR";

export type PlayerArchetype =
  // Guard Archetypes
  | "Floor General"
  | "Drive PG"
  | "3&D Guard"
  | "Combo Scorer"
  | "Perimeter Sniper"
  | "Mid-Range Threat"
  // Wing Archetypes
  | "Point Forward"
  | "3&D Wing"
  | "Up-Tempo Slasher"
  | "Lockdown Defender"
  // Big Archetypes
  | "High-Post Hub"
  | "Stretch Big"
  | "Rim Runner"
  | "Back-to-Basket Post";

export interface PlayerRatings {
  // Summary Ratings (1-99)
  ovr: number; // Calculated for natural position
  pot: number; // Visible Potential ceiling
  off: number; // Composite Offensive rating
  def: number; // Composite Defensive rating

  // Scoring Breakdown (Composite shown as SHT in compact view)
  sht: number; // Weighted composite of ins, mid, threePt
  ins: number; // Inside / Finishing / Post
  mid: number; // Mid-range / Floaters / Pull-ups
  threePt: number; // 3-Point shooting
  ft: number; // Free Throw %

  // Core Skills (Matching Roster Details table)
  hdl: number; // Ball Handling
  pass: number; // Passing / Vision
  reb: number; // Rebounding
  perD: number; // Perimeter Defense
  intD: number; // Interior Defense
  stl: number; // Steals
  blk: number; // Blocks

  // Physical & Mental (Impacts schemes, press, and hidden rolls)
  ath: number; // Athleticism / Speed
  iq: number; // Basketball IQ / Scheme execution
  con: number; // Conditioning / Stamina
}

export interface HiddenTraits {
  workEthic: number; // 1-99 (Boosts D3/Military breakthrough rolls)
  discipline: number; // 1-99 (Low values risk JuCo/off-court academic setbacks)
  loyalty: number; // 1-99 (Impacts Transfer Portal entry risk)
  clutch: number; // 1-99 (Impacts Critical Moments performance)
  battleTested?: boolean; // Earned by surviving 2 years of JuCo
}

export interface PlayerSeasonStats {
  gp: number;
  gs: number;
  min: number;
  pts: number;
  reb: number;
  orb: number;
  drb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
}

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  jerseyNumber: number;
  teamId: string | null; // null if High School recruit or in Transfer Portal
  naturalPos: Position;
  assignedSlot: Position;
  isStarter?: boolean; // Where the coach slots them (for Positional Fluidity)
  heightInches: number; // e.g., 74 = 6'2", 80 = 6'8"
  classYear: ClassYear;
  isRedshirt: boolean; // Sitting this season to bank a year
  hasUsedRedshirt: boolean;
  archetype: PlayerArchetype;
  hometownState: string;
  stars: 1 | 2 | 3 | 4 | 5;
  ratings: PlayerRatings;
  hidden: HiddenTraits;
  targetMinutes: number; // 0-40 rotation slider
  usageWeight: 1 | 2 | 3 | 4 | 5; // 1 = Low/Role Player, 5 = Primary Go-To Option
  happiness: number; // 0-100 (Determines Transfer Portal behavior)
  injuryGamesRemaining: number;
  seasonStats: PlayerSeasonStats;
  offseasonHistoryLog: string[]; // Tracks mystery rolls ("Hit a growth spurt +2 POT", etc.)
}
