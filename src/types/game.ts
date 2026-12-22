import type { Team } from "./team";
import type { Player } from "./player";
import type { CriticalMomentPrompt } from "./league";

export interface PlayerBoxLine {
  playerId: string;
  name: string;
  pos: string;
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

export interface TeamBoxStats {
  pts: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  orb: number;
  drb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  possessions: number;
}

export interface PlayByPlayEvent {
  id: string;
  half: 1 | 2 | 3; // 3 = OT
  clock: string;
  teamAbbr: string;
  teamColor: string;
  text: string;
  homeScore: number;
  awayScore: number;
  isHighlight?: boolean;
}

export interface LiveGameSession {
  homeTeam: Team;
  awayTeam: Team;
  homeRoster: Player[];
  awayRoster: Player[];
  userIsHome: boolean;

  half: 1 | 2 | 3;
  secondsRemaining: number; // 1200 = 20:00 per college half
  possession: "home" | "away";
  homeScore: number;
  awayScore: number;

  // On-court 5 player IDs
  homeLineup: string[];
  awayLineup: string[];

  // Momentum & Critical Moment tracking
  opponentRunPoints: number;
  triggeredMoments: string[];
  activePrompt: CriticalMomentPrompt | null;
  isFinished: boolean;

  homeStats: TeamBoxStats;
  awayStats: TeamBoxStats;
  boxScore: Record<string, PlayerBoxLine>;
  playByPlay: PlayByPlayEvent[];
  benchedPlayerIds?: string[];
  userCoachOffense?: number;
  userCoachDefense?: number;
  oppCoachOffense?: number;
  oppCoachDefense?: number;
  homeShootJitter?: number;
  awayShootJitter?: number;
  userTimeoutsLeft?: number;
  oppTimeoutsLeft?: number;
  userPoiseBuffPoss?: number; // Remaining possessions of post-timeout composure boost
  lastPlayOutcome?: {
    label: string;
    detail: string;
    positive: boolean;
  } | null;
}
