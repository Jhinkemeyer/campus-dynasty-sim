import React, { useState } from "react";
import { Trophy, Play, FastForward, ArrowRight } from "lucide-react";
import type { Team } from "../types/team";
import type { PostseasonBracket, BracketMatchup } from "../types/tournament";

interface Props {
  bracket: PostseasonBracket;
  userTeam: Team;
  allTeams: Team[];
  onPlayUserMatchup: (
    matchup: BracketMatchup,
    mode: "coach" | "instant",
  ) => void;
  onSimRound: () => void;
  onProceedToOffseason: () => void;
}

export const TournamentModal: React.FC<Props> = ({
  bracket,
  userTeam,
  allTeams,
  onPlayUserMatchup,
  onSimRound,
  onProceedToOffseason,
}) => {
  const getTeam = (id: string) => allTeams.find((t) => t.id === id);
  const [regionFilter, setRegionFilter] = useState<
    "ALL" | "East" | "West" | "South" | "Midwest"
  >("ALL");

  const activeUserMatchup = !bracket.championId
    ? bracket.matchups.find(
        (m) =>
          m.round === bracket.currentRound &&
          !m.winnerId &&
          (m.teamAId === userTeam.id || m.teamBId === userTeam.id),
      )
    : undefined;

  const champion = bracket.championId ? getTeam(bracket.championId) : null;

  const getRoundName = (round: number) => {
    const fromEnd = bracket.totalRounds - round;
    if (bracket.stage === "CONFERENCE") {
      if (fromEnd === 0) return "Conference Championship";
      if (fromEnd === 1) return "Semifinals";
      if (fromEnd === 2) return "Quarterfinals";
      return "First Round";
    }
    if (fromEnd === 0) return "National Championship";
    if (fromEnd === 1) return "Final Four";
    if (fromEnd === 2) return "Elite 8";
    if (fromEnd === 3) return "Sweet 16";
    if (fromEnd === 4) return "Round of 32";
    if (fromEnd === 5) return "Round of 64";
    return `Round ${round}`;
  };

  return (
    <div className="fixed inset-0 z-40 bg-bg-main overflow-y-auto">
      <div className="max-w-xl mx-auto px-4 py-6 pb-24 space-y-5">
        {/* Header */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-5 text-center space-y-1.5">
          <div className="flex justify-center">
            <Trophy className="w-8 h-8 text-accent-orange" />
          </div>
          <h1 className="text-xl font-black text-white">{bracket.title}</h1>
          <div className="text-xs text-zinc-400">
            {champion ? (
              <span className="text-accent-green font-bold">
                Champion: {champion.name} {champion.mascot}!
              </span>
            ) : !bracket.userQualified ? (
              <span>
                Your program missed the {bracket.tier} Tournament this year.
              </span>
            ) : bracket.userEliminated ? (
              <span className="text-accent-red font-semibold">
                Eliminated from Tournament
              </span>
            ) : (
              <span className="text-accent-purpleLight font-bold">
                Current Round: {getRoundName(bracket.currentRound)}
              </span>
            )}
          </div>
        </div>

        {/* Action Bar */}
        {champion ? (
          <button
            onClick={onProceedToOffseason}
            className="w-full py-4 rounded-2xl bg-accent-green hover:bg-green-400 text-zinc-950 font-black text-sm flex items-center justify-center gap-2 transition"
          >
            <span>
              {bracket.stage === "CONFERENCE"
                ? "Continue to National Tournament"
                : "Proceed to Offseason"}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : activeUserMatchup ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onPlayUserMatchup(activeUserMatchup, "coach")}
              className="py-3.5 px-4 rounded-2xl bg-accent-purple hover:bg-accent-purpleLight text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-accent-purple/25"
            >
              <Play className="w-4 h-4" /> Coach Round
            </button>
            <button
              onClick={() => onPlayUserMatchup(activeUserMatchup, "instant")}
              className="py-3.5 px-4 rounded-2xl bg-bg-card border border-zinc-700 hover:bg-zinc-800 text-white font-bold text-sm flex items-center justify-center gap-1.5"
            >
              <FastForward className="w-4 h-4" /> Instant Sim
            </button>
          </div>
        ) : (
          <button
            onClick={onSimRound}
            className="w-full py-3.5 rounded-2xl bg-accent-purple hover:bg-accent-purpleLight text-white font-bold text-sm flex items-center justify-center gap-2"
          >
            <FastForward className="w-4 h-4" /> Sim{" "}
            {getRoundName(bracket.currentRound)}
          </button>
        )}

        {/* 4-Region Filter (64-Team Brackets) */}
        {bracket.hasRegions && (
          <div className="grid grid-cols-5 gap-1 bg-bg-card p-1 rounded-xl border border-zinc-800">
            {(["ALL", "East", "West", "South", "Midwest"] as const).map((reg) => (
              <button
                key={reg}
                onClick={() => setRegionFilter(reg)}
                className={`py-1.5 rounded-lg text-[11px] font-bold transition ${
                  regionFilter === reg
                    ? "bg-accent-purple text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {reg === "ALL" ? "All" : reg}
              </button>
            ))}
          </div>
        )}

        {/* Rounds Display */}
        {Array.from({ length: bracket.currentRound }, (_, i) => i + 1)
          .reverse()
          .map((roundNum) => {
            const games = bracket.matchups.filter(
              (m) =>
                m.round === roundNum &&
                (regionFilter === "ALL" ||
                  !m.region ||
                  m.region === regionFilter),
            );
            return (
              <div key={roundNum} className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 px-1">
                  {getRoundName(roundNum)}
                </div>
                {games.map((m) => {
                  const teamA = getTeam(m.teamAId);
                  const teamB = getTeam(m.teamBId);
                  if (!teamA || !teamB) return null;
                  const isUserGame =
                    m.teamAId === userTeam.id || m.teamBId === userTeam.id;

                  return (
                    <div
                      key={m.id}
                      className={`bg-bg-card border rounded-2xl p-3 space-y-2 ${
                        isUserGame
                          ? "border-accent-purple/60"
                          : "border-zinc-800/80"
                      }`}
                    >
                      {m.region && (
                        <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                          {m.region} Region
                        </div>
                      )}
                      {[
                        {
                          team: teamA,
                          seed: m.seedA,
                          score: m.scoreA,
                          won: m.winnerId === teamA.id,
                        },
                        {
                          team: teamB,
                          seed: m.seedB,
                          score: m.scoreB,
                          won: m.winnerId === teamB.id,
                        },
                      ].map((row) => (
                        <div
                          key={row.team.id}
                          className={`flex items-center justify-between text-sm ${
                            m.winnerId && !row.won ? "opacity-45" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="text-[11px] font-mono text-zinc-500 w-4">
                              #{row.seed}
                            </span>
                            <div
                              className="w-6 h-6 rounded-md flex items-center justify-center font-black text-[9px] text-white"
                              style={{ backgroundColor: row.team.primaryColor }}
                            >
                              {row.team.abbreviation}
                            </div>
                            <span
                              className={`font-bold ${
                                row.team.id === userTeam.id
                                  ? "text-accent-purpleLight"
                                  : "text-white"
                              }`}
                            >
                              {row.team.name}
                            </span>
                          </div>
                          <span className="font-black text-white">
                            {row.score !== undefined ? row.score : "--"}
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            );
          })}
      </div>
    </div>
  );
};
