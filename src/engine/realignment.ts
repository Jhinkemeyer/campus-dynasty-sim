import type { Team, LeagueTier } from "../types/team";
import { getConferenceRank } from "../data/conferenceTiers";

export interface ProgramResume {
  seasons: number;
  avgWinPct: number;
  tourneyApps: number;
  championships: number;
  score: number;
}

export function evaluateProgramResume(
  team: Team,
  windowYears = 5,
): ProgramResume {
  const history = (team.recentHistory || []).slice(0, windowYears);
  if (history.length === 0) {
    return {
      seasons: 0,
      avgWinPct: 0.5,
      tourneyApps: 0,
      championships: 0,
      score: 50,
    };
  }

  let totalWins = 0;
  let totalGames = 0;
  let tourneyApps = 0;
  let championships = 0;

  history.forEach((h) => {
    totalWins += h.wins;
    totalGames += Math.max(1, h.wins + h.losses);
    if (h.madeTournament) tourneyApps += 1;
    if (h.wonChampionship) championships += 1;
  });

  const avgWinPct = totalWins / Math.max(1, totalGames);

  // Tournament appearances carry the heaviest weight, plus championships, win %, and prestige
  const score =
    tourneyApps * 14 +
    championships * 12 +
    avgWinPct * 30 +
    team.prestige * 0.35;

  return {
    seasons: history.length,
    avgWinPct,
    tourneyApps,
    championships,
    score: Math.round(score * 10) / 10,
  };
}

export function assignDivisionsIfNeeded(teams: Team[]): {
  teams: Team[];
  divisionEvents: string[];
} {
  const divisionEvents: string[] = [];
  const byConf = new Map<string, Team[]>();

  teams.forEach((t) => {
    const key = `${t.tier}::${t.conferenceId}`;
    const list = byConf.get(key) || [];
    list.push(t);
    byConf.set(key, list);
  });

  const divisionMap = new Map<string, "North" | "South" | undefined>();

  byConf.forEach((members) => {
    const hadDivisions = members.some((m) => m.division);
    if (members.length >= 14) {
      const sorted = [...members].sort((a, b) => a.name.localeCompare(b.name));
      const half = Math.ceil(sorted.length / 2);
      sorted.forEach((t, idx) => {
        divisionMap.set(t.id, idx < half ? "North" : "South");
      });
      if (!hadDivisions) {
        divisionEvents.push(
          `${members[0].conferenceId} (${members[0].tier}) expanded to ${members.length} teams and split into North & South divisions!`,
        );
      }
    } else {
      members.forEach((t) => divisionMap.set(t.id, undefined));
      if (hadDivisions) {
        divisionEvents.push(
          `${members[0].conferenceId} (${members[0].tier}) dissolved its divisions.`,
        );
      }
    }
  });

  const updated = teams.map((t) => ({
    ...t,
    division: divisionMap.get(t.id),
  }));

  return { teams: updated, divisionEvents };
}

export function runConferenceRealignment(
  teams: Team[],
  seasonYear: number,
  enabled: boolean,
): { teams: Team[]; realignmentLog: string[] } {
  if (!enabled) {
    return { teams, realignmentLog: [] };
  }

  const realignmentLog: string[] = [];
  let updated = [...teams];

  const tiers = Array.from(new Set(updated.map((t) => t.tier)));

  tiers.forEach((tier) => {
    const tierTeams = updated.filter((t) => t.tier === tier);
    const confNames = Array.from(new Set(tierTeams.map((t) => t.conferenceId)));
    if (confNames.length < 2) return;

    // Sort conferences by official Tier Rank first, then by average prestige
    const confStats = confNames
      .map((conf) => {
        const members = tierTeams.filter((t) => t.conferenceId === conf);
        const rank = getConferenceRank(tier, conf);
        const avgPrestige =
          members.reduce((s, t) => s + t.prestige, 0) /
          Math.max(1, members.length);
        return { conf, members, rank, avgPrestige };
      })
      .sort((a, b) => b.rank - a.rank || b.avgPrestige - a.avgPrestige);

    // Max 1 realignment event per tier per offseason to keep things realistic
    let movedThisTier = false;

    for (let i = 0; i < confStats.length - 1 && !movedThisTier; i++) {
      const upper = confStats[i];
      const lower = confStats[i + 1];

      // Must be a genuine step up (higher conference rank, or +8 avg prestige in D2/D3/JuCo)
      const isStepUp =
        upper.rank > lower.rank ||
        (upper.rank === lower.rank &&
          upper.avgPrestige >= lower.avgPrestige + 8);
      if (!isStepUp) continue;

      // Find the strongest eligible rising program in the lower conference (5-year resume)
      const risingCandidates = lower.members
        .filter((t) => {
          const onCooldown =
            t.lastRealignedYear && seasonYear - t.lastRealignedYear < 5;
          if (onCooldown) return false;
          const res = evaluateProgramResume(t, 5);
          return (
            res.seasons >= 5 && res.tourneyApps >= 3 && res.avgWinPct >= 0.62
          );
        })
        .map((t) => ({ team: t, resume: evaluateProgramResume(t, 5) }))
        .sort((a, b) => b.resume.score - a.resume.score);

      const rising = risingCandidates[0];
      if (!rising) continue;

      // Find the weakest eligible struggling program in the upper conference (for possible swap/relegation)
      const fallingCandidates = upper.members
        .filter((t) => {
          const onCooldown =
            t.lastRealignedYear && seasonYear - t.lastRealignedYear < 5;
          if (onCooldown) return false;
          const res = evaluateProgramResume(t, 5);
          return (
            res.seasons >= 5 && res.tourneyApps === 0 && res.avgWinPct <= 0.42
          );
        })
        .map((t) => ({ team: t, resume: evaluateProgramResume(t, 5) }))
        .sort((a, b) => a.resume.score - b.resume.score);

      const falling = fallingCandidates[0];

      // Dampen frequency: 35% chance even when all 5-year thresholds are met
      if (Math.random() > 0.35) continue;

      if (falling) {
        // 2-Way Swap: Rising program promoted, struggling program relegated
        updated = updated.map((t) => {
          if (t.id === rising.team.id) {
            return {
              ...t,
              conferenceId: upper.conf,
              lastRealignedYear: seasonYear,
            };
          }
          if (t.id === falling.team.id) {
            return {
              ...t,
              conferenceId: lower.conf,
              lastRealignedYear: seasonYear,
            };
          }
          return t;
        });

        realignmentLog.push(
          `${rising.team.name} (${rising.resume.tourneyApps} bids in 5 yrs) promoted to ${upper.conf}; ${falling.team.name} relegated to ${lower.conf}.`,
        );
        movedThisTier = true;
      } else if (upper.members.length < 16 && lower.members.length > 8) {
        // Pure Expansion Invite
        updated = updated.map((t) =>
          t.id === rising.team.id
            ? { ...t, conferenceId: upper.conf, lastRealignedYear: seasonYear }
            : t,
        );
        realignmentLog.push(
          `${rising.team.name} (${rising.resume.tourneyApps} bids in 5 yrs) accepted an expansion invite to ${upper.conf} (leaving ${lower.conf}).`,
        );
        movedThisTier = true;
      }
    }
  });

  const divResult = assignDivisionsIfNeeded(updated);
  return {
    teams: divResult.teams,
    realignmentLog: [...realignmentLog, ...divResult.divisionEvents],
  };
}

export interface DivisionJumpInvite {
  teamId: string;
  teamName: string;
  fromTier: LeagueTier;
  toTier: LeagueTier;
  targetConference: string;
  resumeSummary: string;
}

function findEntryConference(teams: Team[], targetTier: LeagueTier): string {
  const tierTeams = teams.filter((t) => t.tier === targetTier);
  const confNames = Array.from(new Set(tierTeams.map((t) => t.conferenceId)));

  const ranked = confNames
    .map((conf) => {
      const members = tierTeams.filter((t) => t.conferenceId === conf);
      const avgPrestige =
        members.reduce((s, t) => s + t.prestige, 0) /
        Math.max(1, members.length);
      return {
        conf,
        rank: getConferenceRank(targetTier, conf),
        avgPrestige,
        size: members.length,
      };
    })
    .sort(
      (a, b) =>
        a.rank - b.rank || a.size - b.size || a.avgPrestige - b.avgPrestige,
    );

  return ranked[0]?.conf || (targetTier === "D1" ? "Summit" : "Independent");
}

export function applyDivisionJump(
  teams: Team[],
  invite: DivisionJumpInvite,
  seasonYear: number,
): Team[] {
  const updated = teams.map((t) => {
    if (t.id !== invite.teamId) return t;
    // Slight prestige recalibration when stepping up into a tougher division
    const adjustedPrestige = Math.max(25, Math.round(t.prestige - 12));
    return {
      ...t,
      tier: invite.toTier,
      conferenceId: invite.targetConference,
      division: undefined,
      prestige: adjustedPrestige,
      lastRealignedYear: seasonYear,
    };
  });

  return assignDivisionsIfNeeded(updated).teams;
}

export function runDivisionReclassification(
  teams: Team[],
  userTeamId: string,
  seasonYear: number,
  enabled: boolean,
): {
  teams: Team[];
  divisionLog: string[];
  userDivisionInvite: DivisionJumpInvite | null;
} {
  if (!enabled) {
    return { teams, divisionLog: [], userDivisionInvite: null };
  }

  let updated = [...teams];
  const divisionLog: string[] = [];
  let userDivisionInvite: DivisionJumpInvite | null = null;
  let aiJumpedThisYear = false;

  for (const team of updated) {
    // JuCo is permanently locked; D1 is already the top tier
    if (team.tier !== "D3" && team.tier !== "D2") continue;

    const onCooldown =
      team.lastRealignedYear && seasonYear - team.lastRealignedYear < 6;
    if (onCooldown) continue;

    const res = evaluateProgramResume(team, 10);
    const minPrestige = team.tier === "D3" ? 70 : 75;
    const meetsDecadeStandard =
      res.seasons >= 10 &&
      res.avgWinPct >= 0.72 &&
      res.tourneyApps >= 7 &&
      (res.championships >= 1 || res.tourneyApps >= 8) &&
      team.prestige >= minPrestige;

    if (!meetsDecadeStandard) continue;

    const toTier: LeagueTier = team.tier === "D3" ? "D2" : "D1";
    const targetConference = findEntryConference(updated, toTier);
    const winPctDisplay = Math.round(res.avgWinPct * 100);
    const resumeSummary = `${winPctDisplay}% Win Rate · ${res.tourneyApps} Bids · ${res.championships} Titles (10-Yr)`;

    const invite: DivisionJumpInvite = {
      teamId: team.id,
      teamName: team.name,
      fromTier: team.tier,
      toTier,
      targetConference,
      resumeSummary,
    };

    if (team.id === userTeamId) {
      // User always gets the choice to accept or stay put
      userDivisionInvite = invite;
    } else if (!aiJumpedThisYear && Math.random() < 0.25) {
      // Rare AI division jump (max 1 per offseason)
      updated = applyDivisionJump(updated, invite, seasonYear);
      divisionLog.push(
        `HISTORIC MOVE: ${team.name} reclassified from ${team.tier} to ${toTier} (${targetConference}) after a decade of dominance (${resumeSummary})!`,
      );
      aiJumpedThisYear = true;
    }
  }

  return { teams: updated, divisionLog, userDivisionInvite };
}

export interface ConferenceUpgradeInvite {
  teamId: string;
  teamName: string;
  tier: LeagueTier;
  fromConference: string;
  toConference: string;
  resumeSummary: string;
}

/**
 * Checks if the user's program has dominated its current conference enough
 * (e.g., Northern State winning titles in the ASUN) to earn a formal invite to a stronger conference.
 */
export function checkUserConferenceUpgrade(
  teams: Team[],
  userTeamId: string,
  seasonYear: number,
  enabled: boolean,
): ConferenceUpgradeInvite | null {
  if (!enabled) return null;
  const userTeam = teams.find((t) => t.id === userTeamId);
  if (!userTeam) return null;

  // Respect a 3-year cooldown after a conference or division move
  if (
    userTeam.lastRealignedYear &&
    seasonYear - userTeam.lastRealignedYear < 3
  ) {
    return null;
  }

  const res = evaluateProgramResume(userTeam, 3);
  const qualified =
    res.seasons >= 2 &&
    res.avgWinPct >= 0.7 &&
    (res.championships >= 1 || res.tourneyApps >= 2);
  if (!qualified) return null;

  const tierTeams = teams.filter((t) => t.tier === userTeam.tier);
  const confNames = Array.from(new Set(tierTeams.map((t) => t.conferenceId)));
  const currentRank = getConferenceRank(userTeam.tier, userTeam.conferenceId);

  const currentMembers = tierTeams.filter(
    (t) => t.conferenceId === userTeam.conferenceId,
  );
  const currentAvgPres =
    currentMembers.reduce((s, t) => s + t.prestige, 0) /
    Math.max(1, currentMembers.length);

  // Find stronger conferences in the same tier (prefer the next step up rather than skipping straight to Power 4 if mid-tier exists)
  const strongerConfs = confNames
    .filter((conf) => conf !== userTeam.conferenceId)
    .map((conf) => {
      const members = tierTeams.filter((t) => t.conferenceId === conf);
      const rank = getConferenceRank(userTeam.tier, conf);
      const avgPres =
        members.reduce((s, t) => s + t.prestige, 0) /
        Math.max(1, members.length);
      return { conf, rank, avgPres, size: members.length };
    })
    .filter(
      (c) =>
        c.size < 18 &&
        (c.rank > currentRank ||
          (c.rank === currentRank && c.avgPres >= currentAvgPres + 6)),
    )
    .sort((a, b) => a.rank - b.rank || a.avgPres - b.avgPres);

  const target = strongerConfs[0];
  if (!target) return null;

  return {
    teamId: userTeam.id,
    teamName: userTeam.name,
    tier: userTeam.tier,
    fromConference: userTeam.conferenceId,
    toConference: target.conf,
    resumeSummary: `${Math.round(res.avgWinPct * 100)}% Win Rate · ${res.tourneyApps} Bids · ${res.championships} Titles (${res.seasons}-Yr)`,
  };
}

export function applyConferenceUpgrade(
  teams: Team[],
  invite: ConferenceUpgradeInvite,
  seasonYear: number,
): Team[] {
  const updated = teams.map((t) =>
    t.id === invite.teamId
      ? {
          ...t,
          conferenceId: invite.toConference,
          division: undefined,
          prestige: Math.min(99, t.prestige + 3),
          lastRealignedYear: seasonYear,
        }
      : t,
  );
  return assignDivisionsIfNeeded(updated).teams;
}
