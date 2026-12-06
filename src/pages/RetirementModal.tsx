import React, { useState, useMemo } from "react";
import { Trophy, Award, Users, ArrowRight, X } from "lucide-react";
import type { Coach } from "../types/coach";
import type { Team } from "../types/team";
import {
  calculateHofIndex,
  createLegacySuccessor,
  getPrimaryTeamName,
} from "../engine/hallOfFame";

interface Props {
  coach: Coach;
  currentTeam: Team;
  allTeams: Team[];
  seasonYear: number;
  isAgePrompt?: boolean;
  onConfirmSuccession: (nextCoach: Coach, startingTeamId: string) => void;
  onCancel: () => void;
}

export const RetirementModal: React.FC<Props> = ({
  coach,
  currentTeam,
  allTeams,
  seasonYear,
  isAgePrompt,
  onConfirmSuccession,
  onCancel,
}) => {
  const hof = useMemo(() => calculateHofIndex(coach), [coach]);
  const primaryTeam = useMemo(
    () => getPrimaryTeamName(coach, currentTeam),
    [coach, currentTeam],
  );

  const [mode, setMode] = useState<"HEIR" | "FORMER_PLAYER">("HEIR");
  const [firstName, setFirstName] = useState(
    mode === "HEIR" ? "Jordan" : "Marcus",
  );
  const [lastName, setLastName] = useState(coach.lastName);
  const [relationLabel, setRelationLabel] = useState("Son");

  // Starting job options: inherit current program or start fresh at a JUCO/D3/D2/low-D1 school
  const jobOptions = useMemo(() => {
    const others = allTeams
      .filter((t) => t.id !== currentTeam.id && t.prestige <= 58)
      .sort(() => Math.random() - 0.5)
      .slice(0, 5);
    return [currentTeam, ...others];
  }, [allTeams, currentTeam]);

  const [selectedTeamId, setSelectedTeamId] = useState(currentTeam.id);

  const handlePassTorch = () => {
    const startingTeam =
      allTeams.find((t) => t.id === selectedTeamId) || currentTeam;
    const nextCoach = createLegacySuccessor({
      prevCoach: coach,
      prevTeam: currentTeam,
      retiredYear: seasonYear,
      mode,
      firstName,
      lastName,
      relationLabel,
      startingTeam,
    });
    onConfirmSuccession(nextCoach, startingTeam.id);
  };

  return (
    <div className="fixed inset-0 z-50 bg-bg-main/95 overflow-y-auto">
      <div className="max-w-xl mx-auto px-4 py-6 pb-24 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-black uppercase tracking-widest text-amber-400">
              {isAgePrompt
                ? `Age ${coach.age} Career Milestone`
                : "Retirement & Legacy"}
            </div>
            <h1 className="text-2xl font-black text-white">
              Hall of Fame Ceremony
            </h1>
          </div>
          <button
            onClick={onCancel}
            className="p-2 rounded-xl bg-bg-card border border-zinc-800 text-zinc-400 hover:text-white"
            title="Keep Coaching"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* HOF Induction Card */}
        <div
          className={`rounded-2xl p-5 border text-center space-y-2 ${
            hof.inducted
              ? "bg-amber-500/10 border-amber-500/50"
              : "bg-bg-card border-zinc-800"
          }`}
        >
          <div className="flex justify-center">
            {hof.inducted ? (
              <Trophy className="w-10 h-10 text-amber-400" />
            ) : (
              <Award className="w-10 h-10 text-accent-purpleLight" />
            )}
          </div>
          <div className="text-xl font-black text-white">
            Coach {coach.firstName} {coach.lastName}
          </div>
          <div className="text-xs text-zinc-400">
            {coach.careerWins}-{coach.careerLosses} Career ·{" "}
            {coach.championships || 0} Titles · Best known for {primaryTeam}
          </div>
          <div className="pt-2">
            <span
              className={`inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                hof.inducted
                  ? "bg-amber-400 text-zinc-950"
                  : "bg-zinc-800 text-zinc-200"
              }`}
            >
              {hof.inducted
                ? `Inducted: ${hof.tier} (${hof.score} HOF)`
                : `${hof.tier} (${hof.score} / 65 HOF)`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-3 text-left text-[11px]">
            {hof.breakdown.map((row) => (
              <div
                key={row.label}
                className="flex justify-between bg-zinc-900/70 rounded-lg px-2.5 py-1.5"
              >
                <span className="text-zinc-400">{row.label}</span>
                <span className="font-bold text-white">+{row.pts}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Legacy Coach Succession */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Users className="w-4 h-4 text-accent-purpleLight" />
            Pass the Torch (Generation {(coach.generation || 1) + 1})
          </div>
          <p className="text-xs text-zinc-400">
            Your universe, team histories, facilities, and retired legends stay
            intact while a new coach takes over.
          </p>

          {/* Heir vs Former Player */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMode("HEIR");
                setLastName(coach.lastName);
              }}
              className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                mode === "HEIR"
                  ? "bg-accent-purple/20 border-accent-purple text-white"
                  : "bg-zinc-900 border-zinc-800 text-zinc-400"
              }`}
            >
              Family Heir
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("FORMER_PLAYER");
                setLastName("Vance");
              }}
              className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                mode === "FORMER_PLAYER"
                  ? "bg-accent-purple/20 border-accent-purple text-white"
                  : "bg-zinc-900 border-zinc-800 text-zinc-400"
              }`}
            >
              Former Player
            </button>
          </div>

          {/* Name & Relation Inputs */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="text-[10px] text-zinc-400 uppercase font-bold">
                First Name
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-400 uppercase font-bold">
                Last Name
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white"
              />
            </div>
          </div>

          {mode === "HEIR" && (
            <div className="flex gap-1.5">
              {["Son", "Daughter", "Nephew", "Niece", "Grandchild"].map(
                (rel) => (
                  <button
                    key={rel}
                    type="button"
                    onClick={() => setRelationLabel(rel)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                      relationLabel === rel
                        ? "bg-zinc-200 text-zinc-950 border-zinc-200"
                        : "bg-zinc-900 text-zinc-400 border-zinc-800"
                    }`}
                  >
                    {rel}
                  </button>
                ),
              )}
            </div>
          )}

          {/* Starting Program Picker */}
          <div className="space-y-1.5">
            <div className="text-[10px] text-zinc-400 uppercase font-bold">
              Starting Program
            </div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {jobOptions.map((t) => {
                const active = selectedTeamId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTeamId(t.id)}
                    className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-left transition ${
                      active
                        ? "bg-accent-purple/15 border-accent-purple"
                        : "bg-zinc-900 border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        {t.name}{" "}
                        {t.id === currentTeam.id && (
                          <span className="text-[10px] text-accent-green ml-1">
                            (Inherit Program)
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {t.tier} · {t.conferenceId} · PRES {t.prestige}
                      </div>
                    </div>
                    <span className="text-xs font-black text-zinc-300">
                      PWR {t.power}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={onCancel}
            className="py-3.5 rounded-2xl bg-bg-card border border-zinc-700 hover:bg-zinc-800 text-zinc-200 font-bold text-sm transition"
          >
            Coach One More Year
          </button>
          <button
            onClick={handlePassTorch}
            className="py-3.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-sm flex items-center justify-center gap-1.5 transition"
          >
            <span>Retire &amp; Pass Torch</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};