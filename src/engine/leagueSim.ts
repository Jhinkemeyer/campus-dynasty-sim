import type { Team } from "../types/team";

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

function fastSimMatchup(home: Team, away: Team): { homeWon: boolean } {
  // Expected margin based on Power ratings + 3.5 pt home-court advantage
  const ratingDiff = home.power - away.power + 3.5;
  // Add realistic basketball variance (roughly +/- 12 pts)
  const variance = (Math.random() + Math.random() + Math.random() - 1.5) * 18;
  return { homeWon: ratingDiff + variance >= 0 };
}

export function simulateLeagueGameDay(
  allTeams: Team[],
  userTeamId: string,
  userOppId: string,
  isConferencePlay: boolean,
): Team[] {
  const results = new Map<string, { won: boolean; isConf: boolean }>();

  // Exclude the user and their opponent (their game was already resolved)
  const aiTeams = allTeams.filter(
    (t) => t.id !== userTeamId && t.id !== userOppId,
  );

  // Group teams: by Tier+Conference during conf play, or just by Tier in non-conf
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

  return allTeams.map((team) => {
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
}
