import React, { useState } from "react";
import {
  FastForward,
  Play,
  AlertTriangle,
  Shield,
  Flame,
  Clock,
  Megaphone,
  PauseCircle,
  Award,
} from "lucide-react";
import type { LiveGameSession } from "../types/game";
import type {
  LiveTacticalState,
  LivePaceSetting,
  QuickLineupPreset,
} from "../types/league";
import type { OffensiveScheme, DefensiveScheme } from "../types/team";
import {
  formatClock,
  simulatePossession,
  simUntilNextCriticalMoment,
  simToEnd,
  callTimeout,
} from "../engine/gameSim";
import { TacticalCourt2D } from "../components/court/TacticalCourt2D";
import {
  getSchemeMatchup,
  PLAY_CALLS,
  computeAdvancedTeamStats,
  calcGameScore,
} from "../engine/schemeMatchups";

interface Props {
  initialSession: LiveGameSession;
  initialMode: "instant" | "coach";
  onFinishGame: (finalSession: LiveGameSession) => void;
}

export const GameModal: React.FC<Props> = ({
  initialSession,
  initialMode,
  onFinishGame,
}) => {
  const userTeam = initialSession.userIsHome
    ? initialSession.homeTeam
    : initialSession.awayTeam;

  const [tactics, setTactics] = useState<LiveTacticalState>({
    pace: "Normal",
    offensiveScheme: userTeam.offensiveScheme,
    defensiveScheme: userTeam.defensiveScheme,
    activePreset: "Standard Rotation",
    pressActive: userTeam.defensiveScheme === "Full-Court Press",
    intentionalFoul: false,
  });

  const [session, setSession] = useState<LiveGameSession>(() =>
    initialMode === "instant"
      ? simToEnd(initialSession, {
          pace: "Normal",
          offensiveScheme: userTeam.offensiveScheme,
          defensiveScheme: userTeam.defensiveScheme,
          activePreset: "Standard Rotation",
          pressActive: userTeam.defensiveScheme === "Full-Court Press",
          intentionalFoul: false,
        })
      : simUntilNextCriticalMoment(initialSession, {
          pace: "Normal",
          offensiveScheme: userTeam.offensiveScheme,
          defensiveScheme: userTeam.defensiveScheme,
          activePreset: "Standard Rotation",
          pressActive: userTeam.defensiveScheme === "Full-Court Press",
          intentionalFoul: false,
        }),
  );

  const [postTab, setPostTab] = useState<"PBP" | "Team" | "Box">("Team");

  const userRoster = session.userIsHome
    ? session.homeRoster
    : session.awayRoster;
  const benchedSet = new Set(session.benchedPlayerIds || []);
  const oppTeam = session.userIsHome ? session.awayTeam : session.homeTeam;
  const userHasBall =
    (session.possession === "home" && session.userIsHome) ||
    (session.possession === "away" && !session.userIsHome);
  const activeMatchup = userHasBall
    ? getSchemeMatchup(tactics.offensiveScheme, oppTeam.defensiveScheme)
    : getSchemeMatchup(oppTeam.offensiveScheme, tactics.defensiveScheme);
  const availableCalls = PLAY_CALLS.filter((c) =>
    userHasBall ? c.side === "OFF" : c.side === "DEF",
  );

  const runOnePlay = () => {
    setSession((s) => simulatePossession(s, tactics));
    if (tactics.queuedPlayCall) {
      setTactics((prev) => ({ ...prev, queuedPlayCall: null }));
    }
  };

  const toggleBenchPlayer = (playerId: string) => {
    setSession((prev) => {
      const nextBenched = new Set(prev.benchedPlayerIds || []);
      if (nextBenched.has(playerId)) {
        nextBenched.delete(playerId);
      } else {
        nextBenched.add(playerId);
      }

      const roster = prev.userIsHome ? prev.homeRoster : prev.awayRoster;
      const currentLineup = prev.userIsHome ? prev.homeLineup : prev.awayLineup;
      let nextLineup = [...currentLineup];

      if (nextBenched.has(playerId)) {
        // Sub out the benched player for the best available player not on court
        const replacement = roster.find(
          (p) =>
            !p.isRedshirt &&
            !nextBenched.has(p.id) &&
            !nextLineup.includes(p.id),
        );
        if (replacement) {
          nextLineup = nextLineup.map((id) =>
            id === playerId ? replacement.id : id,
          );
        }
      } else if (!nextLineup.includes(playerId) && nextLineup.length > 0) {
        // Sub the player back in for the lowest-OVR player currently on court
        const onCourt = nextLineup
          .map((id) => roster.find((p) => p.id === id))
          .filter((p): p is NonNullable<typeof p> => Boolean(p))
          .sort((a, b) => a.ratings.ovr - b.ratings.ovr);
        if (onCourt[0]) {
          nextLineup = nextLineup.map((id) =>
            id === onCourt[0].id ? playerId : id,
          );
        }
      }

      return {
        ...prev,
        benchedPlayerIds: Array.from(nextBenched),
        homeLineup: prev.userIsHome ? nextLineup : prev.homeLineup,
        awayLineup: prev.userIsHome ? prev.awayLineup : nextLineup,
      };
    });
  };

  const pct = (m: number, a: number) =>
    a === 0 ? "0.0" : ((m / a) * 100).toFixed(1);

  return (
    <div className="fixed inset-0 z-50 bg-bg-main overflow-y-auto">
      <div className="max-w-xl mx-auto px-4 py-5 pb-24 space-y-4">
        {/* Top Scoreboard */}
        <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-3">
          {(session.homeTeam.arenaName || session.homeTeam.courtName) && (
            <div className="text-center text-[10px] font-bold uppercase tracking-widest text-zinc-400 pb-2 border-b border-zinc-800/80">
              {session.homeTeam.arenaName || `${session.homeTeam.name} Arena`}
              {session.homeTeam.courtName
                ? ` · ${session.homeTeam.courtName}`
                : ""}
            </div>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs text-white shrink-0 shadow"
                style={{ backgroundColor: session.awayTeam.primaryColor }}
              >
                {session.awayTeam.abbreviation}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-white flex items-center gap-1.5 truncate">
                  <span className="truncate">{session.awayTeam.name}</span>
                  {!session.isFinished && session.possession === "away" && (
                    <span
                      className="w-2 h-2 rounded-full bg-accent-orange shrink-0"
                      title="Possession"
                    />
                  )}
                </div>
                <div className="text-xs text-zinc-400 truncate">
                  {session.awayTeam.wins}-{session.awayTeam.losses} ·{" "}
                  {session.awayTeam.mascot}
                </div>
              </div>
            </div>
            <div className="text-3xl font-black text-white tabular-nums shrink-0 pl-2">
              {session.awayScore}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs text-white shrink-0 shadow"
                style={{ backgroundColor: session.homeTeam.primaryColor }}
              >
                {session.homeTeam.abbreviation}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-white flex items-center gap-1.5 truncate">
                  <span className="truncate">{session.homeTeam.name}</span>
                  {!session.isFinished && session.possession === "home" && (
                    <span
                      className="w-2 h-2 rounded-full bg-accent-orange shrink-0"
                      title="Possession"
                    />
                  )}
                </div>
                <div className="text-xs text-zinc-400 truncate">
                  {session.homeTeam.wins}-{session.homeTeam.losses} ·{" "}
                  {session.homeTeam.mascot}
                </div>
              </div>
            </div>
            <div className="text-3xl font-black text-white tabular-nums shrink-0 pl-2">
              {session.homeScore}
            </div>
          </div>

          <div className="text-center text-xs font-bold tracking-widest uppercase text-accent-purpleLight pt-2 border-t border-zinc-800/80 tabular-nums">
            {session.isFinished
              ? "FINAL"
              : `${session.half === 3 ? "OT" : `${session.half}H`} · ${formatClock(session.secondsRemaining)}`}
          </div>
        </div>

        {/* LIVE COACHING VIEW (Shown while game is in progress) */}
        {!session.isFinished && (
          <div className="space-y-4">
            {/* Critical Moment Alert Banner */}
            {session.activePrompt && (
              <div className="bg-accent-purple/15 border border-accent-purple/50 rounded-2xl p-3.5 space-y-1">
                <div className="flex items-center gap-2 font-bold text-accent-purpleLight text-sm">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{session.activePrompt.headline}</span>
                </div>
                <p className="text-xs text-zinc-300">
                  {session.activePrompt.description}
                </p>
              </div>
            )}

            {/* 2D Full-Court Visualizer */}
            <TacticalCourt2D session={session} />

            {/* Live Scheme Matchup & Timeout Bar */}
            <div className="bg-bg-card border border-zinc-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded ${
                      (userHasBall && activeMatchup.edge === "ADV") ||
                      (!userHasBall && activeMatchup.edge === "DISADV")
                        ? "bg-accent-green/20 text-accent-green"
                        : (userHasBall && activeMatchup.edge === "DISADV") ||
                            (!userHasBall && activeMatchup.edge === "ADV")
                          ? "bg-accent-red/20 text-accent-red"
                          : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {userHasBall ? "OFF" : "DEF"}
                  </span>
                  <span className="font-semibold text-zinc-200 truncate">
                    {activeMatchup.label}
                  </span>
                </div>
                {(session.userPoiseBuffPoss ?? 0) > 0 && (
                  <div className="text-[10px] text-accent-green font-bold mt-0.5">
                    Timeout Poise Active ({session.userPoiseBuffPoss} poss left)
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={(session.userTimeoutsLeft ?? 4) <= 0}
                onClick={() => setSession((s) => callTimeout(s))}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-accent-orange disabled:opacity-35 text-xs font-bold text-amber-300 flex items-center gap-1 shrink-0 transition"
              >
                <PauseCircle className="w-3.5 h-3.5" />
                TO ({session.userTimeoutsLeft ?? 4})
              </button>
            </div>

            {/* Last Play-Call Consequence Feedback */}
            {session.lastPlayOutcome && (
              <div
                className={`rounded-xl px-3.5 py-2 border text-xs ${
                  session.lastPlayOutcome.positive
                    ? "bg-accent-green/10 border-accent-green/40 text-zinc-200"
                    : "bg-accent-red/10 border-accent-red/40 text-zinc-200"
                }`}
              >
                <span
                  className={`font-black uppercase mr-1.5 ${
                    session.lastPlayOutcome.positive
                      ? "text-accent-green"
                      : "text-accent-red"
                  }`}
                >
                  {session.lastPlayOutcome.label}:
                </span>
                {session.lastPlayOutcome.detail}
              </div>
            )}

            {/* Next Possession Play-Call Drawer */}
            <div className="bg-bg-card border border-zinc-800 rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <Megaphone className="w-3.5 h-3.5 text-accent-purpleLight" />
                  Call Next {userHasBall ? "Offensive" : "Defensive"} Play
                </span>
                <span className="text-[10px] text-zinc-500">
                  Applies on "1 Play"
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {availableCalls.map((call) => {
                  const active = tactics.queuedPlayCall === call.id;
                  return (
                    <button
                      key={call.id}
                      type="button"
                      title={call.shortDesc}
                      onClick={() =>
                        setTactics((prev) => ({
                          ...prev,
                          queuedPlayCall: active ? null : call.id,
                        }))
                      }
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition ${
                        active
                          ? "bg-accent-purple text-white border-accent-purple"
                          : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600"
                      }`}
                    >
                      {call.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Latest Play Ticker */}
            {session.playByPlay[0] && (
              <div className="bg-bg-card border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-zinc-200 flex items-center gap-2">
                <span className="font-bold text-accent-purpleLight shrink-0">
                  {session.playByPlay[0].clock}
                </span>
                <span>{session.playByPlay[0].text}</span>
              </div>
            )}

            {/* Sideline Coaching Controls */}
            <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 space-y-3.5">
              {/* Quick Sub / Foul Trouble Control */}
              <div className="bg-zinc-900/80 border border-zinc-800 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Lineup & Foul Watch
                  </span>
                  <span className="text-[10px] text-zinc-500">
                    Tap a player to Bench / Sub In
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-1">
                  {userRoster
                    .filter((p) => !p.isRedshirt)
                    .slice(0, 8)
                    .map((p) => {
                      const box = session.boxScore[p.id];
                      const fouls = box?.pf ?? 0;
                      const isBenched = benchedSet.has(p.id);
                      const inFoulTrouble = fouls >= 3;

                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleBenchPlayer(p.id)}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs transition ${
                            isBenched
                              ? "bg-zinc-950 border-zinc-800 text-zinc-500"
                              : inFoulTrouble
                                ? "bg-accent-red/15 border-accent-red/50 text-white"
                                : "bg-bg-card border-zinc-800 text-zinc-200 hover:border-zinc-600"
                          }`}
                        >
                          <div className="text-left truncate">
                            <span className="font-bold">
                              {p.firstName[0]}. {p.lastName}
                            </span>
                            <span className="ml-1.5 text-[10px] text-zinc-400">
                              {p.naturalPos}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[10px] font-bold ${
                                inFoulTrouble
                                  ? "text-accent-red"
                                  : "text-zinc-400"
                              }`}
                            >
                              {fouls} PF
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                isBenched
                                  ? "bg-zinc-800 text-zinc-400"
                                  : "bg-accent-green/20 text-accent-green"
                              }`}
                            >
                              {isBenched ? "Bench" : "In"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Quick-Sub Lineup Presets */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase text-zinc-400 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" /> Quick-Sub Lineup
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      "Standard Rotation",
                      "Defensive Lock",
                      "3PT Barrage",
                      "Empty Bench (Develop)",
                    ] as QuickLineupPreset[]
                  ).map((preset) => (
                    <button
                      key={preset}
                      onClick={() =>
                        setTactics({ ...tactics, activePreset: preset })
                      }
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition ${
                        tactics.activePreset === preset
                          ? "bg-accent-purple text-white border-accent-purple"
                          : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pace Selector */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase text-zinc-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Offensive Pace
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    ["Milk Clock", "Normal", "Shoot Early"] as LivePaceSetting[]
                  ).map((pace) => (
                    <button
                      key={pace}
                      onClick={() => setTactics({ ...tactics, pace })}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        tactics.pace === pace
                          ? "bg-accent-purple text-white border-accent-purple"
                          : "bg-zinc-900 text-zinc-400 border-zinc-800"
                      }`}
                    >
                      {pace}
                    </button>
                  ))}
                </div>
              </div>

              {/* Offensive & Defensive Schemes */}
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={tactics.offensiveScheme}
                  onChange={(e) =>
                    setTactics({
                      ...tactics,
                      offensiveScheme: e.target.value as OffensiveScheme,
                    })
                  }
                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs font-semibold text-white"
                >
                  <option value="Balanced">Off: Balanced</option>
                  <option value="Slow Motion / Princeton">
                    Off: Princeton
                  </option>
                  <option value="Pace & Space">Off: Pace &amp; Space</option>
                  <option value="Inside-Out">Off: Inside-Out</option>
                  <option value="Drive & Kick">Off: Drive &amp; Kick</option>
                  <option value="Five-Out Motion">Off: Five-Out</option>
                  <option value="Dribble Drive">Off: Dribble Drive</option>
                  <option value="Twin Towers Post">Off: Twin Towers</option>
                </select>
                <select
                  value={tactics.defensiveScheme}
                  onChange={(e) =>
                    setTactics({
                      ...tactics,
                      defensiveScheme: e.target.value as DefensiveScheme,
                    })
                  }
                  className="bg-zinc-900 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs font-semibold text-white"
                >
                  <option value="Man-to-Man">Def: Man-to-Man</option>
                  <option value="Pack Line">Def: Pack Line</option>
                  <option value="2-3 Zone">Def: 2-3 Zone</option>
                  <option value="Box-and-One">Def: Box-and-One</option>
                  <option value="Full-Court Press">Def: Full Press</option>
                  <option value="1-3-1 Trap">Def: 1-3-1 Trap</option>
                  <option value="Switch Everything">Def: Switch All</option>
                  <option value="Havoc Press">Def: Havoc Press</option>
                </select>
              </div>

              {/* Press & Intentional Foul Toggles */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() =>
                    setTactics({
                      ...tactics,
                      pressActive: !tactics.pressActive,
                    })
                  }
                  className={`py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                    tactics.pressActive
                      ? "bg-accent-orange/20 border-accent-orange text-accent-orange"
                      : "bg-zinc-900 border-zinc-800 text-zinc-400"
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />{" "}
                  {tactics.pressActive ? "Press ON" : "Full-Court Press"}
                </button>
                <button
                  onClick={() =>
                    setTactics({
                      ...tactics,
                      intentionalFoul: !tactics.intentionalFoul,
                    })
                  }
                  className={`py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                    tactics.intentionalFoul
                      ? "bg-accent-red/20 border-accent-red text-accent-red"
                      : "bg-zinc-900 border-zinc-800 text-zinc-400"
                  }`}
                >
                  {tactics.intentionalFoul ? "Foul ON" : "Intentional Foul"}
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={runOnePlay}
                className="py-3 rounded-xl bg-accent-purple hover:bg-accent-purpleLight text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Play className="w-3.5 h-3.5" /> 1 Play
              </button>
              <button
                onClick={() =>
                  setSession((s) => simUntilNextCriticalMoment(s, tactics))
                }
                className="py-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <FastForward className="w-3.5 h-3.5" /> Next Moment
              </button>
              <button
                onClick={() => setSession((s) => simToEnd(s, tactics))}
                className="py-3 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-zinc-300 font-bold text-xs transition"
              >
                Sim to Final
              </button>
            </div>
          </div>
        )}

        {/* POST-GAME STATS (Play-by-Play, Team Stats, Box Score) */}
        {session.isFinished && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 bg-bg-card border border-zinc-800 rounded-xl p-1">
              {(["PBP", "Team", "Box"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setPostTab(tab)}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    postTab === tab
                      ? "bg-accent-purple text-white"
                      : "text-zinc-400"
                  }`}
                >
                  {tab === "PBP"
                    ? "Play-by-Play"
                    : tab === "Team"
                      ? "Team Stats"
                      : "Box Score"}
                </button>
              ))}
            </div>

            {postTab === "Team" &&
              (() => {
                const awayAdv = computeAdvancedTeamStats(
                  session.awayStats,
                  session.homeStats,
                );
                const homeAdv = computeAdvancedTeamStats(
                  session.homeStats,
                  session.awayStats,
                );
                const allLines = Object.values(session.boxScore).filter(
                  (l) => l.min > 0,
                );
                const mvp = [...allLines].sort(
                  (a, b) => calcGameScore(b) - calcGameScore(a),
                )[0];

                return (
                  <div className="space-y-3">
                    {mvp && (
                      <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-3 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <Award className="w-4 h-4 text-amber-400 shrink-0" />
                          <div>
                            <div className="text-[10px] font-black uppercase text-amber-300">
                              Player of the Game
                            </div>
                            <div className="font-bold text-white">
                              {mvp.name} — {mvp.pts} PTS, {mvp.reb} REB,{" "}
                              {mvp.ast} AST ({mvp.fgm}-{mvp.fga} FG)
                            </div>
                          </div>
                        </div>
                        <span className="font-black text-amber-300 shrink-0">
                          GmSc {calcGameScore(mvp)}
                        </span>
                      </div>
                    )}

                    <div className="bg-bg-card border border-zinc-800 rounded-2xl divide-y divide-zinc-800/70 text-xs">
                      {[
                        [
                          "FG",
                          `${session.awayStats.fgm}-${session.awayStats.fga} (${pct(session.awayStats.fgm, session.awayStats.fga)}%)`,
                          `${session.homeStats.fgm}-${session.homeStats.fga} (${pct(session.homeStats.fgm, session.homeStats.fga)}%)`,
                        ],
                        [
                          "3PT",
                          `${session.awayStats.tpm}-${session.awayStats.tpa} (${pct(session.awayStats.tpm, session.awayStats.tpa)}%)`,
                          `${session.homeStats.tpm}-${session.homeStats.tpa} (${pct(session.homeStats.tpm, session.homeStats.tpa)}%)`,
                        ],
                        [
                          "FT",
                          `${session.awayStats.ftm}-${session.awayStats.fta}`,
                          `${session.homeStats.ftm}-${session.homeStats.fta}`,
                        ],
                        [
                          "Reb (ORB)",
                          `${session.awayStats.orb + session.awayStats.drb} (${session.awayStats.orb})`,
                          `${session.homeStats.orb + session.homeStats.drb} (${session.homeStats.orb})`,
                        ],
                        [
                          "AST / TOV",
                          `${session.awayStats.ast} / ${session.awayStats.tov}`,
                          `${session.homeStats.ast} / ${session.homeStats.tov}`,
                        ],
                        ["OffRtg", awayAdv.offRtg, homeAdv.offRtg],
                        ["eFG%", awayAdv.efgPct, homeAdv.efgPct],
                        ["TS%", awayAdv.tsPct, homeAdv.tsPct],
                        ["TOV%", awayAdv.tovPct, homeAdv.tovPct],
                        ["ORB%", awayAdv.orbPct, homeAdv.orbPct],
                        [
                          "Possessions",
                          `${session.awayStats.possessions}`,
                          `${session.homeStats.possessions}`,
                        ],
                      ].map(([label, awayVal, homeVal]) => (
                        <div
                          key={label}
                          className="grid grid-cols-3 text-center py-2.5 px-3"
                        >
                          <span className="font-bold text-white">
                            {awayVal}
                          </span>
                          <span className="text-zinc-400">{label}</span>
                          <span className="font-bold text-white">
                            {homeVal}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

            {postTab === "PBP" && (
              <div className="bg-bg-card border border-zinc-800 rounded-2xl divide-y divide-zinc-800/60 max-h-96 overflow-y-auto text-xs">
                {session.playByPlay.map((ev) => (
                  <div
                    key={ev.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-zinc-500 font-mono w-9">
                        {ev.clock}
                      </span>
                      <span
                        className="font-bold px-1.5 py-0.5 rounded text-[10px] text-white"
                        style={{ backgroundColor: ev.teamColor }}
                      >
                        {ev.teamAbbr}
                      </span>
                      <span className="text-zinc-200">{ev.text}</span>
                    </div>
                    <span className="font-bold text-zinc-400 shrink-0">
                      {ev.awayScore}-{ev.homeScore}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {postTab === "Box" && (
              <div className="overflow-x-auto bg-bg-card border border-zinc-800 rounded-2xl">
                <table className="w-full text-xs text-center">
                  <thead>
                    <tr className="border-b border-zinc-800 text-[10px] text-zinc-400 uppercase">
                      <th className="py-2.5 px-2 text-left">
                        {userTeam.abbreviation} Player
                      </th>
                      <th className="py-2.5 px-1.5">MIN</th>
                      <th className="py-2.5 px-1.5 text-white">PTS</th>
                      <th className="py-2.5 px-1.5">REB</th>
                      <th className="py-2.5 px-1.5">AST</th>
                      <th className="py-2.5 px-1.5">STL</th>
                      <th className="py-2.5 px-1.5">FG</th>
                      <th className="py-2.5 px-1.5">3PT</th>
                      <th className="py-2.5 px-1.5 text-amber-300">GmSc</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {(session.userIsHome
                      ? session.homeRoster
                      : session.awayRoster
                    )
                      .map((p) => session.boxScore[p.id])
                      .filter((line) => line && line.min > 0)
                      .sort((a, b) => b.pts - a.pts)
                      .map((line) => (
                        <tr key={line.playerId}>
                          <td className="py-2 px-2 text-left font-semibold text-white">
                            {line.name}
                          </td>
                          <td className="py-2 px-1.5 text-zinc-400">
                            {Math.round(line.min)}
                          </td>
                          <td className="py-2 px-1.5 font-bold text-accent-purpleLight">
                            {line.pts}
                          </td>
                          <td className="py-2 px-1.5 text-zinc-300">
                            {line.reb}
                          </td>
                          <td className="py-2 px-1.5 text-zinc-300">
                            {line.ast}
                          </td>
                          <td className="py-2 px-1.5 text-zinc-300">
                            {line.stl}
                          </td>
                          <td className="py-2 px-1.5 text-zinc-400">
                            {line.fgm}-{line.fga}
                          </td>
                          <td className="py-2 px-1.5 text-zinc-400">
                            {line.tpm}-{line.tpa}
                          </td>
                          <td className="py-2 px-1.5 font-bold text-amber-300">
                            {calcGameScore(line)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}

            <button
              onClick={() => onFinishGame(session)}
              className="w-full py-4 rounded-2xl bg-accent-purple hover:bg-accent-purpleLight text-white font-bold text-sm transition"
            >
              Continue
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
