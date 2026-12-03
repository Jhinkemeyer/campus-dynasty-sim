import type { Team } from "../types/team";
import type { Player, Position, ClassYear } from "../types/player";
import type { Coach } from "../types/coach";
import { generatePlayerForTeam } from "../data/universeGenerator";

export type RecruitOrigin =
  | "Pipeline"
  | "Regional"
  | "National"
  | "International";

export interface RecruitProspect {
  id: string;
  player: Player;
  source: "HIGH_SCHOOL" | "TRANSFER_PORTAL";
  origin: RecruitOrigin;
  schemeFit: boolean;
  stars: 1 | 2 | 3 | 4 | 5;
  interestPct: number;
  pitchCount: number;
  status: "AVAILABLE" | "COMMITTED" | "DECLINED";
}

const POSITIONS: Position[] = ["PG", "SG", "SF", "PF", "C"];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function getStarRating(ovr: number, pot: number): 1 | 2 | 3 | 4 | 5 {
  const score = ovr * 0.45 + pot * 0.55;
  if (score >= 82) return 5;
  if (score >= 75) return 4;
  if (score >= 67) return 3;
  if (score >= 59) return 2;
  return 1;
}

function rollOrigin(): RecruitOrigin {
  const r = Math.random();
  if (r < 0.28) return "Pipeline";
  if (r < 0.62) return "Regional";
  if (r < 0.88) return "National";
  return "International";
}

function checkSchemeFit(player: Player, team: Team): boolean {
  const scheme = team.offensiveScheme;
  if (scheme === "Pace & Space") return player.ratings.threePt >= 68;
  if (scheme === "Slow Motion / Princeton")
    return player.ratings.iq >= 68 || player.ratings.pass >= 66;
  if (scheme === "Inside-Out")
    return player.ratings.ins >= 68 || player.ratings.reb >= 66;
  if (scheme === "Drive & Kick")
    return player.ratings.hdl >= 66 || player.ratings.ath >= 68;
  return player.ratings.off >= 66;
}

export function generateRecruitingClass(
  targetTeam: Team,
  coach: Coach,
  includePortal: boolean,
): RecruitProspect[] {
  const prospects: RecruitProspect[] = [];
  const stamp = Date.now();

  /* 1. Generate 15 High School Recruits across all 5 positions */
  for (let i = 0; i < 15; i++) {
    const pos = POSITIONS[i % POSITIONS.length];
    const prestigeOffset = i < 3 ? 10 : i < 10 ? 0 : -8;
    const virtualTeam: Team = {
      ...targetTeam,
      prestige: clamp(targetTeam.prestige + prestigeOffset, 15, 99),
    };

    const p = generatePlayerForTeam(virtualTeam, pos, false, 200 + i);
    p.id = `rec-hs-${stamp}-${i}`;
    p.teamId = targetTeam.id;
    p.classYear = "FR";
    p.isRedshirt = false;
    p.hasUsedRedshirt = false;

    const origin = rollOrigin();
    const schemeFit = checkSchemeFit(p, targetTeam);
    const stars = getStarRating(p.ratings.ovr, p.ratings.pot);

    let originBonus = 0;
    if (origin === "Pipeline") originBonus = 11;
    else if (origin === "Regional") originBonus = 4;
    else if (origin === "International")
      originBonus = targetTeam.tier === "D1" ? 4 : -4;

    const fitBonus = schemeFit ? 8 : 0;

    const baseInterest =
      46 +
      (targetTeam.prestige - p.ratings.pot) * 1.4 +
      (coach.recruit - 50) * 0.45 +
      originBonus +
      fitBonus +
      (Math.random() * 16 - 8);

    prospects.push({
      id: p.id,
      player: p,
      source: "HIGH_SCHOOL",
      origin,
      schemeFit,
      stars,
      interestPct: clamp(baseInterest, 10, 92),
      pitchCount: 0,
      status: "AVAILABLE",
    });
  }

  /* 2. Generate 10 Transfer Portal Players (Higher OVR, Upperclassmen) */
  if (includePortal) {
    const portalClasses: ClassYear[] = ["SO", "JR", "JR", "SR"];
    for (let i = 0; i < 10; i++) {
      const pos = POSITIONS[i % POSITIONS.length];
      const prestigeOffset = i < 3 ? 8 : -2;
      const virtualTeam: Team = {
        ...targetTeam,
        prestige: clamp(targetTeam.prestige + prestigeOffset, 15, 99),
      };

      const p = generatePlayerForTeam(virtualTeam, pos, true, 300 + i);
      p.id = `rec-tp-${stamp}-${i}`;
      p.teamId = targetTeam.id;
      p.classYear = portalClasses[i % portalClasses.length];
      p.isRedshirt = false;

      p.ratings.ovr = clamp(p.ratings.ovr + 3, 40, 95);
      p.ratings.iq = clamp(p.ratings.iq + 5, 40, 99);

      const origin = rollOrigin();
      const schemeFit = checkSchemeFit(p, targetTeam);
      const stars = getStarRating(p.ratings.ovr, p.ratings.pot);
      const originBonus =
        origin === "Pipeline" ? 9 : origin === "Regional" ? 3 : 0;
      const fitBonus = schemeFit ? 7 : 0;

      const baseInterest =
        44 +
        (targetTeam.prestige - p.ratings.ovr) * 1.5 +
        (coach.recruit - 50) * 0.5 +
        originBonus +
        fitBonus +
        (Math.random() * 14 - 7);

      prospects.push({
        id: p.id,
        player: p,
        source: "TRANSFER_PORTAL",
        origin,
        schemeFit,
        stars,
        interestPct: clamp(baseInterest, 10, 90),
        pitchCount: 0,
        status: "AVAILABLE",
      });
    }
  }

  return prospects.sort((a, b) => b.player.ratings.pot - a.player.ratings.pot);
}

export function generateWalkOn(
  team: Team,
  pos: Position,
  index: number,
): Player {
  const walkOnTeam: Team = {
    ...team,
    prestige: clamp(team.prestige - 18, 12, 99),
  };
  const p = generatePlayerForTeam(walkOnTeam, pos, false, 400 + index);
  p.id = `walkon-${Date.now()}-${index}`;
  p.teamId = team.id;
  p.classYear = "FR";
  p.targetMinutes = 0;

  // One-time "Diamond in the Rough" walk-on roll (12% chance)
  // Capped below superstar so they can become a rotation/starter piece, never a 95 OVR phenom
  if (Math.random() < 0.12) {
    const potCap = Math.min(78, Math.max(64, team.prestige + 6));
    const potBoost = Math.floor(Math.random() * 6) + 12; // +12 to +17 POT
    p.ratings.pot = clamp(p.ratings.pot + potBoost, p.ratings.ovr + 6, potCap);
    p.hidden.workEthic = clamp(p.hidden.workEthic + 20, 82, 99);
    p.offseasonHistoryLog.push(
      "Walk-On Diamond: Raw gym rat with surprising rotation upside.",
    );
  } else {
    p.ratings.pot = clamp(
      p.ratings.ovr + Math.floor(Math.random() * 5) + 2,
      35,
      65,
    );
    p.offseasonHistoryLog.push("Joined program as a preferred walk-on.");
  }

  return p;
}
