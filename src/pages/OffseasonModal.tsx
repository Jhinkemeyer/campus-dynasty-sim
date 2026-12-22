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
  Award,
  Trophy,
  Flame,
  DollarSign,
  Swords,
} from "lucide-react";
import type { OffseasonReport } from "../engine/offseason";
import type { Coach, CoachMasteryBadge, FocusCampId } from "../types/coach";
import { generateJobMarket } from "../engine/coachingCarousel";
import type {
  DivisionJumpInvite,
  ConferenceUpgradeInvite,
} from "../engine/realignment";
import {
  MASTERY_BADGES,
  BADGE_UPGRADE_COSTS,
  getBadgeTier,
  getBadgeTierLabel,
  FOCUS_CAMPS,
  getAssistantStaff,
  getStaffUpgradeCost,
} from "../engine/endgameSinks";

interface Props {
  report: OffseasonReport;
  onStartNextSeason: (finalCoach: Coach, selectedTeamId: string) => void;
  onAcceptDivisionJump?: (invite: DivisionJumpInvite) => void;
  onAcceptConferenceUpgrade?: (invite: ConferenceUpgradeInvite) => void;
}

const UPGRADE_COST = 100;
const MAX_APPLICATIONS = 3;

export const OffseasonModal: React.FC<Props> = ({
  report,
  onStartNextSeason,
  onAcceptDivisionJump,
  onAcceptConferenceUpgrade, // <-- add this line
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
  const [confDecision, setConfDecision] = useState<
    "PENDING" | "ACCEPTED" | "DECLINED"
  >("PENDING");

  const [showFullDraft, setShowFullDraft] = useState(false);
  const isFired = report.jobSecurity?.status === "FIRED";
  const [acceptedBuyGameId, setAcceptedBuyGameId] = useState<string>("");
  const [selectedRivalId, setSelectedRivalId] = useState<string>(
    report.updatedCoach.rivalTeamId || "",
  );

  const userWonCoty = Boolean(
    report.seasonRecap?.awards.some(
      (a) => a.award === "Coach of the Year" && a.isUserTeam,
    ),
  );

  const jobMarket = useMemo(
    () =>
      generateJobMarket(
        report.updatedCoach,
        currentTeam,
        report.updatedTeams,
        report.wins,
        report.losses,
        {
          wonCoty: userWonCoty,
          wonConfTitle: report.postseasonSummary?.userWonConf,
          wonNatlTitle: report.postseasonSummary?.userWonNatl,
        },
      ),
    [report, currentTeam, userWonCoty],
  );

  const upgradeStat = (stat: "offense" | "defense" | "recruit" | "develop") => {
    if (coachDraft.xpPoints < UPGRADE_COST || coachDraft[stat] >= 99) return;
    setCoachDraft({
      ...coachDraft,
      xpPoints: coachDraft.xpPoints - UPGRADE_COST,
      [stat]: Math.min(99, coachDraft[stat] + 1),
    });
  };

  const handleUpgradeBadge = (badge: CoachMasteryBadge) => {
    const curTier = getBadgeTier(coachDraft, badge);
    if (curTier >= 3) return;
    const cost = BADGE_UPGRADE_COSTS[curTier];
    if (coachDraft.xpPoints < cost) return;
    const nextTier = (curTier + 1) as 1 | 2 | 3;
    const nextBadges = coachDraft.badges.includes(badge)
      ? coachDraft.badges
      : [...coachDraft.badges, badge];
    setCoachDraft({
      ...coachDraft,
      xpPoints: coachDraft.xpPoints - cost,
      badges: nextBadges,
      badgeTiers: { ...(coachDraft.badgeTiers || {}), [badge]: nextTier },
    });
  };

  const handleSelectCamp = (campId: FocusCampId, xpCost: number) => {
    if (coachDraft.activeFocusCamp || coachDraft.xpPoints < xpCost) return;
    setCoachDraft({
      ...coachDraft,
      xpPoints: coachDraft.xpPoints - xpCost,
      activeFocusCamp: campId,
    });
  };

  const handleUpgradeStaff = (
    role: "offCoord" | "defCoord" | "recruitingAce",
  ) => {
    const staff = getAssistantStaff(coachDraft);
    const cur = staff[role];
    if (cur >= 3) return;
    const cost = getStaffUpgradeCost(cur);
    if ((coachDraft.programFunds || 0) < cost) return;
    setCoachDraft({
      ...coachDraft,
      programFunds: (coachDraft.programFunds || 0) - cost,
      assistantStaff: { ...staff, [role]: cur + 1 },
    });
  };

  const handleBuyNilWarChest = () => {
    const cost = 200;
    if ((coachDraft.programFunds || 0) < cost) return;
    setCoachDraft({
      ...coachDraft,
      programFunds: (coachDraft.programFunds || 0) - cost,
      nilWarChestPts: (coachDraft.nilWarChestPts || 0) + 25,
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
            {report.boosterFunds ? (
              <>
                {" "}
                ·{" "}
                <span className="text-amber-400 font-bold">
                  +${report.boosterFunds}K Boosters
                </span>
              </>
            ) : null}
          </div>
        </div>

        {/* AD Job Security & Hot Seat Status */}
        {report.jobSecurity && (
          <div
            className={`rounded-2xl p-4 border space-y-1 ${
              report.jobSecurity.status === "FIRED"
                ? "bg-red-500/15 border-red-500"
                : report.jobSecurity.status === "HOT_SEAT"
                  ? "bg-accent-red/10 border-accent-red/50"
                  : report.jobSecurity.status === "WARM"
                    ? "bg-accent-orange/10 border-accent-orange/40"
                    : "bg-bg-card border-zinc-800"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5 text-white">
                <Flame className="w-4 h-4 text-accent-orange" />
                {report.jobSecurity.status === "FIRED"
                  ? "TERMINATED BY ATHLETIC DIRECTOR"
                  : `AD Job Security: ${report.jobSecurity.newSecurity}/100`}
              </div>
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded ${
                  report.jobSecurity.delta >= 0
                    ? "bg-accent-green/20 text-accent-green"
                    : "bg-accent-red/20 text-accent-red"
                }`}
              >
                {report.jobSecurity.delta >= 0
                  ? `+${report.jobSecurity.delta}`
                  : report.jobSecurity.delta}
              </span>
            </div>
            <div className="text-xs text-zinc-300">
              {report.jobSecurity.summary}
            </div>
          </div>
        )}

        {/* Postseason Championship Banner */}
        {report.postseasonSummary &&
          (report.postseasonSummary.natlChampName ||
            report.postseasonSummary.confChampName) && (
            <div className="bg-bg-card border border-accent-orange/40 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-black uppercase tracking-widest text-accent-orange flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                {report.seasonYear} Champions
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {report.postseasonSummary.confChampName && (
                  <div
                    className={`p-2.5 rounded-xl border ${
                      report.postseasonSummary.userWonConf
                        ? "bg-accent-green/15 border-accent-green/50"
                        : "bg-zinc-900 border-zinc-800"
                    }`}
                  >
                    <div className="text-[10px] uppercase text-zinc-400 font-bold">
                      Conference Champion
                    </div>
                    <div className="font-black text-white mt-0.5">
                      {report.postseasonSummary.confChampName}
                    </div>
                  </div>
                )}
                {report.postseasonSummary.natlChampName && (
                  <div
                    className={`p-2.5 rounded-xl border ${
                      report.postseasonSummary.userWonNatl
                        ? "bg-accent-green/15 border-accent-green/50"
                        : "bg-zinc-900 border-zinc-800"
                    }`}
                  >
                    <div className="text-[10px] uppercase text-zinc-400 font-bold">
                      National / Postseason Champion
                    </div>
                    <div className="font-black text-white mt-0.5">
                      {report.postseasonSummary.natlChampName}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

        {/* Season Awards Ceremony */}
        {report.seasonRecap && report.seasonRecap.awards.length > 0 && (
          <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-accent-orange" />
              {report.seasonYear} {report.seasonRecap.tier} National Awards
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {report.seasonRecap.awards.map((aw) => (
                <div
                  key={aw.award}
                  className={`p-3 rounded-xl border space-y-1 ${
                    aw.isUserTeam
                      ? "bg-accent-purple/15 border-accent-purple"
                      : "bg-zinc-900 border-zinc-800"
                  }`}
                >
                  <div className="text-[10px] font-black uppercase tracking-wider text-accent-orange">
                    {aw.award}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-5 h-5 rounded flex items-center justify-center text-[8px] font-black text-white shrink-0"
                      style={{ backgroundColor: aw.teamColor }}
                    >
                      {aw.teamAbbr}
                    </span>
                    <span className="text-xs font-bold text-white truncate">
                      {aw.name}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {aw.teamName}
                  </div>
                  <div className="text-[10px] font-semibold text-zinc-300">
                    {aw.statLine}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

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

        {/* Coach Mastery Badges (XP Sink) */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-sm font-bold text-white">
              Coach Mastery Badges
            </div>
            <span className="text-[11px] font-bold text-accent-purpleLight">
              {coachDraft.xpPoints} XP
            </span>
          </div>
          <div className="space-y-2">
            {MASTERY_BADGES.map((b) => {
              const tier = getBadgeTier(coachDraft, b.id);
              const cost = BADGE_UPGRADE_COSTS[tier];
              const maxed = tier >= 3;
              const nextEffect = b.tierEffects[Math.min(2, tier)];
              return (
                <div
                  key={b.id}
                  className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="text-xs min-w-0">
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <span>{b.name}</span>
                      <span
                        className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${
                          tier === 3
                            ? "bg-amber-400 text-zinc-950"
                            : tier === 2
                              ? "bg-zinc-300 text-zinc-950"
                              : tier === 1
                                ? "bg-amber-700/60 text-amber-200"
                                : "bg-zinc-800 text-zinc-400"
                        }`}
                      >
                        {getBadgeTierLabel(tier)}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {maxed ? b.tierEffects[2] : `Next: ${nextEffect}`}
                    </div>
                  </div>
                  <button
                    disabled={maxed || coachDraft.xpPoints < cost}
                    onClick={() => handleUpgradeBadge(b.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-accent-purple hover:bg-accent-purpleLight disabled:opacity-35 text-white text-[11px] font-bold shrink-0 transition"
                  >
                    {maxed ? "Gold" : `${cost} XP`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Summer Focus Camp (1-Year XP Sink) */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-sm font-bold text-white">
              Summer Focus Camp (1-Year Boost)
            </div>
            <span className="text-[11px] text-zinc-400">
              {coachDraft.activeFocusCamp ? "Selected" : "Pick 1"}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {FOCUS_CAMPS.map((camp) => {
              const active = coachDraft.activeFocusCamp === camp.id;
              return (
                <button
                  key={camp.id}
                  type="button"
                  disabled={
                    Boolean(coachDraft.activeFocusCamp) ||
                    coachDraft.xpPoints < camp.xpCost
                  }
                  onClick={() => handleSelectCamp(camp.id, camp.xpCost)}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    active
                      ? "bg-accent-green/15 border-accent-green"
                      : "bg-zinc-900 border-zinc-800 hover:border-accent-purple disabled:opacity-40"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span>{camp.name}</span>
                    <span className="text-[10px] text-accent-purpleLight">
                      {active ? "Active" : `${camp.xpCost} XP`}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    {camp.effect}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Assistant Coaching Staff & NIL War Chest (Booster Sink) */}
        {(() => {
          const staff = getAssistantStaff(coachDraft);
          const funds = coachDraft.programFunds || 0;
          const roles = [
            {
              key: "offCoord" as const,
              label: "Offensive Coordinator",
              stars: staff.offCoord,
              effect: `+${staff.offCoord * 2} effective coach offense`,
            },
            {
              key: "defCoord" as const,
              label: "Defensive Coordinator",
              stars: staff.defCoord,
              effect: `+${staff.defCoord * 2} effective coach defense`,
            },
            {
              key: "recruitingAce" as const,
              label: "Recruiting Ace",
              stars: staff.recruitingAce,
              effect: `+${staff.recruitingAce * 15} offseason recruiting pts`,
            },
          ];
          return (
            <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold text-white">
                  Assistant Staff &amp; NIL War Chest
                </div>
                <span className="text-xs font-black text-accent-green">
                  ${funds}K Treasury
                </span>
              </div>
              <div className="space-y-2">
                {roles.map((r) => {
                  const cost = getStaffUpgradeCost(r.stars);
                  const maxed = r.stars >= 3;
                  return (
                    <div
                      key={r.key}
                      className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="text-xs">
                        <div className="font-bold text-white">
                          {r.label}{" "}
                          <span className="text-amber-400">
                            {"★".repeat(r.stars)}
                            {"☆".repeat(3 - r.stars)}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {r.effect}
                        </div>
                      </div>
                      <button
                        disabled={maxed || funds < cost}
                        onClick={() => handleUpgradeStaff(r.key)}
                        className="px-2.5 py-1.5 rounded-lg bg-accent-purple hover:bg-accent-purpleLight disabled:opacity-35 text-white text-[11px] font-bold shrink-0 transition"
                      >
                        {maxed ? "Maxed" : `$${cost}K`}
                      </button>
                    </div>
                  );
                })}
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 flex items-center justify-between gap-2">
                  <div className="text-xs">
                    <div className="font-bold text-white">
                      NIL War Chest Boost
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      +25 Recruiting Pts for next class (Active: +
                      {coachDraft.nilWarChestPts || 0} pts)
                    </div>
                  </div>
                  <button
                    disabled={funds < 200}
                    onClick={handleBuyNilWarChest}
                    className="px-2.5 py-1.5 rounded-lg bg-accent-green hover:bg-green-400 disabled:opacity-35 text-zinc-950 text-[11px] font-black shrink-0 transition"
                  >
                    $200K
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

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

        {/* Departures ("Where Are They Now?") & Incoming Freshmen */}
        <div className="space-y-3">
          <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-2.5">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-accent-purpleLight" />
              Where Are They Now? ({report.graduatedNames.length} Departures)
            </div>
            {report.seasonRecap &&
            report.seasonRecap.departingOutcomes.length > 0 ? (
              <div className="space-y-2">
                {report.seasonRecap.departingOutcomes.map((dep) => (
                  <div
                    key={dep.playerId}
                    className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-start justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-white">
                        {dep.playerName}{" "}
                        <span className="text-zinc-400 font-normal">
                          ({dep.classYear} {dep.pos} · {dep.ovr} OVR)
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-300">
                        {dep.outcome}
                      </div>
                    </div>
                    <span
                      className={`text-[9px] font-black uppercase px-2 py-0.5 rounded shrink-0 ${
                        dep.badge === "NBA"
                          ? "bg-accent-green/20 text-accent-green"
                          : dep.badge === "PRO"
                            ? "bg-accent-orange/20 text-accent-orange"
                            : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {dep.badge}
                    </span>
                  </div>
                ))}
              </div>
            ) : report.graduatedNames.length === 0 ? (
              <div className="text-xs text-zinc-500">
                No graduating players this offseason.
              </div>
            ) : (
              report.graduatedNames.map((name, i) => (
                <div key={i} className="text-xs text-zinc-300">
                  {name}
                </div>
              ))
            )}
          </div>

          {report.incomingFreshmen.length > 0 && (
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
          )}
        </div>

        {/* NBA Draft Board */}
        {report.seasonRecap && report.seasonRecap.draftBoard.length > 0 && (
          <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-accent-green" />
                {report.seasonYear} NBA Draft
              </div>
              {report.seasonRecap.userDraftees.length > 0 && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded bg-accent-green/20 text-accent-green">
                  {report.seasonRecap.userDraftees.length} Drafted From Your
                  Program!
                </span>
              )}
            </div>

            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {(showFullDraft
                ? report.seasonRecap.draftBoard
                : report.seasonRecap.draftBoard.slice(0, 14)
              ).map((pick) => (
                <div
                  key={pick.playerId}
                  className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                    pick.isUserTeam
                      ? "bg-accent-purple/15 border-accent-purple"
                      : "bg-zinc-900 border-zinc-800/80"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] font-black text-accent-orange w-7 shrink-0">
                      #{pick.pick}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">
                        {pick.playerName}{" "}
                        <span className="text-zinc-400 font-normal text-[11px]">
                          ({pick.pos} · {pick.teamAbbr})
                        </span>
                        <span
                          className={`ml-1.5 text-[9px] font-black px-1.5 py-0.5 rounded ${
                            pick.tier === "D1"
                              ? "bg-zinc-800 text-zinc-300"
                              : "bg-accent-orange/20 text-accent-orange"
                          }`}
                        >
                          {pick.tier}
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        {pick.nbaTeam} · R{pick.round}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-zinc-300 shrink-0">
                    {pick.ovr} OVR
                  </span>
                </div>
              ))}
            </div>

            {report.seasonRecap.draftBoard.length > 14 && (
              <button
                type="button"
                onClick={() => setShowFullDraft((prev) => !prev)}
                className="w-full py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-zinc-300 transition"
              >
                {showFullDraft
                  ? "Show Lottery Only (Top 14)"
                  : `View Full 2-Round Draft (${report.seasonRecap.draftBoard.length} Picks)`}
              </button>
            )}
          </div>
        )}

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

        {/* Interactive Conference Upgrade Invite */}
        {report.userConferenceInvite && (
          <div className="bg-sky-500/15 border border-sky-400/60 rounded-2xl p-4 space-y-3">
            <div>
              <div className="text-[11px] font-black uppercase tracking-widest text-sky-300">
                Conference Expansion Invite
              </div>
              <div className="text-base font-black text-white mt-0.5">
                {report.userConferenceInvite.fromConference} →{" "}
                {report.userConferenceInvite.toConference} (
                {report.userConferenceInvite.tier})
              </div>
              <div className="text-xs text-zinc-300 mt-1">
                Following your recent dominance (
                {report.userConferenceInvite.resumeSummary}), the{" "}
                {report.userConferenceInvite.toConference} has formally invited{" "}
                {report.userConferenceInvite.teamName} to join!
              </div>
            </div>

            {confDecision === "PENDING" ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    onAcceptConferenceUpgrade?.(report.userConferenceInvite!);
                    setConfDecision("ACCEPTED");
                  }}
                  className="py-2.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-zinc-950 font-black text-xs transition"
                >
                  Join {report.userConferenceInvite.toConference}
                </button>
                <button
                  onClick={() => setConfDecision("DECLINED")}
                  className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-zinc-300 font-bold text-xs transition"
                >
                  Stay in {report.userConferenceInvite.fromConference}
                </button>
              </div>
            ) : (
              <div className="text-xs font-bold text-sky-300">
                {confDecision === "ACCEPTED"
                  ? `Accepted! ${report.userConferenceInvite.teamName} will compete in ${report.userConferenceInvite.toConference} next season (+3 Prestige).`
                  : `Declined — ${report.userConferenceInvite.teamName} will remain in ${report.userConferenceInvite.fromConference}.`}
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

        {/* Offseason Buy Game Invites */}
        {!isFired &&
          report.buyGameInvites &&
          report.buyGameInvites.length > 0 && (
            <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-2.5">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-accent-green" />
                Guarantee (Buy Game) Invites
              </div>
              <div className="text-[11px] text-zinc-400">
                Accept 1 road Guarantee Game for next season to bank instant
                program funds &amp; XP.
              </div>
              <div className="space-y-2">
                {report.buyGameInvites.map((inv) => {
                  const accepted = acceptedBuyGameId === inv.oppTeam.id;
                  const cantAfford =
                    inv.guaranteedFunds < 0 &&
                    (coachDraft.programFunds || 0) <
                      Math.abs(inv.guaranteedFunds);
                  const prefix =
                    inv.inviteType === "HOST_BUY"
                      ? "Host"
                      : inv.inviteType === "CLASSIC"
                        ? "Classic vs"
                        : "@";
                  return (
                    <div
                      key={inv.id}
                      onClick={() =>
                        !cantAfford &&
                        setAcceptedBuyGameId(accepted ? "" : inv.oppTeam.id)
                      }
                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition ${
                        cantAfford
                          ? "opacity-40 cursor-not-allowed bg-zinc-900 border-zinc-800"
                          : accepted
                            ? "cursor-pointer bg-accent-green/15 border-accent-green"
                            : "cursor-pointer bg-zinc-900 border-zinc-800 hover:border-zinc-700"
                      }`}
                    >
                      <div className="text-xs">
                        <div className="font-bold text-white">
                          {prefix} {inv.oppTeam.name} ({inv.oppTeam.tier} · PRES{" "}
                          {inv.oppTeam.prestige})
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">
                          {inv.guaranteedFunds < 0
                            ? `Cost: $${Math.abs(inv.guaranteedFunds)}K · +${inv.guaranteedXp} XP (Home Game)`
                            : `Guaranteed: +${inv.guaranteedXp} XP & +$${inv.guaranteedFunds}K · Upset Bonus: +${inv.upsetXpBonus} XP`}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-black px-2.5 py-1 rounded-lg shrink-0 ${
                          accepted
                            ? "bg-accent-green text-zinc-950"
                            : "bg-zinc-800 text-zinc-300"
                        }`}
                      >
                        {accepted ? "Accepted" : "Accept"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        {/* Offseason Rivalry Declaration */}
        {!isFired &&
          report.rivalCandidates &&
          report.rivalCandidates.length > 0 && (
            <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-2.5">
              <div className="text-sm font-bold text-white flex items-center gap-2">
                <Swords className="w-4 h-4 text-accent-red" />
                Designated Rival
              </div>
              <div className="text-[11px] text-zinc-400">
                Beating your rival grants +35 bonus Coach XP and extra AD
                goodwill.
              </div>
              <div className="grid grid-cols-2 gap-2">
                {report.rivalCandidates.map((cand) => {
                  const active = selectedRivalId === cand.id;
                  return (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => setSelectedRivalId(active ? "" : cand.id)}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        active
                          ? "bg-accent-red/15 border-accent-red text-white"
                          : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700"
                      }`}
                    >
                      <div className="text-xs font-bold truncate">
                        {cand.name}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        {cand.conferenceId} · PRES {cand.prestige}
                      </div>
                    </button>
                  );
                })}
              </div>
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
          {!isFired && (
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
          )}

          {/* Open Jobs List */}
          <div className="space-y-2">
            {jobMarket.map((job, jobIdx) => {
              const appState = appResults[job.team.id];
              const hasOffer =
                job.isDirectOffer ||
                appState === "offered" ||
                (isFired && jobIdx === jobMarket.length - 1);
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
          disabled={isFired && selectedTeamId === currentTeam.id}
          onClick={() => {
            const acceptedInv = report.buyGameInvites?.find(
              (i) => i.oppTeam.id === acceptedBuyGameId,
            );
            const staying = selectedTeamId === currentTeam.id;
            onStartNextSeason(
              {
                ...coachDraft,
                currentTeamId: selectedTeamId,
                jobSecurity: staying ? coachDraft.jobSecurity : 75,
                rivalTeamId: staying
                  ? selectedRivalId || coachDraft.rivalTeamId
                  : undefined,
                pendingBuyGameId: staying
                  ? acceptedBuyGameId || undefined
                  : undefined,
                programFunds:
                  (coachDraft.programFunds || 0) +
                  (staying && acceptedInv ? acceptedInv.guaranteedFunds : 0),
                xpPoints:
                  coachDraft.xpPoints +
                  (staying && acceptedInv ? acceptedInv.guaranteedXp : 0),
              },
              selectedTeamId,
            );
          }}
          className="w-full py-4 rounded-2xl bg-accent-purple hover:bg-accent-purpleLight disabled:opacity-40 text-white font-bold text-sm shadow-lg shadow-accent-purple/25 transition"
        >
          {isFired && selectedTeamId === currentTeam.id
            ? "Select a New Program Above to Continue"
            : selectedTeamId === currentTeam.id
              ? `Begin ${report.seasonYear + 1} Season at ${currentTeam.name}`
              : `Accept Job & Begin ${report.seasonYear + 1} at ${destinationTeam.name}`}
        </button>
      </div>
    </div>
  );
};
