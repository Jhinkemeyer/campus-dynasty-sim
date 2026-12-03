import React, { useState, useMemo } from "react";
import {
  Sparkles,
  GraduationCap,
  TrendingUp,
  UserPlus,
  ArrowUpCircle,
  Briefcase,
  Check,
  Send,
  XCircle,
} from "lucide-react";
import type { OffseasonReport } from "../engine/offseason";
import type { Coach } from "../types/coach";
import { generateJobMarket } from "../engine/coachingCarousel";
import type { DivisionJumpInvite } from "../engine/realignment";

interface Props {
  report: OffseasonReport;
  onStartNextSeason: (finalCoach: Coach, selectedTeamId: string) => void;
  onAcceptDivisionJump?: (invite: DivisionJumpInvite) => void;
}

const UPGRADE_COST = 100;
const MAX_APPLICATIONS = 3;

export const OffseasonModal: React.FC<Props> = ({
  report,
  onStartNextSeason,
  onAcceptDivisionJump,
}) => {
  const [coachDraft, setCoachDraft] = useState<Coach>(report.updatedCoach);
  const currentTeam =
    report.updatedTeams.find(
      (t) => t.id === report.updatedCoach.currentTeamId,
    ) || report.updatedTeams[0];

  const [selectedTeamId, setSelectedTeamId] = useState<string>(currentTeam.id);
  const [applicationsUsed, setApplicationsUsed] = useState(0);
  const [appResults, setAppResults] = useState<
    Record<string, "offered" | "rejected">
  >({});
  const [jumpDecision, setJumpDecision] = useState<
    "PENDING" | "ACCEPTED" | "DECLINED"
  >("PENDING");

  const jobMarket = useMemo(
    () =>
      generateJobMarket(
        report.updatedCoach,
        currentTeam,
        report.updatedTeams,
        report.wins,
        report.losses,
      ),
    [report, currentTeam],
  );

  const upgradeStat = (stat: "offense" | "defense" | "recruit" | "develop") => {
    if (coachDraft.xpPoints < UPGRADE_COST || coachDraft[stat] >= 99) return;
    setCoachDraft({
      ...coachDraft,
      xpPoints: coachDraft.xpPoints - UPGRADE_COST,
      [stat]: Math.min(99, coachDraft[stat] + 1),
    });
  };

  const handleApply = (teamId: string, interestPct: number) => {
    if (applicationsUsed >= MAX_APPLICATIONS || appResults[teamId]) return;
    setApplicationsUsed((prev) => prev + 1);
    const hired = Math.random() * 100 < interestPct;
    setAppResults((prev) => ({
      ...prev,
      [teamId]: hired ? "offered" : "rejected",
    }));
  };

  const destinationTeam =
    report.updatedTeams.find((t) => t.id === selectedTeamId) || currentTeam;

  return (
    <div className="fixed inset-0 z-50 bg-bg-main overflow-y-auto">
      <div className="max-w-xl mx-auto px-4 py-6 pb-24 space-y-5">
        {/* Header Recap */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-5 text-center space-y-1">
          <div className="text-xs font-bold uppercase tracking-widest text-accent-purpleLight">
            {report.seasonYear} Season Complete
          </div>
          <h1 className="text-3xl font-black text-white">
            {report.wins} - {report.losses}
          </h1>
          <div className="text-xs text-zinc-400">
            Conference: {report.confWins}-{report.confLosses} · Earned{" "}
            <span className="text-accent-green font-bold">
              +{report.xpEarned} Coach XP
            </span>
          </div>
        </div>

        {/* Coach XP Upgrades */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <ArrowUpCircle className="w-4 h-4 text-accent-purpleLight" />
              Upgrade Coach (+1 per {UPGRADE_COST} XP)
            </div>
            <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-accent-purple/20 text-accent-purpleLight">
              {coachDraft.xpPoints} XP Available
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["offense", "Offense"],
                ["defense", "Defense"],
                ["recruit", "Recruiting"],
                ["develop", "Development"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                disabled={
                  coachDraft.xpPoints < UPGRADE_COST || coachDraft[key] >= 99
                }
                onClick={() => upgradeStat(key)}
                className="bg-zinc-900 border border-zinc-800 hover:border-accent-purple disabled:opacity-40 rounded-xl p-3 flex items-center justify-between transition"
              >
                <span className="text-xs font-semibold text-zinc-300">
                  {label}
                </span>
                <span className="text-sm font-black text-white">
                  {coachDraft[key]} +
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Culture & Mystery Potential Rolls */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-2.5">
          <div className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent-purpleLight" />
            Offseason Culture & Mystery Rolls
          </div>
          {report.mysteryEvents.length === 0 ? (
            <p className="text-xs text-zinc-500">
              Quiet summer on campus—no major mystery events triggered.
            </p>
          ) : (
            <div className="space-y-2">
              {report.mysteryEvents.map((ev, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-xl border text-xs ${
                    ev.isPositive
                      ? "bg-accent-green/10 border-accent-green/30 text-zinc-200"
                      : "bg-accent-red/10 border-accent-red/30 text-zinc-200"
                  }`}
                >
                  <span className="font-bold text-white">
                    {ev.playerName}:{" "}
                  </span>
                  {ev.text}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Improvers */}
        {report.topImprovers.length > 0 && (
          <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-2">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-accent-green" />
              Biggest Offseason Improvers
            </div>
            {report.topImprovers.map((imp, idx) => (
              <div
                key={idx}
                className="flex justify-between text-xs py-1 border-b border-zinc-800/60 last:border-0"
              >
                <span className="text-zinc-200 font-semibold">
                  {imp.playerName}
                </span>
                <span className="font-bold text-accent-green">
                  {imp.oldOvr} → {imp.newOvr} OVR (+{imp.newOvr - imp.oldOvr})
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Graduations & Incoming Freshmen */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-2">
            <div className="text-xs font-bold uppercase text-zinc-400 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4" /> Departures (
              {report.graduatedNames.length})
            </div>
            {report.graduatedNames.length === 0 ? (
              <div className="text-xs text-zinc-500">None</div>
            ) : (
              report.graduatedNames.map((name, i) => (
                <div key={i} className="text-xs text-zinc-300">
                  {name}
                </div>
              ))
            )}
          </div>

          <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-2">
            <div className="text-xs font-bold uppercase text-zinc-400 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4" /> Incoming Class (
              {report.incomingFreshmen.length})
            </div>
            {report.incomingFreshmen.map((fr) => (
              <div
                key={fr.id}
                className="text-xs text-zinc-300 flex justify-between"
              >
                <span>
                  {fr.firstName} {fr.lastName} ({fr.naturalPos})
                </span>
                <span className="font-bold text-accent-orange">
                  {fr.ratings.ovr} / {fr.ratings.pot} POT
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Rare 10-Year NCAA Division Jump Invite */}
        {report.userDivisionInvite && (
          <div className="bg-accent-purple/15 border border-accent-purple rounded-2xl p-4 space-y-3">
            <div>
              <div className="text-[11px] font-black uppercase tracking-widest text-accent-purpleLight">
                Historic NCAA Reclassification Invite
              </div>
              <div className="text-base font-black text-white mt-0.5">
                {report.userDivisionInvite.fromTier} →{" "}
                {report.userDivisionInvite.toTier} (
                {report.userDivisionInvite.targetConference})
              </div>
              <div className="text-xs text-zinc-300 mt-1">
                After a decade of sustained dominance (
                {report.userDivisionInvite.resumeSummary}), the NCAA has invited{" "}
                {report.userDivisionInvite.teamName} to move up to{" "}
                {report.userDivisionInvite.toTier}!
              </div>
            </div>

            {jumpDecision === "PENDING" ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    onAcceptDivisionJump?.(report.userDivisionInvite!);
                    setJumpDecision("ACCEPTED");
                  }}
                  className="py-2.5 rounded-xl bg-accent-green hover:bg-green-400 text-zinc-950 font-black text-xs transition"
                >
                  Accept Move to {report.userDivisionInvite.toTier}
                </button>
                <button
                  onClick={() => setJumpDecision("DECLINED")}
                  className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-zinc-300 font-bold text-xs transition"
                >
                  Stay in {report.userDivisionInvite.fromTier}
                </button>
              </div>
            ) : (
              <div className="text-xs font-bold text-accent-green">
                {jumpDecision === "ACCEPTED"
                  ? `Reclassification accepted! ${report.userDivisionInvite.teamName} will compete in ${report.userDivisionInvite.toTier} (${report.userDivisionInvite.targetConference}) next season.`
                  : `Declined — ${report.userDivisionInvite.teamName} will remain in ${report.userDivisionInvite.fromTier}.`}
              </div>
            )}
          </div>
        )}

        {/* Conference Realignment & Divisions */}
        {report.realignmentLog && report.realignmentLog.length > 0 && (
          <div className="bg-bg-card border border-accent-orange/40 rounded-2xl p-4 space-y-2">
            <div className="text-sm font-bold text-accent-orange">
              Conference Realignment & Division News
            </div>
            {report.realignmentLog.map((news, idx) => (
              <div key={idx} className="text-xs text-zinc-200">
                • {news}
              </div>
            ))}
          </div>
        )}

        {/* Coaching Carousel / Job Market */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-accent-purpleLight" />
              Coaching Carousel
            </div>
            <span className="text-[11px] font-bold text-zinc-400">
              Applications Left: {MAX_APPLICATIONS - applicationsUsed}/
              {MAX_APPLICATIONS}
            </span>
          </div>

          {/* Stay at Current Program */}
          <div
            onClick={() => setSelectedTeamId(currentTeam.id)}
            className={`p-3 rounded-xl border cursor-pointer flex items-center justify-between transition ${
              selectedTeamId === currentTeam.id
                ? "bg-accent-purple/15 border-accent-purple"
                : "bg-zinc-900 border-zinc-800 hover:border-zinc-700"
            }`}
          >
            <div>
              <div className="font-bold text-white text-xs">
                Stay at {currentTeam.name} ({currentTeam.tier})
              </div>
              <div className="text-[11px] text-zinc-400">
                PWR {currentTeam.power} · PRES {currentTeam.prestige}
              </div>
            </div>
            {selectedTeamId === currentTeam.id && (
              <Check className="w-4 h-4 text-accent-purpleLight shrink-0" />
            )}
          </div>

          {/* Open Jobs List */}
          <div className="space-y-2">
            {jobMarket.map((job) => {
              const appState = appResults[job.team.id];
              const hasOffer = job.isDirectOffer || appState === "offered";
              const isSelected = selectedTeamId === job.team.id;

              return (
                <div
                  key={job.team.id}
                  onClick={() => hasOffer && setSelectedTeamId(job.team.id)}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition ${
                    hasOffer ? "cursor-pointer" : ""
                  } ${
                    isSelected
                      ? "bg-accent-purple/15 border-accent-purple"
                      : "bg-zinc-900 border-zinc-800"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-[10px] text-white shrink-0"
                      style={{ backgroundColor: job.team.primaryColor }}
                    >
                      {job.team.abbreviation}
                    </div>
                    <div>
                      <div className="font-bold text-white text-xs flex items-center gap-1.5 flex-wrap">
                        <span>{job.team.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                          {job.team.tier}
                        </span>
                        {job.isDirectOffer && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-green/20 text-accent-green font-bold">
                            Direct Approach
                          </span>
                        )}
                        {job.isAlmaMater && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-orange/20 text-accent-orange font-bold">
                            Alma Mater
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        PWR {job.team.power} · PRES {job.team.prestige} ·
                        Interest:{" "}
                        <span
                          className={`font-bold ${
                            job.interestPct >= 90
                              ? "text-accent-green"
                              : job.interestPct >= 50
                                ? "text-accent-orange"
                                : "text-accent-red"
                          }`}
                        >
                          {job.interestPct}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Action / Status */}
                  <div className="shrink-0">
                    {isSelected ? (
                      <span className="text-xs font-bold text-accent-purpleLight flex items-center gap-1">
                        <Check className="w-4 h-4" /> Selected
                      </span>
                    ) : hasOffer ? (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-accent-green/20 text-accent-green">
                        Offer Ready
                      </span>
                    ) : appState === "rejected" ? (
                      <span className="text-[11px] font-bold text-accent-red flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Rejected
                      </span>
                    ) : (
                      <button
                        disabled={applicationsUsed >= MAX_APPLICATIONS}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleApply(job.team.id, job.interestPct);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-accent-purple disabled:opacity-35 text-white text-xs font-bold flex items-center gap-1 transition"
                      >
                        <Send className="w-3 h-3" /> Apply
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <button
          onClick={() =>
            onStartNextSeason(
              { ...coachDraft, currentTeamId: selectedTeamId },
              selectedTeamId,
            )
          }
          className="w-full py-4 rounded-2xl bg-accent-purple hover:bg-accent-purpleLight text-white font-bold text-sm shadow-lg shadow-accent-purple/25 transition"
        >
          {selectedTeamId === currentTeam.id
            ? `Begin ${report.seasonYear + 1} Season at ${currentTeam.name}`
            : `Accept Job & Begin ${report.seasonYear + 1} at ${destinationTeam.name}`}
        </button>
      </div>
    </div>
  );
};
