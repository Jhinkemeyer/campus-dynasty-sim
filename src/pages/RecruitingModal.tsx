import React, { useState } from "react";
import {
  UserPlus,
  Star,
  Sparkles,
  Check,
  XCircle,
  ArrowRight,
  Users,
  ChevronDown,
  ChevronUp,
  MapPin,
  Globe,
  Target,
} from "lucide-react";
import type { Team } from "../types/team";
import type { Player, Position } from "../types/player";
import type { Coach } from "../types/coach";
import { getTeamFacilities, hasDynastyCompound } from "../engine/campusBuilder";
import { getEndgameRecruitBonus } from "../engine/endgameSinks";
import {
  generateRecruitingClass,
  generateWalkOn,
  type RecruitProspect,
} from "../engine/recruiting";

interface Props {
  seasonYear: number;
  team: Team;
  currentRoster: Player[];
  coach: Coach;
  portalEnabled: boolean;
  onCompleteRecruiting: (signedPlayers: Player[]) => void;
}

const PITCH_COST = 20;
const OFFER_COST = 30;
const PWO_COST = 1;
const MAX_ROSTER_SIZE = 13;
const MIN_ROSTER_SIZE = 11;
const POSITIONS: Position[] = ["PG", "SG", "SF", "PF", "C"];

export const RecruitingModal: React.FC<Props> = ({
  seasonYear,
  team,
  currentRoster,
  coach,
  portalEnabled,
  onCompleteRecruiting,
}) => {
  const [prospects, setProspects] = useState<RecruitProspect[]>(() =>
    generateRecruitingClass(team, coach, portalEnabled),
  );
  const [points, setPoints] = useState<number>(() => {
    const nilBonus =
      (getTeamFacilities(team).campusNil - 1) * 10 +
      (hasDynastyCompound(team) ? 25 : 0);
    return (
      120 +
      Math.round(coach.recruit * 1.5) +
      nilBonus +
      getEndgameRecruitBonus(coach)
    );
  });
  const [sourceFilter, setSourceFilter] = useState<
    "ALL" | "TARGETS" | "HIGH_SCHOOL" | "TRANSFER_PORTAL"
  >("ALL");
  const [posFilter, setPosFilter] = useState<"ALL" | Position>("ALL");
  const [showRoster, setShowRoster] = useState(false);

  const committed = prospects.filter((p) => p.status === "COMMITTED");
  const projectedRoster = [...currentRoster, ...committed.map((c) => c.player)];
  const currentTotal = projectedRoster.length;
  const openSpots = Math.max(0, MAX_ROSTER_SIZE - currentTotal);
  const neededForMin = Math.max(0, MIN_ROSTER_SIZE - currentTotal);

  const posCounts = POSITIONS.reduce(
    (acc, pos) => {
      acc[pos] = projectedRoster.filter((p) => p.naturalPos === pos).length;
      return acc;
    },
    {} as Record<Position, number>,
  );

  const getPitchBonus = (p: RecruitProspect) => {
    if (p.origin === "Pipeline" && p.schemeFit)
      return { gain: 26, label: "Pipeline + Fit Pitch" };
    if (p.origin === "Pipeline") return { gain: 22, label: "Pipeline Pitch" };
    if (p.schemeFit) return { gain: 20, label: "Scheme Fit Pitch" };
    return { gain: 14, label: "Standard Pitch" };
  };

  const handlePitch = (prospect: RecruitProspect) => {
    if (points < PITCH_COST || prospect.status !== "AVAILABLE") return;
    const { gain } = getPitchBonus(prospect);
    setPoints((prev) => prev - PITCH_COST);
    setProspects((prev) =>
      prev.map((p) =>
        p.id === prospect.id
          ? {
              ...p,
              pitchCount: p.pitchCount + 1,
              interestPct: Math.min(96, p.interestPct + gain),
            }
          : p,
      ),
    );
  };

  const handleOffer = (prospect: RecruitProspect) => {
    if (
      points < OFFER_COST ||
      openSpots <= 0 ||
      prospect.status !== "AVAILABLE" ||
      posCounts[prospect.player.naturalPos] >= 3
    )
      return;
    setPoints((prev) => prev - OFFER_COST);
    const accepted = Math.random() * 100 < prospect.interestPct;

    setProspects((prev) =>
      prev.map((p) =>
        p.id === prospect.id
          ? { ...p, status: accepted ? "COMMITTED" : "DECLINED" }
          : p,
      ),
    );
  };

  const getPwoChance = (prospect: RecruitProspect) => {
    if (prospect.stars <= 2) {
      return Math.max(12, Math.round(prospect.interestPct * 0.65));
    }
    if (prospect.stars === 3) {
      return Math.max(5, Math.round(prospect.interestPct * 0.22));
    }
    return 2; // 4- and 5-star recruits almost never walk on
  };

  const handleWalkOnOffer = (prospect: RecruitProspect) => {
    if (
      points < PWO_COST ||
      openSpots <= 0 ||
      prospect.status !== "AVAILABLE" ||
      posCounts[prospect.player.naturalPos] >= 3
    )
      return;
    setPoints((prev) => prev - PWO_COST);
    const accepted = Math.random() * 100 < getPwoChance(prospect);

    setProspects((prev) =>
      prev.map((p) =>
        p.id === prospect.id
          ? { ...p, status: accepted ? "COMMITTED" : "DECLINED" }
          : p,
      ),
    );
  };

  const handleFinish = () => {
    const finalAdditions = committed.map((c) => c.player);
    const walkOnsNeeded = Math.max(
      0,
      MIN_ROSTER_SIZE - (currentRoster.length + finalAdditions.length),
    );

    // Auto-fill walk-ons prioritizing positions with the fewest players
    const tempCounts = { ...posCounts };
    for (let i = 0; i < walkOnsNeeded; i++) {
      const neediestPos = [...POSITIONS].sort(
        (a, b) => tempCounts[a] - tempCounts[b],
      )[0];
      tempCounts[neediestPos] += 1;
      finalAdditions.push(generateWalkOn(team, neediestPos, i));
    }
    onCompleteRecruiting(finalAdditions);
  };

  const isTarget = (p: RecruitProspect) =>
    p.pitchCount > 0 || p.status !== "AVAILABLE";
  const targetCount = prospects.filter(isTarget).length;

  const visibleProspects = prospects
    .filter((p) => {
      if (sourceFilter === "TARGETS") {
        if (!isTarget(p)) return false;
      } else if (sourceFilter !== "ALL" && p.source !== sourceFilter) {
        return false;
      }
      if (posFilter !== "ALL" && p.player.naturalPos !== posFilter)
        return false;
      return true;
    })
    .sort((a, b) => {
      if (sourceFilter !== "TARGETS") return 0;
      const order = { AVAILABLE: 0, COMMITTED: 1, DECLINED: 2 };
      if (order[a.status] !== order[b.status]) {
        return order[a.status] - order[b.status];
      }
      return b.interestPct - a.interestPct;
    });

  return (
    <div className="fixed inset-0 z-50 bg-bg-main overflow-y-auto">
      <div className="max-w-xl mx-auto px-4 py-6 pb-28 space-y-4">
        {/* Header Card */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-accent-purpleLight">
                {seasonYear} Recruiting & Portal
              </div>
              <h1 className="text-xl font-black text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-accent-purpleLight" />
                {team.name} War Room
              </h1>
            </div>
            <div className="text-right">
              <div className="text-2xl font-black text-accent-purpleLight">
                {points}
              </div>
              <div className="text-[10px] text-zinc-400 uppercase font-bold">
                Recruit Pts
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center bg-zinc-900/80 rounded-xl p-2.5 text-xs">
            <div>
              <div className="text-[10px] text-zinc-500">ROSTER</div>
              <div className="font-bold text-white">
                {currentTotal} / {MAX_ROSTER_SIZE}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">SIGNED</div>
              <div className="font-bold text-accent-green">
                {committed.length}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">OPEN SPOTS</div>
              <div className="font-bold text-accent-orange">{openSpots}</div>
            </div>
          </div>
        </div>

        {/* Collapsible My Roster & Needs Panel */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl overflow-hidden">
          <button
            onClick={() => setShowRoster((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between hover:bg-zinc-900/60 transition"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Users className="w-4 h-4 text-accent-purpleLight" />
              <span>My Roster & Position Depth</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex gap-1.5 text-[11px] font-bold">
                {POSITIONS.map((pos) => (
                  <span
                    key={pos}
                    className={`px-1.5 py-0.5 rounded ${
                      posCounts[pos] === 0
                        ? "bg-accent-red/20 text-accent-red"
                        : posCounts[pos] === 1
                          ? "bg-accent-orange/20 text-accent-orange"
                          : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {pos}:{posCounts[pos]}
                  </span>
                ))}
              </div>
              {showRoster ? (
                <ChevronUp className="w-4 h-4 text-zinc-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-zinc-400" />
              )}
            </div>
          </button>

          {showRoster && (
            <div className="px-4 pb-3 pt-1 border-t border-zinc-800/80 space-y-1.5 max-h-56 overflow-y-auto">
              {[...projectedRoster]
                .sort((a, b) => b.ratings.ovr - a.ratings.ovr)
                .map((p) => {
                  const isNewCommit = committed.some(
                    (c) => c.player.id === p.id,
                  );
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs py-1 border-b border-zinc-800/50 last:border-0"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-zinc-400 w-6">
                          {p.naturalPos}
                        </span>
                        <span className="font-semibold text-white">
                          {p.firstName} {p.lastName}
                        </span>
                        <span className="text-[10px] text-zinc-500">
                          {p.classYear}
                        </span>
                        {isNewCommit && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-accent-green/20 text-accent-green font-bold">
                            NEW
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-zinc-300">
                        {p.ratings.ovr} OVR{" "}
                        <span className="text-zinc-500">
                          / {p.ratings.pot} POT
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ["ALL", "All"],
                ["TARGETS", `Targets (${targetCount})`],
                ["HIGH_SCHOOL", "HS"],
                ["TRANSFER_PORTAL", portalEnabled ? "Portal" : "Portal Off"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                disabled={key === "TRANSFER_PORTAL" && !portalEnabled}
                onClick={() => setSourceFilter(key)}
                className={`py-2 px-1 rounded-xl text-[11px] font-bold transition disabled:opacity-35 truncate ${
                  sourceFilter === key
                    ? "bg-accent-purple text-white"
                    : "bg-bg-card border border-zinc-800 text-zinc-400"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex gap-1.5 overflow-x-auto">
            {(["ALL", "PG", "SG", "SF", "PF", "C"] as const).map((pos) => (
              <button
                key={pos}
                onClick={() => setPosFilter(pos)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  posFilter === pos
                    ? "bg-zinc-200 text-zinc-950"
                    : "bg-bg-card border border-zinc-800 text-zinc-400"
                }`}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>

        {/* Prospects List */}
        <div className="space-y-2.5">
          {visibleProspects.length === 0 && (
            <div className="bg-bg-card border border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-400">
              {sourceFilter === "TARGETS"
                ? "No targets yet — pitch, offer, or extend a PWO to any prospect to track them here."
                : "No prospects match the selected filters."}
            </div>
          )}
          {visibleProspects.map((prospect) => {
            const p = prospect.player;
            const pitchInfo = getPitchBonus(prospect);
            const interestColor =
              prospect.interestPct >= 75
                ? "text-accent-green"
                : prospect.interestPct >= 45
                  ? "text-accent-orange"
                  : "text-accent-red";

            return (
              <div
                key={prospect.id}
                className={`bg-bg-card border rounded-2xl p-3.5 space-y-2.5 transition ${
                  prospect.status === "COMMITTED"
                    ? "border-accent-green/60 bg-accent-green/5"
                    : prospect.status === "DECLINED"
                      ? "border-zinc-800/50 opacity-45"
                      : "border-zinc-800"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-white text-sm flex items-center gap-1.5 flex-wrap">
                      <span>
                        {p.firstName} {p.lastName}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-200 font-bold">
                        {p.naturalPos} · {Math.floor(p.heightInches / 12)}'
                        {p.heightInches % 12}"
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                          prospect.source === "TRANSFER_PORTAL"
                            ? "bg-accent-orange/20 text-accent-orange"
                            : "bg-accent-purple/20 text-accent-purpleLight"
                        }`}
                      >
                        {prospect.source === "TRANSFER_PORTAL"
                          ? `Portal (${p.classYear})`
                          : "HS FR"}
                      </span>
                    </div>

                    {/* Stars + Origin + Scheme Fit Tags */}
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <span className="flex items-center text-accent-orange">
                        {Array.from({ length: prospect.stars }).map(
                          (_, idx) => (
                            <Star key={idx} className="w-3 h-3 fill-current" />
                          ),
                        )}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        · {p.archetype}
                      </span>

                      {prospect.origin === "Pipeline" && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-green/15 text-accent-green font-bold flex items-center gap-0.5">
                          <MapPin className="w-2.5 h-2.5" /> Pipeline
                        </span>
                      )}
                      {prospect.origin === "International" && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 font-bold flex items-center gap-0.5">
                          <Globe className="w-2.5 h-2.5" /> Intl
                        </span>
                      )}
                      {prospect.schemeFit && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-purple/20 text-accent-purpleLight font-bold flex items-center gap-0.5">
                          <Target className="w-2.5 h-2.5" /> Scheme Fit
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-white">
                      OVR {p.ratings.ovr} /{" "}
                      <span className="text-accent-purpleLight">
                        POT {p.ratings.pot}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Interest:{" "}
                      <span className={`font-bold ${interestColor}`}>
                        {prospect.interestPct}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quick Ratings & Action Buttons */}
                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/60 gap-2">
                  <div className="text-[11px] text-zinc-400">
                    3PT{" "}
                    <span className="text-zinc-200 font-semibold">
                      {p.ratings.threePt}
                    </span>{" "}
                    · DEF{" "}
                    <span className="text-zinc-200 font-semibold">
                      {p.ratings.def}
                    </span>{" "}
                    · IQ{" "}
                    <span className="text-zinc-200 font-semibold">
                      {p.ratings.iq}
                    </span>
                  </div>

                  {prospect.status === "COMMITTED" ? (
                    <span className="text-xs font-bold text-accent-green flex items-center gap-1">
                      <Check className="w-4 h-4" /> Signed!
                    </span>
                  ) : prospect.status === "DECLINED" ? (
                    <span className="text-xs font-bold text-accent-red flex items-center gap-1">
                      <XCircle className="w-3.5 h-3.5" /> Declined
                    </span>
                  ) : (
                    <div className="flex gap-1.5">
                      <button
                        disabled={
                          points < PITCH_COST || prospect.interestPct >= 96
                        }
                        onClick={() => handlePitch(prospect)}
                        title={`${pitchInfo.label} (+${pitchInfo.gain}% Interest)`}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-accent-purple disabled:opacity-35 text-xs font-bold text-zinc-200 flex items-center gap-1 transition"
                      >
                        <Sparkles className="w-3 h-3 text-accent-purpleLight" />
                        {pitchInfo.label.split(" ")[0]} (+{pitchInfo.gain}%)
                      </button>
                      <button
                        disabled={
                          points < PWO_COST ||
                          openSpots <= 0 ||
                          posCounts[p.naturalPos] >= 3
                        }
                        onClick={() => handleWalkOnOffer(prospect)}
                        title={`Offer Preferred Walk-On (${getPwoChance(prospect)}% chance)`}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-accent-green disabled:opacity-35 text-xs font-bold text-zinc-200 transition"
                      >
                        PWO ({PWO_COST})
                      </button>
                      <button
                        disabled={
                          points < OFFER_COST ||
                          openSpots <= 0 ||
                          posCounts[p.naturalPos] >= 3
                        }
                        onClick={() => handleOffer(prospect)}
                        title={
                          posCounts[p.naturalPos] >= 3
                            ? `Position cap reached (3/3 ${p.naturalPos})`
                            : "Offer Scholarship"
                        }
                        className="px-3 py-1.5 rounded-lg bg-accent-purple hover:bg-accent-purpleLight disabled:opacity-35 text-xs font-bold text-white transition"
                      >
                        {posCounts[p.naturalPos] >= 3
                          ? "3/3 Full"
                          : `Offer (${OFFER_COST})`}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Sticky Finish Bar */}
        <div className="fixed bottom-0 left-0 right-0 bg-bg-card/95 backdrop-blur border-t border-zinc-800 p-4 max-w-xl mx-auto">
          <button
            onClick={handleFinish}
            className="w-full py-3.5 rounded-2xl bg-accent-green hover:bg-green-400 text-zinc-950 font-black text-sm flex items-center justify-center gap-2 transition"
          >
            <span>
              {neededForMin > 0
                ? `Finish & Auto-Fill ${neededForMin} Walk-On${neededForMin > 1 ? "s" : ""} → Start ${seasonYear}`
                : `Sign Class (${committed.length}) & Start ${seasonYear} Season`}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
