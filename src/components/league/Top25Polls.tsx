import React, { useState, useMemo } from "react";
import { Trophy } from "lucide-react";
import type { Team, LeagueTier } from "../../types/team";

interface Props {
  teams: Team[];
  userTeam: Team;
}

const TIERS: LeagueTier[] = ["D1", "D2", "D3", "JUCO"];

export function getPollScore(t: Team): number {
  const gp = t.wins + t.losses;
  const winPct = gp > 0 ? t.wins / gp : 0.5;
  // Blend preseason prestige/power with actual season results
  const recordWeight = Math.min(1, gp / 10);
  const preseasonScore = t.power * 0.65 + t.prestige * 0.35;
  const seasonScore =
    winPct * 100 + t.wins * 1.4 - t.losses * 2.2 + t.power * 0.45;
  const streakBonus =
    t.streak > 0 ? Math.min(4, t.streak * 0.5) : Math.max(-4, t.streak * 0.5);
  return (
    preseasonScore * (1 - recordWeight * 0.65) +
    seasonScore * (recordWeight * 0.65) +
    streakBonus
  );
}

export const Top25Polls: React.FC<Props> = ({ teams, userTeam }) => {
  const [selectedTier, setSelectedTier] = useState<LeagueTier>(userTeam.tier);

  const rankedTeams = useMemo(() => {
    return teams
      .filter((t) => t.tier === selectedTier)
      .sort((a, b) => getPollScore(b) - getPollScore(a));
  }, [teams, selectedTier]);

  const top25 = rankedTeams.slice(0, 25);
  const userRankIdx = rankedTeams.findIndex((t) => t.id === userTeam.id);

  return (
    <div className="space-y-3">
      {/* Tier Filter */}
      <div className="grid grid-cols-4 gap-1.5 bg-bg-card p-1 rounded-xl border border-zinc-800">
        {TIERS.map((tier) => (
          <button
            key={tier}
            onClick={() => setSelectedTier(tier)}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              selectedTier === tier
                ? "bg-accent-purple text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            {tier}
          </button>
        ))}
      </div>

      {/* Header Banner */}
      <div className="flex items-center justify-between bg-bg-card border border-zinc-800 rounded-2xl px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-accent-orange shrink-0" />
          <span className="text-xs font-bold text-white">
            {selectedTier} Top 25 Media Poll
          </span>
        </div>
        {selectedTier === userTeam.tier && userRankIdx !== -1 && (
          <span className="text-[11px] font-bold text-accent-purpleLight">
            Your Rank:{" "}
            {userRankIdx < 25
              ? `#${userRankIdx + 1}`
              : `Unranked (#${userRankIdx + 1})`}
          </span>
        )}
      </div>

      {/* Top 25 Table */}
      <div className="bg-bg-card border border-zinc-800/80 rounded-2xl overflow-hidden">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-zinc-800 text-[10px] text-zinc-500 uppercase">
              <th className="py-2.5 px-3 text-left w-10">RK</th>
              <th className="py-2.5 px-2 text-left">Program</th>
              <th className="py-2.5 px-2 text-center">OVR</th>
              <th className="py-2.5 px-2 text-center">CONF</th>
              <th className="py-2.5 px-3 text-right">PWR</th>
            </tr>
          </thead>
          <tbody>
            {top25.map((t, idx) => {
              const isUser = t.id === userTeam.id;
              return (
                <tr
                  key={t.id}
                  className={`border-b border-zinc-800/50 last:border-0 ${
                    isUser ? "bg-accent-purple/15" : ""
                  }`}
                >
                  <td className="py-2.5 px-3 font-black text-accent-orange">
                    #{idx + 1}
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center text-[9px] font-black text-white shrink-0"
                        style={{ backgroundColor: t.primaryColor }}
                      >
                        {t.abbreviation}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`font-bold truncate ${isUser ? "text-accent-purpleLight" : "text-white"}`}
                        >
                          {t.name}
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          {t.conferenceId}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-center font-bold text-white">
                    {t.wins}-{t.losses}
                  </td>
                  <td className="py-2.5 px-2 text-center text-zinc-400">
                    {t.confWins}-{t.confLosses}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-zinc-300">
                    {t.power}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
