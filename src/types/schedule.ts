export interface ScheduledGame {
  id: string;
  gameNumber: number;
  opponentId: string;
  isHome: boolean;
  isConference: boolean;
  played: boolean;
  userScore?: number;
  oppScore?: number;
  gameType?: "NON_CONF" | "BUY_GAME" | "MTE" | "CONFERENCE";
  eventLabel?: string;
}

export interface AdGoal {
  id: string;
  description: string;
  targetValue: number;
  type: "WINS" | "CONF_WINS" | "PRESTIGE_UPSET";
  rewardXp: number;
  completed: boolean;
}
