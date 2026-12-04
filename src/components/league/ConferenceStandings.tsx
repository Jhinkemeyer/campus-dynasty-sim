import React, { useState, useMemo } from "react";
import { Trophy } from "lucide-react";
import type { Team, LeagueTier } from "../../types/team";
import { getConferenceClass } from "../../data/conferenceTiers";
import { getPollScore } from "./Top25Polls";

interface Props {
  teams: Team[];
  userTeam: Team;
}

const TIERS: LeagueTier[] = ["D1", "D2", "D3", "JUCO"];

export const ConferenceStandings: React.FC<Props> = ({ teams, userTeam }) => {
  const [selectedTier, setSelectedTier] = useState<LeagueTier>(userTeam.tier);
  const [selectedConf, setSelectedConf] = useState<string>(
    userTeam.conferenceId,
  );

  const conferencesInTier = useMemo(() => {
    const set = new Set(
      teams.filter((t) => t.tier === selectedTier).map((t) => t.conferenceId),
    );
    return Array.from(set).sort();
  }, [teams, selectedTier]);

  const activeConf = conferencesInTier.includes(selectedConf)
    ? selectedConf
    : conferencesInTier[0] || "";

  const top25Ranks = useMemo(() => {
    const ranked = teams
      .filter((t) => t.tier === selectedTier)
      .sort((a, b) => getPollScore(b) - getPollScore(a))
      .slice(0, 25);
    const map = new Map<string, number>();
    ranked.forEach((t, i) => map.set(t.id, i + 1));
    return map;
  }, [teams, selectedTier]);

  const confTeams = useMemo(() => {
    return teams
      .filter((t) => t.tier === selectedTier && t.conferenceId === activeConf)
      .sort(
        (a, b) =>
          b.confWins - a.confWins ||
          a.confLosses - b.confLosses ||
          b.wins - a.wins ||
          b.power - a.power,
      );
  }, [teams, selectedTier, activeConf]);

  const hasDivisions =
    confTeams.some((t) => t.division === "North") &&
    confTeams.some((t) => t.division === "South");

  const confClass = activeConf
    ? getConferenceClass(selectedTier, activeConf)
    : selectedTier;

  const renderTable = (rows: Team[], label?: string) => (
    <div className="bg-bg-card border border-zinc-800/80 rounded-2xl overflow-hidden">
      {label && (
        <div className="px-4 py-2 bg-zinc-900/80 border-b border-zinc-800 text-[11px] font-bold uppercase tracking-wider text-accent-purpleLight">
          {label}
        </div>
      )}
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-zinc-800 text-[10px] text-zinc-500 uppercase">
            <th className="py-2.5 px-3 text-left w-8">#</th>
            <th className="py-2.5 px-2 text-left">Program</th>
            <th className="py-2.5 px-2 text-center">CONF</th>
            <th className="py-2.5 px-2 text-center">TOTAL</th>
            <th className="py-2.5 px-2 text-center">STRK</th>
            <th className="py-2.5 px-3 text-right">PWR</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t, idx) => {
            const isUser = t.id === userTeam.id;
            const streakText =
              t.streak > 0
                ? `W${t.streak}`
                : t.streak < 0
                  ? `L${Math.abs(t.streak)}`
                  : "-";
            const streakColor =
              t.streak > 0
                ? "text-accent-green"
                : t.streak < 0
                  ? "text-accent-red"
                  : "text-zinc-500";

            return (
              <tr
                key={t.id}
                className={`border-b border-zinc-800/50 last:border-0 ${
                  isUser ? "bg-accent-purple/15" : ""
                }`}
              >
                <td className="py-2.5 px-3 font-bold text-zinc-500">
                  {idx + 1}
                </td>
                <td className="py-2.5 px-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-6 h-6 rounded-md flex items-center justify-center text-[9px] font-black text-white shrink-0"
                      style={{ backgroundColor: t.primaryColor }}
                    >
                      {t.abbreviation}
                    </span>
                    <span
                      className={`font-bold ${isUser ? "text-accent-purpleLight" : "text-white"}`}
                    >
                      {top25Ranks.has(t.id) && (
                        <span className="text-[10px] font-black text-accent-orange mr-1">
                          #{top25Ranks.get(t.id)}
                        </span>
                      )}
                      {t.name}
                    </span>
                  </div>
                </td>
                <td className="py-2.5 px-2 text-center font-bold text-zinc-200">
                  {t.confWins}-{t.confLosses}
                </td>
                <td className="py-2.5 px-2 text-center text-zinc-400">
                  {t.wins}-{t.losses}
                </td>
                <td
                  className={`py-2.5 px-2 text-center font-bold ${streakColor}`}
                >
                  {streakText}
                </td>
                <td className="py-2.5 px-3 text-right font-black text-accent-orange">
                  {t.power}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Tier Filter Pills */}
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

      {/* Conference Selector + Tier Badge */}
      <div className="flex items-center justify-between gap-2 bg-bg-card border border-zinc-800 rounded-2xl p-3">
        <div className="flex items-center gap-2 flex-1">
          <Trophy className="w-4 h-4 text-accent-purpleLight shrink-0" />
          <select
            value={activeConf}
            onChange={(e) => setSelectedConf(e.target.value)}
            className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white flex-1"
          >
            {conferencesInTier.map((conf) => (
              <option key={conf} value={conf}>
                {conf}
              </option>
            ))}
          </select>
        </div>
        <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-accent-purple/20 text-accent-purpleLight shrink-0">
          {confClass}
        </span>
      </div>

      {/* Standings Table(s) */}
      {hasDivisions ? (
        <div className="space-y-3">
          {renderTable(
            confTeams.filter((t) => t.division === "North"),
            `${activeConf} — North Division`,
          )}
          {renderTable(
            confTeams.filter((t) => t.division === "South"),
            `${activeConf} — South Division`,
          )}
        </div>
      ) : (
        renderTable(confTeams)
      )}
    </div>
  );
};
