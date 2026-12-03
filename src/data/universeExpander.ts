import type { Team, LeagueTier } from "../types/team";
import type { Player, Position } from "../types/player";
import { generatePlayerForTeam } from "./universeGenerator";
import { assignDivisionsIfNeeded } from "../engine/realignment";

const POSITIONS: Position[] = ["PG", "SG", "SF", "PF", "C"];

interface ConferenceBlueprint {
  tier: LeagueTier;
  conferenceId: string;
  targetSize: number;
  basePrestige: number;
  culture?: Team["culture"];
}

const MASTER_CONFERENCES: ConferenceBlueprint[] = [
  // D1 Power (14-team conferences auto-split into North/South divisions)
  { tier: "D1", conferenceId: "ACC", targetSize: 14, basePrestige: 80 },
  { tier: "D1", conferenceId: "Big Ten", targetSize: 14, basePrestige: 81 },
  { tier: "D1", conferenceId: "Big 12", targetSize: 14, basePrestige: 82 },
  { tier: "D1", conferenceId: "SEC", targetSize: 14, basePrestige: 81 },
  { tier: "D1", conferenceId: "Big East", targetSize: 11, basePrestige: 79 },

  // D1 High-Mid
  { tier: "D1", conferenceId: "A-10", targetSize: 12, basePrestige: 68 },
  { tier: "D1", conferenceId: "MWC", targetSize: 11, basePrestige: 69 },
  { tier: "D1", conferenceId: "WCC", targetSize: 10, basePrestige: 66 },
  { tier: "D1", conferenceId: "AAC", targetSize: 12, basePrestige: 67 },

  // D1 Mid-Major
  { tier: "D1", conferenceId: "MVC", targetSize: 12, basePrestige: 60 },
  { tier: "D1", conferenceId: "SoCon", targetSize: 10, basePrestige: 56 },
  {
    tier: "D1",
    conferenceId: "Ivy",
    targetSize: 8,
    basePrestige: 58,
    culture: "Academic_Elite",
  },
  { tier: "D1", conferenceId: "MAC", targetSize: 12, basePrestige: 55 },
  { tier: "D1", conferenceId: "Sun Belt", targetSize: 12, basePrestige: 56 },
  { tier: "D1", conferenceId: "C-USA", targetSize: 10, basePrestige: 55 },
  { tier: "D1", conferenceId: "CAA", targetSize: 12, basePrestige: 54 },
  { tier: "D1", conferenceId: "WAC", targetSize: 10, basePrestige: 54 },
  { tier: "D1", conferenceId: "Big West", targetSize: 10, basePrestige: 55 },

  // D1 Low-Major
  { tier: "D1", conferenceId: "Summit", targetSize: 10, basePrestige: 48 },
  { tier: "D1", conferenceId: "Horizon", targetSize: 10, basePrestige: 49 },
  {
    tier: "D1",
    conferenceId: "Patriot",
    targetSize: 10,
    basePrestige: 46,
    culture: "Academic_Elite",
  },
  { tier: "D1", conferenceId: "NEC", targetSize: 10, basePrestige: 42 },

  // D2 Conferences
  { tier: "D2", conferenceId: "NSIC", targetSize: 12, basePrestige: 48 },
  { tier: "D2", conferenceId: "RMAC", targetSize: 12, basePrestige: 46 },
  { tier: "D2", conferenceId: "GLIAC", targetSize: 10, basePrestige: 47 },
  { tier: "D2", conferenceId: "MIAA", targetSize: 10, basePrestige: 50 },
  { tier: "D2", conferenceId: "GSC", targetSize: 10, basePrestige: 46 },
  { tier: "D2", conferenceId: "PSAC", targetSize: 10, basePrestige: 45 },

  // D3 Conferences
  {
    tier: "D3",
    conferenceId: "MIAC",
    targetSize: 10,
    basePrestige: 42,
    culture: "D3_Homegrown",
  },
  {
    tier: "D3",
    conferenceId: "WIAC",
    targetSize: 10,
    basePrestige: 46,
    culture: "D3_Homegrown",
  },
  {
    tier: "D3",
    conferenceId: "UAA",
    targetSize: 10,
    basePrestige: 45,
    culture: "Academic_Elite",
  },
  {
    tier: "D3",
    conferenceId: "NESCAC",
    targetSize: 10,
    basePrestige: 44,
    culture: "Academic_Elite",
  },
  {
    tier: "D3",
    conferenceId: "OAC",
    targetSize: 10,
    basePrestige: 43,
    culture: "D3_Homegrown",
  },
  {
    tier: "D3",
    conferenceId: "Centennial",
    targetSize: 10,
    basePrestige: 41,
    culture: "D3_Homegrown",
  },

  // JuCo Conferences
  {
    tier: "JUCO",
    conferenceId: "KJCCC",
    targetSize: 10,
    basePrestige: 42,
    culture: "JuCo_Talent_Pool",
  },
  {
    tier: "JUCO",
    conferenceId: "ICCAC",
    targetSize: 10,
    basePrestige: 40,
    culture: "JuCo_Talent_Pool",
  },
  {
    tier: "JUCO",
    conferenceId: "Region 16",
    targetSize: 10,
    basePrestige: 39,
    culture: "JuCo_Talent_Pool",
  },
  {
    tier: "JUCO",
    conferenceId: "Panhandle",
    targetSize: 10,
    basePrestige: 44,
    culture: "JuCo_Talent_Pool",
  },
];

const REGION_WORDS = [
  "Northern",
  "Southern",
  "Eastern",
  "Western",
  "Central",
  "Midwest",
  "Pacific",
  "Atlantic",
  "Mountain",
  "Valley",
  "Metro",
  "Tri-State",
  "Coastal",
  "Heartland",
  "Great Lakes",
  "Piedmont",
  "Cascadia",
  "Prairie",
  "Summit",
  "River",
  "Bay",
  "Harbor",
  "Highland",
  "Canyon",
  "Redwood",
  "Blue Ridge",
  "Timber",
  "Dakota",
  "Appalachian",
  "Ozark",
  "Sierra",
  "Chesapeake",
  "Hudson",
  "Potomac",
  "Shenandoah",
  "Allegheny",
  "Cumberland",
  "Pecos",
  "Brazos",
  "Wabash",
  "Mohawk",
  "Champlain",
  "Kennebec",
  "Willamette",
  "Yakima",
  "Flathead",
  "Bighorn",
  "Sangre",
  "mesa",
  "Ironwood",
];

const SCHOOL_TYPES = [
  "State",
  "Tech",
  "College",
  "University",
  "A&M",
  "Poly",
  "Christian",
  "Methodist",
  "Lutheran",
  "Southern",
];

const JUCO_TYPES = ["CC", "Junior College", "Tech CC", "State CC"];

const MASCOTS = [
  "Eagles",
  "Wolves",
  "Falcons",
  "Bears",
  "Lions",
  "Tigers",
  "Panthers",
  "Hawks",
  "Mustangs",
  "Broncos",
  "Cougars",
  "Wildcats",
  "Bulldogs",
  "Rams",
  "Stags",
  "Pioneers",
  "Titans",
  "Spartans",
  "Knights",
  "Raiders",
  "Ospreys",
  "Timberwolves",
  "Coyotes",
  "Bison",
  "Raptors",
  "Griffins",
  "Monarchs",
  "Vikings",
  "Trojans",
  "Comets",
  "Chargers",
  "Thunder",
];

const COLORS = [
  "#1d4ed8",
  "#b91c1c",
  "#047857",
  "#6d28d9",
  "#c2410c",
  "#0f766e",
  "#4338ca",
  "#be123c",
  "#15803d",
  "#a16207",
  "#1e3a8a",
  "#7c2d12",
  "#3730a3",
  "#065f46",
  "#9f1239",
  "#0369a1",
  "#9a3412",
  "#4d7c0f",
  "#581c87",
  "#334155",
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function makeUniqueName(
  tier: LeagueTier,
  usedNames: Set<string>,
  cursorObj: { idx: number },
): { name: string; abbr: string } {
  const suffixes = tier === "JUCO" ? JUCO_TYPES : SCHOOL_TYPES;

  for (let attempt = 0; attempt < 1000; attempt++) {
    const i = cursorObj.idx++;
    const rawPrefix = REGION_WORDS[i % REGION_WORDS.length];
    const prefix = rawPrefix.charAt(0).toUpperCase() + rawPrefix.slice(1);
    const suffix =
      suffixes[Math.floor(i / REGION_WORDS.length) % suffixes.length];
    const candidate = `${prefix} ${suffix}`;

    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      const abbr = (
        prefix.replace(/\s+/g, "").slice(0, 2) +
        suffix.replace(/[^A-Za-z]/g, "").slice(0, 2)
      ).toUpperCase();
      return { name: candidate, abbr };
    }
  }

  const fallback = `Regional ${tier} ${cursorObj.idx++}`;
  usedNames.add(fallback);
  return { name: fallback, abbr: `R${cursorObj.idx % 99}` };
}

export function expandUniverse(
  baseTeams: Team[],
  basePlayers: Player[],
): { teams: Team[]; players: Player[] } {
  const teams = [...baseTeams];
  const players = [...basePlayers];
  const usedNames = new Set(teams.map((t) => t.name));
  const cursorObj = { idx: 0 };

  // Build lookup of fallback template team per tier
  const tierTemplates = new Map<LeagueTier, Team>();
  baseTeams.forEach((t) => {
    if (!tierTemplates.has(t.tier)) tierTemplates.set(t.tier, t);
  });
  const globalFallback = baseTeams[0];

  // Merge any extra conferences already in baseTeams that aren't in MASTER_CONFERENCES
  const blueprints: ConferenceBlueprint[] = [...MASTER_CONFERENCES];
  const knownKeys = new Set(
    blueprints.map((b) => `${b.tier}::${b.conferenceId}`),
  );

  baseTeams.forEach((t) => {
    const key = `${t.tier}::${t.conferenceId}`;
    if (!knownKeys.has(key)) {
      knownKeys.add(key);
      blueprints.push({
        tier: t.tier,
        conferenceId: t.conferenceId,
        targetSize: 10,
        basePrestige: t.prestige,
        culture: t.culture,
      });
    }
  });

  // Fill every conference in the blueprint up to its targetSize
  blueprints.forEach((bp) => {
    const existing = teams.filter(
      (t) => t.tier === bp.tier && t.conferenceId === bp.conferenceId,
    );
    const needed = Math.max(0, bp.targetSize - existing.length);
    if (needed === 0) return;

    const template =
      existing[0] || tierTemplates.get(bp.tier) || globalFallback;
    if (!template) return;

    for (let i = 0; i < needed; i++) {
      const { name, abbr } = makeUniqueName(bp.tier, usedNames, cursorObj);
      const mascot = MASCOTS[(cursorObj.idx * 3 + i) % MASCOTS.length];
      const color = COLORS[(cursorObj.idx + i) % COLORS.length];
      const id = `exp-${bp.tier.toLowerCase()}-${bp.conferenceId.toLowerCase().replace(/[^a-z0-9]+/g, "")}-${i}-${cursorObj.idx}`;
      const prestige = clamp(
        bp.basePrestige + Math.floor(Math.random() * 15) - 7,
        20,
        92,
      );

      const newTeam: Team = {
        ...template,
        id,
        name,
        abbreviation: abbr,
        mascot,
        tier: bp.tier,
        conferenceId: bp.conferenceId,
        culture:
          bp.culture ||
          (bp.tier === "JUCO"
            ? "JuCo_Talent_Pool"
            : bp.tier === "D3"
              ? "D3_Homegrown"
              : "Standard"),
        primaryColor: color,
        prestige,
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

      const newRoster: Player[] = [];
      for (let r = 0; r < 11; r++) {
        const pos = POSITIONS[r % POSITIONS.length];
        const p = generatePlayerForTeam(newTeam, pos, r < 5, r + 1);
        p.teamId = id;
        newRoster.push(p);
      }

      const top8 = [...newRoster]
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
      players.push(...newRoster);
    }
  });

  // Immediately assign North/South divisions to any 14+ team conferences
  const withDivisions = assignDivisionsIfNeeded(teams).teams;

  return { teams: withDivisions, players };
}
