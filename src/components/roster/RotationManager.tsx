import React from "react";
import { Sliders, Shield, Sparkles, AlertTriangle, Lock } from "lucide-react";
import type { Player, Position } from "../../types/player";
import type { OffensiveScheme } from "../../types/team";
import {
  calculateEffectiveRating,
  getPositionalModifiers,
} from "../../engine/positionalFluidity";

interface Props {
  roster: Player[];
  scheme: OffensiveScheme;
  enableRedshirting: boolean;
  seasonStarted: boolean;
  isPreseason?: boolean;
  onToggleRedshirt?: (playerId: string) => void;
  onUpdatePlayer: (playerId: string, updates: Partial<Player>) => void;
  onSetStarter: (slot: Position, playerId: string) => void;
  onAutoBalance: () => void;
}

const SLOTS: Position[] = ["PG", "SG", "SF", "PF", "C"];

const USAGE_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "1 (Role)",
  2: "2 (Low)",
  3: "3 (Bal)",
  4: "4 (High)",
  5: "5 (Star)",
};

export const RotationManager: React.FC<Props> = ({
  roster,
  scheme,
  enableRedshirting,
  seasonStarted,
  onUpdatePlayer,
  onSetStarter,
  onAutoBalance,
}) => {
  const activePlayers = roster.filter((p) => !p.isRedshirt);
  const totalMinutes = activePlayers.reduce(
    (sum, p) => sum + p.targetMinutes,
    0,
  );

  // Determine current starter for each of the 5 slots
  const startersBySlot: Partial<Record<Position, Player>> = {};
  const assignedStarterIds = new Set<string>();

  SLOTS.forEach((slot) => {
    const explicit = activePlayers.find(
      (p) =>
        p.isStarter && p.assignedSlot === slot && !assignedStarterIds.has(p.id),
    );
    if (explicit) {
      startersBySlot[slot] = explicit;
      assignedStarterIds.add(explicit.id);
    }
  });

  // Fallback for any empty slot (e.g., fresh save or after graduation)
  SLOTS.forEach((slot) => {
    if (!startersBySlot[slot]) {
      const fallback = activePlayers
        .filter((p) => !assignedStarterIds.has(p.id))
        .sort((a, b) => {
          const aMatch = a.naturalPos === slot ? 1 : 0;
          const bMatch = b.naturalPos === slot ? 1 : 0;
          return bMatch - aMatch || b.ratings.ovr - a.ratings.ovr;
        })[0];
      if (fallback) {
        startersBySlot[slot] = fallback;
        assignedStarterIds.add(fallback.id);
      }
    }
  });

  const sortedRoster = [...roster].sort((a, b) => {
    if (a.isRedshirt !== b.isRedshirt) return a.isRedshirt ? 1 : -1;
    const aStart = assignedStarterIds.has(a.id) ? 1 : 0;
    const bStart = assignedStarterIds.has(b.id) ? 1 : 0;
    if (aStart !== bStart) return bStart - aStart;
    return b.targetMinutes - a.targetMinutes || b.ratings.ovr - a.ratings.ovr;
  });

  const minutesColor =
    totalMinutes === 200
      ? "text-accent-green"
      : Math.abs(200 - totalMinutes) <= 10
        ? "text-accent-orange"
        : "text-accent-red";

  return (
    <div className="space-y-4">
      {/* Top 200-Minute Tracker Card */}
      <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-accent-purpleLight" />
              Depth Chart & Rotation
            </div>
            <div className="text-xs text-zinc-400 mt-0.5">
              Set your Starting 5 by position. Out-of-position players take live
              stat hits.
            </div>
          </div>
          <button
            onClick={onAutoBalance}
            className="px-3 py-1.5 rounded-xl bg-accent-purple/20 border border-accent-purple/40 text-accent-purpleLight text-xs font-bold hover:bg-accent-purple/30 transition flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Auto-200
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-bold">
            <span className="text-zinc-400">Allocated Game Minutes</span>
            <span className={minutesColor}>{totalMinutes} / 200 MIN</span>
          </div>
          <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
            <div
              className={`h-full transition-all ${
                totalMinutes === 200
                  ? "bg-accent-green"
                  : totalMinutes > 200
                    ? "bg-accent-red"
                    : "bg-accent-purple"
              }`}
              style={{ width: `${Math.min(100, (totalMinutes / 200) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Positional Starting 5 Card */}
      <div className="bg-bg-card border border-accent-purple/30 rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-accent-purpleLight">
            Starting 5 Depth Chart
          </span>
          {seasonStarted && enableRedshirting && (
            <span className="text-[10px] text-zinc-500 flex items-center gap-1">
              <Lock className="w-3 h-3" /> Redshirts locked (Season underway)
            </span>
          )}
        </div>

        <div className="space-y-2">
          {SLOTS.map((slot) => {
            const starter = startersBySlot[slot];
            const mods = starter ? getPositionalModifiers(starter, slot) : null;
            const fluid = starter
              ? calculateEffectiveRating(starter, slot, scheme)
              : null;

            return (
              <div
                key={slot}
                className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="w-9 text-center py-1 rounded-lg bg-accent-purple/20 text-accent-purpleLight font-black text-xs shrink-0">
                    {slot}
                  </span>
                  <select
                    value={starter?.id || ""}
                    onChange={(e) => onSetStarter(slot, e.target.value)}
                    className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white"
                  >
                    {activePlayers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.firstName} {p.lastName} ({p.naturalPos} ·{" "}
                        {Math.floor(p.heightInches / 12)}'{p.heightInches % 12}"
                        · {p.ratings.ovr} OVR)
                      </option>
                    ))}
                  </select>
                  {fluid && (
                    <span className="text-xs font-black text-white w-14 text-right shrink-0">
                      {fluid.effectiveOvr} OVR
                    </span>
                  )}
                </div>

                {mods?.warning && (
                  <div className="text-[11px] text-accent-orange flex items-center gap-1.5 pl-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>{mods.warning}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Full Roster Minutes, Usage & Redshirts */}
      <div className="space-y-2.5">
        {sortedRoster.map((p) => {
          const isStarter = assignedStarterIds.has(p.id);
          const fluid = calculateEffectiveRating(p, p.assignedSlot, scheme);
          const canRedshirt =
            enableRedshirting && !p.hasUsedRedshirt && !seasonStarted;

          return (
            <div
              key={p.id}
              className={`bg-bg-card border rounded-2xl p-3.5 space-y-3 transition ${
                p.isRedshirt
                  ? "border-zinc-800/50 opacity-65"
                  : isStarter
                    ? "border-accent-purple/40"
                    : "border-zinc-800/80"
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-sm">
                      {p.firstName} {p.lastName}
                    </span>
                    {isStarter && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-purple/25 text-accent-purpleLight font-bold uppercase">
                        Starter ({p.assignedSlot})
                      </span>
                    )}
                    {p.isRedshirt && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 font-bold uppercase">
                        Redshirt
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    {p.classYear} · Nat {p.naturalPos} (
                    {Math.floor(p.heightInches / 12)}'{p.heightInches % 12}") ·{" "}
                    {fluid.effectiveOvr} OVR · {p.archetype}
                  </div>
                </div>

                {canRedshirt && (
                  <button
                    onClick={() =>
                      onUpdatePlayer(p.id, {
                        isRedshirt: !p.isRedshirt,
                        isStarter: false,
                        targetMinutes: !p.isRedshirt ? 0 : 10,
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center gap-1 ${
                      p.isRedshirt
                        ? "bg-red-500/20 border-red-500/50 text-red-300"
                        : "bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-white"
                    }`}
                  >
                    <Shield className="w-3 h-3" />
                    {p.isRedshirt ? "Un-Redshirt" : "Redshirt"}
                  </button>
                )}
              </div>

              {!p.isRedshirt && (
                <div className="space-y-2.5 pt-1 border-t border-zinc-800/60">
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-semibold text-zinc-400 w-14">
                      {p.targetMinutes} MIN
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      value={p.targetMinutes}
                      onChange={(e) => {
                        const requested = Number(e.target.value);
                        const maxAllowed = Math.min(
                          40,
                          Math.max(0, 200 - (totalMinutes - p.targetMinutes)),
                        );
                        onUpdatePlayer(p.id, {
                          targetMinutes: Math.min(requested, maxAllowed),
                        });
                      }}
                      className="flex-1 accent-accent-purple"
                    />
                  </div>a

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-400">
                      Usage
                    </span>
                    <div className="grid grid-cols-5 gap-1 flex-1 max-w-[260px]">
                      {([1, 2, 3, 4, 5] as const).map((weight) => (
                        <button
                          key={weight}
                          onClick={() =>
                            onUpdatePlayer(p.id, { usageWeight: weight })
                          }
                          title={USAGE_LABELS[weight]}
                          className={`py-1 rounded-lg text-[11px] font-bold border transition ${
                            p.usageWeight === weight
                              ? "bg-accent-purple text-white border-accent-purple"
                              : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white"
                          }`}
                        >
                          {weight}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
