import type { Team, LeagueTier } from "../types/team";
import type { Player, Position } from "../types/player";
import { generatePlayerForTeam } from "./universeGenerator";
import { assignDivisionsIfNeeded } from "../engine/realignment";

const POSITIONS: Position[] = ["PG", "SG", "SF", "PF", "C"];

export interface PackTeamEntry {
  id?: string;
  name: string;
  abbreviation?: string;
  mascot?: string;
  tier: LeagueTier;
  conferenceId: string;
  prestige?: number;
  primaryColor?: string;
  culture?: Team["culture"];
}

export interface CustomDataPack {
  packName: string;
  author?: string;
  teams: PackTeamEntry[];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function buildUniverseFromPack(
  raw: unknown,
  templateTeam: Team,
):
  | { ok: true; packName: string; teams: Team[]; players: Player[] }
  | { ok: false; error: string } {
  const data = raw as Partial<CustomDataPack>;
  if (!data || !Array.isArray(data.teams) || data.teams.length < 4) {
    return {
      ok: false,
      error: 'JSON must contain a "teams" array with at least 4 schools.',
    };
  }

  const teams: Team[] = [];
  const players: Player[] = [];

  data.teams.forEach((entry, idx) => {
    if (!entry.name || !entry.tier || !entry.conferenceId) return;

    const id =
      entry.id ||
      `pack-${entry.tier.toLowerCase()}-${entry.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`;
    const abbr =
      entry.abbreviation ||
      entry.name
        .replace(/[^A-Za-z ]/g, "")
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 4)
        .toUpperCase();

    const defaultCulture: Team["culture"] =
      entry.tier === "JUCO"
        ? "JuCo_Talent_Pool"
        : entry.tier === "D3"
          ? "D3_Homegrown"
          : "Standard";

    const newTeam: Team = {
      ...templateTeam,
      id,
      name: entry.name,
      abbreviation: abbr || "TEAM",
      mascot: entry.mascot || "Eagles",
      tier: entry.tier,
      conferenceId: entry.conferenceId,
      culture: entry.culture || defaultCulture,
      primaryColor: entry.primaryColor || "#1d4ed8",
      prestige: clamp(entry.prestige ?? 50, 15, 99),
      wins: 0,
      losses: 0,
      confWins: 0,
      confLosses: 0,
      streak: 0,
      division: undefined,
      recentHistory: [],
      quadrants: {
        q1: { w: 0, l: 0 },
        q2: { w: 0, l: 0 },
        q3: { w: 0, l: 0 },
        q4: { w: 0, l: 0 },
      },
    };

    const roster: Player[] = [];
    for (let r = 0; r < 11; r++) {
      const pos = POSITIONS[r % POSITIONS.length];
      const p = generatePlayerForTeam(newTeam, pos, r < 5, r + 1);
      p.teamId = id;
      roster.push(p);
    }

    const top8 = [...roster]
      .sort((a, b) => b.ratings.ovr - a.ratings.ovr)
      .slice(0, 8);
    newTeam.offRating = Math.round(
      top8.reduce((s, p) => s + p.ratings.off, 0) / top8.length,
    );
    newTeam.defRating = Math.round(
      top8.reduce((s, p) => s + p.ratings.def, 0) / top8.length,
    );
    newTeam.power = Math.round((newTeam.offRating + newTeam.defRating) / 2);

    teams.push(newTeam);
    players.push(...roster);
  });

  if (teams.length < 4) {
    return {
      ok: false,
      error:
        "Not enough valid teams found (each needs name, tier, conferenceId).",
    };
  }

  const withDivisions = assignDivisionsIfNeeded(teams).teams;
  return {
    ok: true,
    packName: data.packName || "Custom Data Pack",
    teams: withDivisions,
    players,
  };
}

export function downloadSamplePackJson(currentTeams: Team[]): void {
  const sample: CustomDataPack = {
    packName: "My Custom 4-Tier Pack",
    author: "Coach",
    teams: currentTeams.slice(0, 20).map((t) => ({
      name: t.name,
      abbreviation: t.abbreviation,
      mascot: t.mascot,
      tier: t.tier,
      conferenceId: t.conferenceId,
      prestige: t.prestige,
      primaryColor: t.primaryColor,
      culture: t.culture,
    })),
  };

  const blob = new Blob([JSON.stringify(sample, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sample-data-pack.json";
  a.click();
  URL.revokeObjectURL(url);
}
