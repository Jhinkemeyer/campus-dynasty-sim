import type { OffensiveScheme, DefensiveScheme } from "../types/team";
import type { PlayCallId } from "../types/league";
import type { TeamBoxStats, PlayerBoxLine } from "../types/game";

export interface SchemeMeta {
  shortLabel: string;
  tagline: string;
  strongAgainst: string[];
  weakAgainst: string[];
}

export const OFFENSIVE_SCHEME_INFO: Record<OffensiveScheme, SchemeMeta> = {
  Balanced: {
    shortLabel: "Balanced",
    tagline: "Even shot mix with no glaring weaknesses.",
    strongAgainst: [],
    weakAgainst: [],
  },
  "Slow Motion / Princeton": {
    shortLabel: "Princeton",
    tagline: "Methodical backdoor cuts & high-IQ ball security.",
    strongAgainst: ["Man-to-Man", "Full-Court Press"],
    weakAgainst: ["1-3-1 Trap", "Havoc Press"],
  },
  "Pace & Space": {
    shortLabel: "Pace & Space",
    tagline: "Fast tempo, heavy 3PT volume & spacing.",
    strongAgainst: ["2-3 Zone", "Pack Line"],
    weakAgainst: ["Switch Everything", "1-3-1 Trap"],
  },
  "Inside-Out": {
    shortLabel: "Inside-Out",
    tagline: "Feeds the paint first to collapse defenses.",
    strongAgainst: ["Switch Everything", "Man-to-Man"],
    weakAgainst: ["Pack Line", "2-3 Zone"],
  },
  "Drive & Kick": {
    shortLabel: "Drive & Kick",
    tagline: "Guards break the paint and spray out to shooters.",
    strongAgainst: ["1-3-1 Trap", "Havoc Press"],
    weakAgainst: ["Pack Line"],
  },
  "Five-Out Motion": {
    shortLabel: "Five-Out",
    tagline: "Pulls all 5 defenders to the arc for wide lanes.",
    strongAgainst: ["Pack Line", "2-3 Zone"],
    weakAgainst: ["Switch Everything", "Box-and-One"],
  },
  "Dribble Drive": {
    shortLabel: "Dribble Drive",
    tagline: "Relentless rim attacks that draw tons of fouls.",
    strongAgainst: ["Man-to-Man", "Havoc Press", "Full-Court Press"],
    weakAgainst: ["2-3 Zone", "Pack Line"],
  },
  "Twin Towers Post": {
    shortLabel: "Twin Towers",
    tagline: "Heavy post scoring & offensive glass dominance.",
    strongAgainst: ["Switch Everything", "Man-to-Man"],
    weakAgainst: ["1-3-1 Trap", "Box-and-One", "Havoc Press"],
  },
};

export const DEFENSIVE_SCHEME_INFO: Record<DefensiveScheme, SchemeMeta> = {
  "Man-to-Man": {
    shortLabel: "Man-to-Man",
    tagline: "Solid fundamental coverage relying on roster talent.",
    strongAgainst: [],
    weakAgainst: [
      "Dribble Drive",
      "Twin Towers Post",
      "Slow Motion / Princeton",
    ],
  },
  "Pack Line": {
    shortLabel: "Pack Line",
    tagline: "Clamps the paint and cuts off drives.",
    strongAgainst: ["Inside-Out", "Dribble Drive", "Drive & Kick"],
    weakAgainst: ["Pace & Space", "Five-Out Motion"],
  },
  "2-3 Zone": {
    shortLabel: "2-3 Zone",
    tagline: "Protects the rim; invites contested 3-pointers.",
    strongAgainst: ["Inside-Out", "Dribble Drive"],
    weakAgainst: ["Pace & Space", "Five-Out Motion"],
  },
  "Box-and-One": {
    shortLabel: "Box-and-One",
    tagline: "Smothers the opposing star scorer.",
    strongAgainst: ["Five-Out Motion", "Twin Towers Post"],
    weakAgainst: ["Balanced", "Drive & Kick"],
  },
  "Full-Court Press": {
    shortLabel: "Full Press",
    tagline: "Speeds the game up and creates turnovers.",
    strongAgainst: ["Twin Towers Post"],
    weakAgainst: ["Slow Motion / Princeton", "Dribble Drive"],
  },
  "1-3-1 Trap": {
    shortLabel: "1-3-1 Trap",
    tagline: "Aggressive wing traps disrupt slow sets & post entries.",
    strongAgainst: [
      "Slow Motion / Princeton",
      "Twin Towers Post",
      "Pace & Space",
    ],
    weakAgainst: ["Drive & Kick"],
  },
  "Switch Everything": {
    shortLabel: "Switch All",
    tagline: "Kills perimeter motion & forces iso mismatches.",
    strongAgainst: ["Five-Out Motion", "Pace & Space"],
    weakAgainst: ["Twin Towers Post", "Inside-Out"],
  },
  "Havoc Press": {
    shortLabel: "Havoc Press",
    tagline: "Max chaos & steals, but risks fouls and easy dunks.",
    strongAgainst: ["Slow Motion / Princeton", "Twin Towers Post"],
    weakAgainst: ["Dribble Drive", "Drive & Kick"],
  },
};

export interface SchemeMatchupEffect {
  fgDelta: number;
  tovDelta: number;
  threePtWeightDelta: number;
  insWeightDelta: number;
  foulDelta: number;
  orbDelta: number;
  edge: "ADV" | "EVEN" | "DISADV";
  label: string;
}

/**
 * Resolves Rock-Paper-Scissors interaction between active Offensive and Defensive schemes.
 * Modifiers are intentionally bounded (~±4% FG%, ±3% TOV) so roster talent still matters.
 */
export function getSchemeMatchup(
  off: OffensiveScheme,
  def: DefensiveScheme,
): SchemeMatchupEffect {
  let fgDelta = 0;
  let tovDelta = 0;
  let threePtWeightDelta = 0;
  let insWeightDelta = 0;
  let foulDelta = 0;
  let orbDelta = 0;
  let label = "Even matchup";

  // Baseline offensive tendencies
  if (off === "Pace & Space") threePtWeightDelta += 0.35;
  if (off === "Five-Out Motion") {
    threePtWeightDelta += 0.4;
    insWeightDelta -= 0.1;
  }
  if (off === "Inside-Out") insWeightDelta += 0.25;
  if (off === "Drive & Kick") {
    insWeightDelta += 0.2;
    threePtWeightDelta += 0.18;
  }
  if (off === "Dribble Drive") {
    insWeightDelta += 0.35;
    foulDelta += 0.05;
  }
  if (off === "Twin Towers Post") {
    insWeightDelta += 0.5;
    threePtWeightDelta -= 0.35;
    orbDelta += 0.06;
  }

  // Baseline defensive tendencies
  if (def === "2-3 Zone") {
    threePtWeightDelta += 0.22;
    insWeightDelta -= 0.18;
    orbDelta += 0.03; // Slightly harder to block out in zone
  }
  if (def === "Pack Line") {
    insWeightDelta -= 0.15;
    threePtWeightDelta += 0.12;
  }
  if (def === "Full-Court Press") {
    tovDelta += 0.035;
    foulDelta += 0.025;
  }
  if (def === "1-3-1 Trap") {
    tovDelta += 0.04;
    threePtWeightDelta += 0.16;
    orbDelta += 0.03;
  }
  if (def === "Havoc Press") {
    tovDelta += 0.06;
    foulDelta += 0.045;
  }

  // Rock-paper-scissors counters
  const offMeta = OFFENSIVE_SCHEME_INFO[off];
  const defMeta = DEFENSIVE_SCHEME_INFO[def];

  if (offMeta.strongAgainst.includes(def)) {
    fgDelta += 0.038;
    tovDelta -= 0.015;
    label = `${offMeta.shortLabel} exploits ${defMeta.shortLabel}`;
  } else if (defMeta.strongAgainst.includes(off)) {
    fgDelta -= 0.038;
    tovDelta += 0.02;
    label = `${defMeta.shortLabel} disrupts ${offMeta.shortLabel}`;
  }

  // Specific secondary flavor interactions
  if (off === "Twin Towers Post" && def === "Switch Everything") {
    fgDelta += 0.018;
    orbDelta += 0.04;
    label = "Twin Towers feasts on switches inside";
  } else if (off === "Dribble Drive" && def === "Havoc Press") {
    fgDelta += 0.022;
    foulDelta += 0.035;
    label = "Dribble Drive slices past Havoc Press";
  } else if (off === "Five-Out Motion" && def === "Switch Everything") {
    fgDelta -= 0.015;
    label = "Switch All glues Five-Out shooters";
  }

  const edge: SchemeMatchupEffect["edge"] =
    fgDelta >= 0.02 ? "ADV" : fgDelta <= -0.02 ? "DISADV" : "EVEN";

  return {
    fgDelta,
    tovDelta,
    threePtWeightDelta,
    insWeightDelta,
    foulDelta,
    orbDelta,
    edge,
    label,
  };
}

export interface PlayCallDef {
  id: PlayCallId;
  side: "OFF" | "DEF";
  label: string;
  shortDesc: string;
}

export const PLAY_CALLS: PlayCallDef[] = [
  {
    id: "ISO_STAR",
    side: "OFF",
    label: "Iso Star",
    shortDesc: "Clear out for top scorer (+safety, watch Box-and-One).",
  },
  {
    id: "PICK_AND_ROLL",
    side: "OFF",
    label: "Pick & Roll",
    shortDesc: "Ball-screen rim pressure (+foul/ast, weak vs Switch All).",
  },
  {
    id: "KICK_OUT_3",
    side: "OFF",
    label: "Kick-Out 3",
    shortDesc: "Force a triple (+huge vs Zone/Pack Line, high variance).",
  },
  {
    id: "POUND_PAINT",
    side: "OFF",
    label: "Pound Paint",
    shortDesc: "Feed the low block (+FTs/ORB, weak vs Pack Line).",
  },
  {
    id: "TRAP_BALL",
    side: "DEF",
    label: "Trap Ball",
    shortDesc: "Blitz handler (+steals, risks open look or foul).",
  },
  {
    id: "PROTECT_PAINT",
    side: "DEF",
    label: "Protect Paint",
    shortDesc: "Wall the rim (-inside FG%, yields 3PT attempt).",
  },
  {
    id: "LOCK_STAR",
    side: "DEF",
    label: "Deny Star",
    shortDesc: "Force their role players to beat you.",
  },
];

export interface AdvancedTeamMetrics {
  offRtg: string;
  defRtg: string;
  netRtg: string;
  efgPct: string;
  tsPct: string;
  tovPct: string;
  threeRate: string;
  ftRate: string;
  orbPct: string;
  astPct: string;
}

export function computeAdvancedTeamStats(
  team: TeamBoxStats,
  opp: TeamBoxStats,
): AdvancedTeamMetrics {
  const poss = Math.max(1, team.possessions);
  const oppPoss = Math.max(1, opp.possessions);
  const fga = Math.max(1, team.fga);
  const fgm = Math.max(1, team.fgm);

  const offRtg = (team.pts / poss) * 100;
  const defRtg = (opp.pts / oppPoss) * 100;
  const netRtg = offRtg - defRtg;

  const efg = ((team.fgm + 0.5 * team.tpm) / fga) * 100;
  const ts = (team.pts / Math.max(1, 2 * (team.fga + 0.44 * team.fta))) * 100;
  const tovPct =
    (team.tov / Math.max(1, team.fga + 0.44 * team.fta + team.tov)) * 100;
  const threeRate = (team.tpa / fga) * 100;
  const ftRate = (team.fta / fga) * 100;
  const orbPct = (team.orb / Math.max(1, team.orb + opp.drb)) * 100;
  const astPct = (team.ast / fgm) * 100;

  return {
    offRtg: offRtg.toFixed(1),
    defRtg: defRtg.toFixed(1),
    netRtg: `${netRtg >= 0 ? "+" : ""}${netRtg.toFixed(1)}`,
    efgPct: `${efg.toFixed(1)}%`,
    tsPct: `${ts.toFixed(1)}%`,
    tovPct: `${tovPct.toFixed(1)}%`,
    threeRate: `${threeRate.toFixed(1)}%`,
    ftRate: `${ftRate.toFixed(1)}%`,
    orbPct: `${orbPct.toFixed(1)}%`,
    astPct: `${astPct.toFixed(1)}%`,
  };
}

/**
 * Hollinger Game Score for picking Game MVP and grading performances.
 */
export function calcGameScore(line: PlayerBoxLine): number {
  return Number(
    (
      line.pts +
      0.4 * line.fgm -
      0.7 * line.fga -
      0.4 * (line.fta - line.ftm) +
      0.7 * line.orb +
      0.3 * line.drb +
      line.stl +
      0.7 * line.ast +
      0.7 * line.blk -
      0.4 * line.pf -
      line.tov
    ).toFixed(1),
  );
}
