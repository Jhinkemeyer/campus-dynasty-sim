import type { Team, LeagueTier } from "../types/team";

/**
 * Dynamically computes average strength (power + prestige) for every conference in a tier.
 */
export function computeConferenceStrength(
  teams: Team[],
  tier: LeagueTier,
): Map<string, number> {
  const sums = new Map<string, { total: number; count: number }>();

  for (const t of teams) {
    if (t.tier !== tier) continue;
    const entry = sums.get(t.conferenceId) || { total: 0, count: 0 };
    entry.total += t.power * 0.6 + t.prestige * 0.4;
    entry.count += 1;
    sums.set(t.conferenceId, entry);
  }

  const avgMap = new Map<string, number>();
  sums.forEach((val, key) => {
    avgMap.set(key, val.total / Math.max(1, val.count));
  });
  return avgMap;
}

/**
 * Unified NET / Resume score used for AP Top 25 Polls and Tournament Selection.
 */
export function getResumeScore(
  t: Team,
  confStrengthMap?: Map<string, number>,
): number {
  const gp = t.wins + t.losses;
  const winPct = gp > 0 ? t.wins / gp : 0.5;
  const confStr = confStrengthMap?.get(t.conferenceId) ?? 55;

  // Blend preseason expectations with actual on-court resume as games are played
  const seasonWeight = Math.min(1, gp / 12);

  // Preseason baseline: Power + Prestige + Conference pedigree
  const preseasonScore =
    t.power * 0.55 + t.prestige * 0.3 + confStr * 0.15;

  // Quadrant resume bonus/penalty
  const q = t.quadrants;
  const quadBonus = q
    ? q.q1.w * 4.0 +
      q.q2.w * 2.0 +
      q.q3.w * 0.5 -
      q.q3.l * 1.5 -
      q.q4.l * 3.5
    : 0;

  // Schedule strength: blend explicit SOS (when populated) with dynamic conference strength
  const sosBonus =
    (confStr - 55) * 0.45 + (t.sos > 0 ? (t.sos - 0.5) * 28 : 0);

  // Season resume: win %, raw wins/losses, schedule strength, quadrants, prestige anchor
  const seasonScore =
    winPct * 88 +
    t.wins * 1.15 -
    t.losses * 2.1 +
    t.power * 0.35 +
    t.prestige * 0.18 +
    sosBonus +
    quadBonus;

  const streakBonus =
    t.streak > 0
      ? Math.min(3.5, t.streak * 0.45)
      : Math.max(-3.5, t.streak * 0.45);

  return (
    preseasonScore * (1 - seasonWeight * 0.72) +
    seasonScore * (seasonWeight * 0.72) +
    streakBonus
  );
}

/**
 * Returns all teams in a tier sorted from #1 to last by Resume/NET score.
 */
export function getRankedTierTeams(teams: Team[], tier: LeagueTier): Team[] {
  const confStrength = computeConferenceStrength(teams, tier);
  return teams
    .filter((t) => t.tier === tier)
    .sort(
      (a, b) =>
        getResumeScore(b, confStrength) - getResumeScore(a, confStrength),
    );
}

/**
 * Returns a Map of teamId -> Top 25 rank (1..25) for a given tier.
 */
export function getTop25Map(
  teams: Team[],
  tier: LeagueTier,
): Map<string, number> {
  const ranked = getRankedTierTeams(teams, tier).slice(0, 25);
  const map = new Map<string, number>();
  ranked.forEach((t, idx) => map.set(t.id, idx + 1));
  return map;
}