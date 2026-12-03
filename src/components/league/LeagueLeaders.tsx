import React, { useState, useMemo } from "react";
import { Award } from "lucide-react";
import type { Team, LeagueTier } from "../../types/team";
import type { Player } from "../../types/player";

interface Props {
  teams: Team[];
  players: Player[];
  userTeam: Team;
}

type StatCategory = "PPG" | "RPG" | "APG" | "SPG" | "BPG" | "FG%" | "3P%";

const TIERS: LeagueTier[] = ["D1", "D2", "D3", "JUCO"];
const CATEGORIES: StatCategory[] = [
  "PPG",
  "RPG",
  "APG",
  "SPG",
  "BPG",
  "FG%",
  "3P%",
];

function getStatValue(p: Player, cat: StatCategory): number {
  const s = p.seasonStats;
  if (s.gp === 0) return 0;
  switch (cat) {
    case "PPG":
      return s.pts / s.gp;
    case "RPG":
      return s.reb / s.gp;
    case "APG":
      return s.ast / s.gp;
    case "SPG":
      return s.stl / s.gp;
    case "BPG":
      return s.blk / s.gp;
    case "FG%":
      return s.fga >= s.gp * 3 ? (s.fgm / s.fga) * 100 : 0;
    case "3P%":
      return s.tpa >= s.gp * 1.5 ? (s.tpm / s.tpa) * 100 : 0;
  }
}

export const LeagueLeaders: React.FC<Props> = ({
  teams,
  players,
  userTeam,
}) => {
  const [selectedTier, setSelectedTier] = useState<LeagueTier>(userTeam.tier);
  const [selectedConf, setSelectedConf] = useState<string>("ALL");
  const [category, setCategory] = useState<StatCategory>("PPG");

  const teamMap = useMemo(() => {
    const map = new Map<string, Team>();
    teams.forEach((t) => map.set(t.id, t));
    return map;
  }, [teams]);

  const conferencesInTier = useMemo(() => {
    const set = new Set(
      teams.filter((t) => t.tier === selectedTier).map((t) => t.conferenceId),
    );
    return Array.from(set).sort();
  }, [teams, selectedTier]);

  const activeConf =
    selectedConf === "ALL" || conferencesInTier.includes(selectedConf)
      ? selectedConf
      : "ALL";

  const leaders = useMemo(() => {
    const qualifying = players.filter((p) => {
      if (!p.teamId || p.seasonStats.gp === 0) return false;
      const team = teamMap.get(p.teamId);
      if (!team || team.tier !== selectedTier) return false;
      if (activeConf !== "ALL" && team.conferenceId !== activeConf)
        return false;
      return getStatValue(p, category) > 0;
    });

    return qualifying
      .sort((a, b) => getStatValue(b, category) - getStatValue(a, category))
      .slice(0, 25);
  }, [players, teamMap, selectedTier, activeConf, category]);

  return (
    <div className="space-y-3">
      {/* Tier Filter */}
      <div className="grid grid-cols-4 gap-1.5 bg-bg-card p-1 rounded-xl border border-zinc-800">
        {TIERS.map((tier) => (
          <button
            key={tier}
            onClick={() => {
              setSelectedTier(tier);
              setSelectedConf("ALL");
            }}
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

      {/* Conference Selector */}
      <div className="flex items-center gap-2 bg-bg-card border border-zinc-800 rounded-2xl p-3">
        <Award className="w-4 h-4 text-accent-orange shrink-0" />
        <select
          value={activeConf}
          onChange={(e) => setSelectedConf(e.target.value)}
          className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white flex-1"
        >
          <option value="ALL">All {selectedTier} Conferences</option>
          {conferencesInTier.map((conf) => (
            <option key={conf} value={conf}>
              {conf}
            </option>
          ))}
        </select>
      </div>

      {/* Stat Category Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition ${
              category === cat
                ? "bg-accent-orange text-zinc-950"
                : "bg-bg-card border border-zinc-800 text-zinc-400 hover:text-white"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Leaders Table */}
      <div className="bg-bg-card border border-zinc-800/80 rounded-2xl overflow-hidden">
        {leaders.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-500">
            Play at least 1 game this season to populate {selectedTier} league
            leaders.
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-[10px] text-zinc-500 uppercase">
                <th className="py-2.5 px-3 text-left w-8">#</th>
                <th className="py-2.5 px-2 text-left">Player</th>
                <th className="py-2.5 px-2 text-center">GP</th>
                <th className="py-2.5 px-2 text-center">OVR</th>
                <th className="py-2.5 px-3 text-right">{category}</th>
              </tr>
            </thead>
            <tbody>
              {leaders.map((p, idx) => {
                const team = p.teamId ? teamMap.get(p.teamId) : undefined;
                const isUser = p.teamId === userTeam.id;
                const val = getStatValue(p, category);
                const formatted =
                  category === "FG%" || category === "3P%"
                    ? `${val.toFixed(1)}%`
                    : val.toFixed(1);

                return (
                  <tr
                    key={p.id}
                    className={`border-b border-zinc-800/50 last:border-0 ${
                      isUser ? "bg-accent-purple/15" : ""
                    }`}
                  >
                    <td className="py-2.5 px-3 font-bold text-zinc-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-2">
                        {team && (
                          <span
                            className="w-6 h-6 rounded-md flex items-center justify-center text-[9px] font-black text-white shrink-0"
                            style={{ backgroundColor: team.primaryColor }}
                          >
                            {team.abbreviation}
                          </span>
                        )}
                        <div>
                          <div
                            className={`font-bold ${isUser ? "text-accent-purpleLight" : "text-white"}`}
                          >
                            {p.firstName} {p.lastName}
                          </div>
                          <div className="text-[10px] text-zinc-500">
                            {p.classYear} {p.naturalPos} · {team?.name}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-center text-zinc-400">
                      {p.seasonStats.gp}
                    </td>
                    <td className="py-2.5 px-2 text-center font-bold text-zinc-300">
                      {p.ratings.ovr}
                    </td>
                    <td className="py-2.5 px-3 text-right font-black text-accent-orange">
                      {formatted}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
