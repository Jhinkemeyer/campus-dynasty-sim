import React, { useState, useMemo } from 'react';
import { X, ArrowLeftRight, Calendar, TrendingDown } from 'lucide-react';
import type { Team } from '../../types/team';
import type { ScheduledGame } from '../../types/schedule';
import { getTop25Map } from '../../engine/rankings';

interface Props {
  userTeam: Team;
  allTeams: Team[];
  schedule: ScheduledGame[];
  onSwapOpponent: (gameId: string, newOpponentId: string, isHome: boolean) => void;
  onClose: () => void;
}

export const ScheduleModal: React.FC<Props> = ({
  userTeam,
  allTeams,
  schedule,
  onSwapOpponent,
  onClose,
}) => {
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'prestige' | 'power' | 'value'>('value');
  const top25Map = useMemo(
    () => getTop25Map(allTeams, userTeam.tier),
    [allTeams, userTeam.tier],
  );

  const availableOpponents = allTeams
    .filter((t) => t.id !== userTeam.id && t.conferenceId !== userTeam.conferenceId)
    .sort((a, b) => {
      if (sortBy === 'prestige') return b.prestige - a.prestige;
      if (sortBy === 'power') return a.power - b.power;
      // "Value" = High Prestige minus Current Power (spots down-year giants!)
      return (b.prestige - b.power) - (a.prestige - a.power);
    });

  return (
    <div className="fixed inset-0 z-50 bg-bg-main/95 overflow-y-auto">
      <div className="max-w-xl mx-auto px-4 py-5 pb-20 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-accent-purpleLight" />
              Season Schedule & Non-Conf Market
            </h2>
            <p className="text-xs text-zinc-400">
              Swap any unplayed Non-Conference game to hunt Prestige bonuses or Q1 wins.
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-bg-card border border-zinc-800 text-zinc-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Opponent Picker Drawer (When swapping a game) */}
        {editingGameId ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between bg-bg-card border border-zinc-800 p-3 rounded-2xl">
              <span className="text-xs font-bold text-white">Select Replacement Opponent</span>
              <div className="flex gap-1.5">
                {(['value', 'prestige', 'power'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setSortBy(mode)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize ${
                      sortBy === mode ? 'bg-accent-purple text-white' : 'bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {mode === 'value' ? 'Best Value' : mode === 'power' ? 'Lowest PWR' : 'High PRES'}
                  </button>
                ))}
                <button
                  onClick={() => setEditingGameId(null)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-zinc-800 text-zinc-300"
                >
                  Cancel
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
              {availableOpponents.map((opp) => {
                const isValueTarget = opp.prestige - opp.power >= 8;
                return (
                  <div
                    key={opp.id}
                    className="bg-bg-card border border-zinc-800 rounded-2xl p-3 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-[11px] text-white"
                        style={{ backgroundColor: opp.primaryColor }}
                      >
                        {opp.abbreviation}
                      </div>
                      <div>
                        <div className="font-bold text-white text-sm flex items-center gap-2">
                          <span>{opp.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                            {opp.tier}
                          </span>
                          {isValueTarget && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-green/20 text-accent-green font-bold flex items-center gap-0.5">
                              <TrendingDown className="w-2.5 h-2.5" /> Down Year
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400">
                          PRES <span className="text-white font-bold">{opp.prestige}</span> · PWR{' '}
                          <span className="text-accent-orange font-bold">{opp.power}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-1.5">
                      <button
                        onClick={() => {
                          onSwapOpponent(editingGameId, opp.id, true);
                          setEditingGameId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-accent-purple/20 border border-accent-purple/40 text-accent-purpleLight text-xs font-bold hover:bg-accent-purple/30"
                      >
                        Home
                      </button>
                      <button
                        onClick={() => {
                          onSwapOpponent(editingGameId, opp.id, false);
                          setEditingGameId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-zinc-200 text-xs font-bold hover:bg-zinc-700"
                      >
                        Away
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Full Schedule List */
          <div className="space-y-2">
            {schedule.map((g) => {
              const opp = allTeams.find((t) => t.id === g.opponentId);
              if (!opp) return null;
              const won = g.played && (g.userScore ?? 0) > (g.oppScore ?? 0);

              return (
                <div
                  key={g.id}
                  className="bg-bg-card border border-zinc-800/80 rounded-2xl p-3 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="text-xs font-mono text-zinc-500 w-6">#{g.gameNumber}</div>
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-[11px] text-white"
                      style={{ backgroundColor: opp.primaryColor }}
                    >
                      {opp.abbreviation}
                    </div>
                    <div>
                      <div className="font-bold text-white text-sm flex items-center gap-2">
                        <span>
                        {g.isHome ? 'vs' : '@'}{' '}
                        {top25Map.has(opp.id) && (
                          <span className="text-accent-orange font-black mr-1">
                            #{top25Map.get(opp.id)}
                          </span>
                        )}
                        {opp.name}
                      </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                            g.isConference
                              ? 'bg-accent-purple/20 text-accent-purpleLight'
                              : 'bg-zinc-800 text-zinc-400'
                          }`}
                        >
                          {g.isConference ? 'CONF' : 'NON-CONF'}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        PWR {opp.power} · PRES {opp.prestige} · {opp.tier}
                      </div>
                    </div>
                  </div>

                  <div>
                    {g.played ? (
                      <span
                        className={`text-xs font-black px-2.5 py-1 rounded-lg ${
                          won ? 'bg-accent-green/20 text-accent-green' : 'bg-accent-red/20 text-accent-red'
                        }`}
                      >
                        {won ? 'W' : 'L'} {g.userScore}-{g.oppScore}
                      </span>
                    ) : !g.isConference ? (
                      <button
                        onClick={() => setEditingGameId(g.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-300 hover:text-white flex items-center gap-1"
                      >
                        <ArrowLeftRight className="w-3 h-3" /> Swap
                      </button>
                    ) : (
                      <span className="text-[11px] text-zinc-500 font-semibold">Locked</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};