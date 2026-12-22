import type { Team } from "../types/team";
import type { Player } from "../types/player";
import { getAiCoachRatings } from "./gameSim";
import { getTeamFacilities } from "./campusBuilder";

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

function fastSimMatchup(home: Team, away: Team): { homeWon: boolean } {
  const homeCoach = getAiCoachRatings(home);
  const awayCoach = getAiCoachRatings(away);
  const coachDiff =
    (homeCoach.offense +
      homeCoach.defense -
      (awayCoach.offense + awayCoach.defense)) *
    0.07;
  const arenaEdge = 2.0 + getTeamFacilities(home).arena * 0.55;
  const ratingDiff = home.power - away.power + coachDiff + arenaEdge;
  const variance = (Math.random() + Math.random() + Math.random() - 1.5) * 20;
  return { homeWon: ratingDiff + variance >= 0 };
}

const ROTATION_MINUTES = [33, 31, 30, 29, 27, 20, 17, 13];

function addSimulatedGameStats(
  player: Player,
  minutes: number,
  isStarter: boolean,
): Player {
  const minFactor = minutes / 30;
  const variance = () => 0.65 + Math.random() * 0.7;

  // Shooting attempts & makes scaled by ratings and minutes
  const fga = Math.max(
    1,
    Math.round(((player.ratings.off - 30) / 5.2) * minFactor * variance()),
  );
  const fgPct = Math.min(
    0.62,
    Math.max(0.32, 0.36 + (player.ratings.sht - 45) * 0.0045),
  );
  const fgm = Math.min(
    fga,
    Math.round(fga * fgPct * (0.85 + Math.random() * 0.3)),
  );

  const threeRate =
    player.ratings.threePt >= 70
      ? 0.48
      : player.ratings.threePt >= 55
        ? 0.3
        : 0.1;
  const tpa = Math.min(fga, Math.round(fga * threeRate));
  const tpPct = Math.min(
    0.46,
    Math.max(0.2, 0.24 + (player.ratings.threePt - 45) * 0.004),
  );
  const tpm = Math.min(
    tpa,
    Math.min(fgm, Math.round(tpa * tpPct * (0.8 + Math.random() * 0.4))),
  );

  const fta = Math.max(
    0,
    Math.round(((player.ratings.off - 40) / 11) * minFactor * variance()),
  );
  const ftm = Math.min(
    fta,
    Math.round(fta * (0.65 + (player.ratings.ft - 50) * 0.004)),
  );

  const pts = (fgm - tpm) * 2 + tpm * 3 + ftm;

  const reb = Math.max(
    0,
    Math.round(((player.ratings.reb - 32) / 6.5) * minFactor * variance()),
  );
  const orb = Math.min(reb, Math.round(reb * 0.28));
  const drb = reb - orb;

  const ast = Math.max(
    0,
    Math.round(((player.ratings.pass - 35) / 8.5) * minFactor * variance()),
  );
  const stl = Math.max(
    0,
    Math.round(((player.ratings.stl - 40) / 28) * minFactor * variance()),
  );
  const blk = Math.max(
    0,
    Math.round(((player.ratings.blk - 40) / 28) * minFactor * variance()),
  );
  const tov = Math.max(0, Math.round(1.6 * minFactor * variance()));
  const pf = Math.min(5, Math.max(0, Math.round(2.0 * minFactor * variance())));

  const s = player.seasonStats;
  return {
    ...player,
    seasonStats: {
      gp: s.gp + 1,
      gs: s.gs + (isStarter ? 1 : 0),
      min: s.min + minutes,
      pts: s.pts + pts,
      reb: s.reb + reb,
      orb: s.orb + orb,
      drb: s.drb + drb,
      ast: s.ast + ast,
      stl: s.stl + stl,
      blk: s.blk + blk,
      tov: s.tov + tov,
      pf: s.pf + pf,
      fgm: s.fgm + fgm,
      fga: s.fga + fga,
      tpm: s.tpm + tpm,
      tpa: s.tpa + tpa,
      ftm: s.ftm + ftm,
      fta: s.fta + fta,
    },
  };
}

export function simulateLeagueGameDay(
  allTeams: Team[],
  allPlayers: Player[],
  userTeamId: string,
  userOppId: string,
  isConferencePlay: boolean,
): { teams: Team[]; players: Player[] } {
  const results = new Map<string, { won: boolean; isConf: boolean }>();

  const aiTeams = allTeams.filter(
    (t) => t.id !== userTeamId && t.id !== userOppId,
  );

  const pools = new Map<string, Team[]>();
  aiTeams.forEach((t) => {
    const key = isConferencePlay ? `${t.tier}::${t.conferenceId}` : t.tier;
    const list = pools.get(key) || [];
    list.push(t);
    pools.set(key, list);
  });

  pools.forEach((pool) => {
    const shuffled = shuffle(pool);
    for (let i = 0; i + 1 < shuffled.length; i += 2) {
      const home = shuffled[i];
      const away = shuffled[i + 1];
      const { homeWon } = fastSimMatchup(home, away);

      results.set(home.id, { won: homeWon, isConf: isConferencePlay });
      results.set(away.id, { won: !homeWon, isConf: isConferencePlay });
    }
  });

  const updatedTeams = allTeams.map((team) => {
    const res = results.get(team.id);
    if (!res) return team;

    const nextStreak = res.won
      ? team.streak > 0
        ? team.streak + 1
        : 1
      : team.streak < 0
        ? team.streak - 1
        : -1;

    return {
      ...team,
      wins: team.wins + (res.won ? 1 : 0),
      losses: team.losses + (res.won ? 0 : 1),
      confWins: team.confWins + (res.isConf && res.won ? 1 : 0),
      confLosses: team.confLosses + (res.isConf && !res.won ? 1 : 0),
      streak: nextStreak,
    };
  });

  // Group players by team once (O(N)) and sim top 8 rotation for teams that played
  const playersByTeam = new Map<string, Player[]>();
  allPlayers.forEach((p) => {
    if (!p.teamId) return;
    const list = playersByTeam.get(p.teamId) || [];
    list.push(p);
    playersByTeam.set(p.teamId, list);
  });

  const updatedPlayerMap = new Map<string, Player>();

  results.forEach((_res, teamId) => {
    const roster = playersByTeam.get(teamId);
    if (!roster || roster.length === 0) return;

    const rotation = [...roster]
      .sort((a, b) => b.ratings.ovr - a.ratings.ovr)
      .slice(0, 8);

    rotation.forEach((p, idx) => {
      const mins = ROTATION_MINUTES[idx] || 12;
      updatedPlayerMap.set(p.id, addSimulatedGameStats(p, mins, idx < 5));
    });
  });

  const updatedPlayers = allPlayers.map((p) => updatedPlayerMap.get(p.id) || p);

  return { teams: updatedTeams, players: updatedPlayers };
}
