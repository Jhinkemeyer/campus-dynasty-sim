import type { Team } from "../types/team";
import type { Player } from "../types/player";
import type { LiveTacticalState, QuickLineupPreset } from "../types/league";
import type {
  LiveGameSession,
  PlayerBoxLine,
  TeamBoxStats,
} from "../types/game";
import {
  ARCHETYPE_TENDENCIES,
  calculateEffectiveRating,
  getPositionalModifiers,
} from "./positionalFluidity";
import { getTeamFacilities } from "./campusBuilder";
import { getSchemeMatchup } from "./schemeMatchups";

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function createEmptyTeamStats(): TeamBoxStats {
  return {
    pts: 0,
    fgm: 0,
    fga: 0,
    tpm: 0,
    tpa: 0,
    ftm: 0,
    fta: 0,
    orb: 0,
    drb: 0,
    ast: 0,
    stl: 0,
    blk: 0,
    tov: 0,
    pf: 0,
    possessions: 0,
  };
}

export function getAiCoachRatings(team: Team): {
  offense: number;
  defense: number;
} {
  const tierBase =
    team.tier === "D1"
      ? 60
      : team.tier === "D2"
        ? 53
        : team.tier === "D3"
          ? 48
          : 46;
  const presWeight = team.tier === "D1" ? 0.58 : 0.45;
  const base =
    tierBase + (team.prestige - 50) * presWeight + (team.power - 65) * 0.12;
  const tilt = Math.max(
    -6,
    Math.min(6, (team.offRating - team.defRating) * 0.2),
  );
  const clamp = (n: number) => Math.max(40, Math.min(94, Math.round(n)));
  return {
    offense: clamp(base + tilt),
    defense: clamp(base - tilt),
  };
}

export function selectLineupByPreset(
  roster: Player[],
  preset: QuickLineupPreset,
  benchedIds?: string[],
): string[] {
  const benched = new Set(benchedIds || []);
  const available = roster.filter((p) => !p.isRedshirt && !benched.has(p.id));
  const active =
    available.length >= 5 ? available : roster.filter((p) => !p.isRedshirt);
  const sorted = [...active].sort((a, b) => {
    if (preset === "Defensive Lock") {
      return (
        b.ratings.perD +
        b.ratings.intD +
        b.ratings.stl -
        (a.ratings.perD + a.ratings.intD + a.ratings.stl)
      );
    }
    if (preset === "3PT Barrage") {
      return b.ratings.threePt - a.ratings.threePt;
    }
    if (preset === "Empty Bench (Develop)") {
      return a.targetMinutes - b.targetMinutes || b.ratings.pot - a.ratings.pot;
    }
    const aStart = a.isStarter ? 1 : 0;
    const bStart = b.isStarter ? 1 : 0;
    if (aStart !== bStart) return bStart - aStart;
    return b.targetMinutes - a.targetMinutes || b.ratings.ovr - a.ratings.ovr;
  });

  return sorted.slice(0, 5).map((p) => p.id);
}

export function initGameSession(
  homeTeam: Team,
  awayTeam: Team,
  homeRoster: Player[],
  awayRoster: Player[],
  userIsHome: boolean,
  coach?: { offense: number; defense: number },
): LiveGameSession {
  const boxScore: Record<string, PlayerBoxLine> = {};
  [...homeRoster, ...awayRoster].forEach((p) => {
    boxScore[p.id] = {
      playerId: p.id,
      name: `${p.firstName[0]}. ${p.lastName}`,
      pos: p.assignedSlot,
      min: 0,
      pts: 0,
      reb: 0,
      orb: 0,
      drb: 0,
      ast: 0,
      stl: 0,
      blk: 0,
      tov: 0,
      pf: 0,
      fgm: 0,
      fga: 0,
      tpm: 0,
      tpa: 0,
      ftm: 0,
      fta: 0,
    };
  });

  return {
    homeTeam,
    awayTeam,
    homeRoster,
    awayRoster,
    userIsHome,
    half: 1,
    secondsRemaining: 1200,
    possession: Math.random() < 0.5 ? "home" : "away",
    homeScore: 0,
    awayScore: 0,
    homeLineup: selectLineupByPreset(homeRoster, "Standard Rotation"),
    awayLineup: selectLineupByPreset(awayRoster, "Standard Rotation"),
    opponentRunPoints: 0,
    triggeredMoments: [],
    activePrompt: null,
    isFinished: false,
    homeStats: createEmptyTeamStats(),
    awayStats: createEmptyTeamStats(),
    boxScore,
    playByPlay: [],
    userCoachOffense: coach?.offense ?? 60,
    userCoachDefense: coach?.defense ?? 60,
    oppCoachOffense: getAiCoachRatings(userIsHome ? awayTeam : homeTeam)
      .offense,
    oppCoachDefense: getAiCoachRatings(userIsHome ? awayTeam : homeTeam)
      .defense,
    homeShootJitter: (Math.random() + Math.random() - 1) * 0.05,
    awayShootJitter: (Math.random() + Math.random() - 1) * 0.05,
    userTimeoutsLeft: 4,
    oppTimeoutsLeft: 4,
    userPoiseBuffPoss: 0,
    lastPlayOutcome: null,
  };
}

export function callTimeout(session: LiveGameSession): LiveGameSession {
  const left = session.userTimeoutsLeft ?? 4;
  if (left <= 0 || session.isFinished) return session;
  const userTeam = session.userIsHome ? session.homeTeam : session.awayTeam;
  return {
    ...session,
    userTimeoutsLeft: left - 1,
    opponentRunPoints: 0,
    userPoiseBuffPoss: 3,
    activePrompt: null,
    lastPlayOutcome: {
      label: "Timeout Called",
      detail:
        "Opponent run halted. Team gains +2.5% FG% & composure for 3 possessions.",
      positive: true,
    },
    playByPlay: [
      {
        id: `to-${session.half}-${session.secondsRemaining}-${Math.random().toString(36).slice(2, 6)}`,
        half: session.half,
        clock: formatClock(session.secondsRemaining),
        teamAbbr: userTeam.abbreviation,
        teamColor: userTeam.primaryColor,
        text: `${userTeam.name} calls a full timeout (${left - 1} left).`,
        homeScore: session.homeScore,
        awayScore: session.awayScore,
        isHighlight: false,
      },
      ...session.playByPlay,
    ],
  };
}

function pickWeightedPlayer(lineup: Player[]): Player {
  const weights = lineup.map((p) =>
    Math.max(1, p.usageWeight * 2 + p.ratings.off / 25),
  );
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < lineup.length; i++) {
    r -= weights[i];
    if (r <= 0) return lineup[i];
  }
  return lineup[0];
}

export function simulatePossession(
  session: LiveGameSession,
  userTactics: LiveTacticalState,
): LiveGameSession {
  if (session.isFinished) return session;

  const next: LiveGameSession = {
    ...session,
    homeStats: { ...session.homeStats },
    awayStats: { ...session.awayStats },
    boxScore: { ...session.boxScore },
    playByPlay: [...session.playByPlay],
    triggeredMoments: [...session.triggeredMoments],
    activePrompt: null,
  };

  if (next.userIsHome) {
    next.homeLineup = selectLineupByPreset(
      next.homeRoster,
      userTactics.activePreset,
      next.benchedPlayerIds,
    );
  } else {
    next.awayLineup = selectLineupByPreset(
      next.awayRoster,
      userTactics.activePreset,
      next.benchedPlayerIds,
    );
  }

  const isHomeOff = next.possession === "home";
  const offTeam = isHomeOff ? next.homeTeam : next.awayTeam;
  const defTeam = isHomeOff ? next.awayTeam : next.homeTeam;
  const offRoster = isHomeOff ? next.homeRoster : next.awayRoster;
  const defRoster = isHomeOff ? next.awayRoster : next.homeRoster;
  const offLineupIds = isHomeOff ? next.homeLineup : next.awayLineup;
  const defLineupIds = isHomeOff ? next.awayLineup : next.homeLineup;

  const offLineup = offLineupIds
    .map((id) => offRoster.find((p) => p.id === id)!)
    .filter(Boolean);
  const defLineup = defLineupIds
    .map((id) => defRoster.find((p) => p.id === id)!)
    .filter(Boolean);

  const offStats = isHomeOff ? next.homeStats : next.awayStats;
  const defStats = isHomeOff ? next.awayStats : next.homeStats;

  const isUserOff =
    (isHomeOff && next.userIsHome) || (!isHomeOff && !next.userIsHome);
  const activeOffScheme = isUserOff
    ? userTactics.offensiveScheme
    : offTeam.offensiveScheme;
  const activeDefScheme = !isUserOff
    ? userTactics.defensiveScheme
    : defTeam.defensiveScheme;
  const matchup = getSchemeMatchup(activeOffScheme, activeDefScheme);
  const activeCall = userTactics.queuedPlayCall ?? null;
  const isUserOffCall =
    isUserOff &&
    activeCall &&
    ["ISO_STAR", "PICK_AND_ROLL", "KICK_OUT_3", "POUND_PAINT"].includes(
      activeCall,
    );
  const isUserDefCall =
    !isUserOff &&
    activeCall &&
    ["TRAP_BALL", "PROTECT_PAINT", "LOCK_STAR"].includes(activeCall);

  const poiseActive = (next.userPoiseBuffPoss ?? 0) > 0;
  if (poiseActive) {
    next.userPoiseBuffPoss = (next.userPoiseBuffPoss ?? 1) - 1;
  }

  /* 1. Burn Clock based on Pace & Scheme */
  let minSec = 13;
  let maxSec = 23;
  if (isUserOff && userTactics.pace === "Shoot Early") {
    minSec = 6;
    maxSec = 12;
  } else if (isUserOff && userTactics.pace === "Milk Clock") {
    minSec = 21;
    maxSec = 28;
  } else if (activeOffScheme === "Slow Motion / Princeton") {
    minSec = 18;
    maxSec = 26;
  } else if (activeOffScheme === "Pace & Space") {
    minSec = 9;
    maxSec = 16;
  }

  const elapsed = Math.min(
    next.secondsRemaining,
    Math.floor(Math.random() * (maxSec - minSec + 1)) + minSec,
  );
  next.secondsRemaining -= elapsed;
  offStats.possessions += 1;

  [...offLineup, ...defLineup].forEach((p) => {
    next.boxScore[p.id] = {
      ...next.boxScore[p.id],
      min: Number((next.boxScore[p.id].min + elapsed / 60).toFixed(1)),
    };
  });

  let shooter = pickWeightedPlayer(offLineup);
  if (isUserOffCall && activeCall === "ISO_STAR") {
    shooter = [...offLineup].sort((a, b) => b.ratings.off - a.ratings.off)[0];
  } else if (isUserOffCall && activeCall === "KICK_OUT_3") {
    shooter = [...offLineup].sort(
      (a, b) => b.ratings.threePt - a.ratings.threePt,
    )[0];
  } else if (isUserOffCall && activeCall === "POUND_PAINT") {
    shooter = [...offLineup].sort((a, b) => b.ratings.ins - a.ratings.ins)[0];
  } else if (isUserDefCall && activeCall === "LOCK_STAR") {
    // Force a non-star to take the shot
    const sorted = [...offLineup].sort((a, b) => a.ratings.off - b.ratings.off);
    shooter = sorted[Math.floor(Math.random() * Math.min(3, sorted.length))];
  }
  const defender =
    defLineup[Math.floor(Math.random() * defLineup.length)] || defLineup[0];
  const shooterFluid = calculateEffectiveRating(
    shooter,
    shooter.assignedSlot,
    activeOffScheme,
  );
  const tendencies = ARCHETYPE_TENDENCIES[shooter.archetype];

  const shooterPosMods = getPositionalModifiers(shooter, shooter.assignedSlot);
  const defenderPosMods = getPositionalModifiers(
    defender,
    defender.assignedSlot,
  );

  const shooterLine = { ...next.boxScore[shooter.id] };
  const defenderLine = { ...next.boxScore[defender.id] };

  const avgDefCon =
    defLineup.reduce((s, p) => s + p.ratings.con, 0) / defLineup.length;
  const pressActive =
    (!isUserOff && userTactics.pressActive) ||
    activeDefScheme === "Full-Court Press";
  const fatiguePenalty =
    next.half >= 2 && next.secondsRemaining < 360 && avgDefCon < 70 ? 0.04 : 0;

  /* 2. Turnover / Steal Check */
  const effHdl = shooter.ratings.hdl + shooterPosMods.hdlDelta;
  let tovChance =
    0.14 - (effHdl - 60) * 0.0015 + (defender.ratings.stl - 60) * 0.0015;
  if (pressActive) tovChance += 0.05;
  const aiOffCoach = getAiCoachRatings(offTeam).offense;
  const aiDefCoach = getAiCoachRatings(defTeam).defense;
  const offCoachRating = isUserOff
    ? (next.userCoachOffense ?? 60)
    : (next.oppCoachOffense ?? aiOffCoach);
  const defCoachRating = !isUserOff
    ? (next.userCoachDefense ?? 60)
    : (next.oppCoachDefense ?? aiDefCoach);
  const coachEdge = Math.tanh((offCoachRating - defCoachRating) / 35);

  const offArena = getTeamFacilities(offTeam).arena;
  const defArena = getTeamFacilities(defTeam).arena;
  const homeCourtBonus = isHomeOff
    ? 0.008 + offArena * 0.0022
    : -(0.006 + defArena * 0.0018);
  const shootJitter = isHomeOff
    ? (next.homeShootJitter ?? 0)
    : (next.awayShootJitter ?? 0);

  tovChance -= coachEdge * 0.012;
  tovChance += matchup.tovDelta;
  if (poiseActive) tovChance += isUserOff ? -0.015 : 0.01;
  if (isUserOffCall && activeCall === "ISO_STAR") tovChance -= 0.03;
  if (isUserDefCall && activeCall === "TRAP_BALL") tovChance += 0.09;
  if (!isHomeOff) {
    tovChance += 0.004 + defArena * 0.0015;
  }
  if (activeOffScheme === "Slow Motion / Princeton")
    tovChance -= (shooter.ratings.iq - 60) * 0.001;

  let pointsScored = 0;
  let eventText = "";
  let isHighlight = false;
  let keepPossession = false;

  if (Math.random() < Math.max(0.05, Math.min(0.32, tovChance))) {
    shooterLine.tov += 1;
    offStats.tov += 1;
    if (Math.random() < 0.65) {
      defenderLine.stl += 1;
      defStats.stl += 1;
      eventText = `${defender.firstName} ${defender.lastName} steals the pass from ${shooter.firstName} ${shooter.lastName}!`;
    } else {
      eventText = `${shooter.firstName} ${shooter.lastName} commits a turnover.`;
    }
  } else {
    /* 3. Shot Selection (Drive/Inside vs Mid vs 3PT) */
    let w3 = Math.max(
      0.05,
      tendencies.threePtWeight + matchup.threePtWeightDelta,
    );
    let wMid = tendencies.midWeight;
    let wIns = Math.max(0.05, tendencies.driveWeight + matchup.insWeightDelta);

    if (isUserOff && userTactics.activePreset === "3PT Barrage") w3 += 0.35;

    const totalW = Math.max(0.1, w3 + wMid + wIns);
    const roll = Math.random() * totalW;
    let shotType: "3PT" | "MID" | "INS" =
      roll < w3 ? "3PT" : roll < w3 + wMid ? "MID" : "INS";

    if (isUserOffCall && activeCall === "KICK_OUT_3") shotType = "3PT";
    if (isUserOffCall && activeCall === "POUND_PAINT") shotType = "INS";
    if (isUserOffCall && activeCall === "PICK_AND_ROLL" && Math.random() < 0.7)
      shotType = "INS";
    if (isUserDefCall && activeCall === "PROTECT_PAINT" && shotType === "INS")
      shotType = Math.random() < 0.65 ? "3PT" : "MID";

    /* 4. Foul Check */
    const foulChance =
      (shotType === "INS" ? 0.2 : 0.07) +
      matchup.foulDelta +
      (isUserOffCall &&
      (activeCall === "POUND_PAINT" || activeCall === "PICK_AND_ROLL")
        ? 0.08
        : 0) +
      (isUserDefCall && activeCall === "TRAP_BALL" ? 0.06 : 0) +
      (!isUserOff && userTactics.intentionalFoul ? 0.45 : 0);
    if (Math.random() < foulChance) {
      defenderLine.pf += 1;
      defStats.pf += 1;
      const ftCount = shotType === "3PT" ? 3 : 2;
      let made = 0;
      const ftPct = Math.max(0.45, Math.min(0.94, shooter.ratings.ft / 100));
      for (let i = 0; i < ftCount; i++) {
        shooterLine.fta += 1;
        offStats.fta += 1;
        if (Math.random() < ftPct) {
          made += 1;
          shooterLine.ftm += 1;
          offStats.ftm += 1;
        }
      }
      pointsScored = made;
      shooterLine.pts += made;
      offStats.pts += made;
      eventText = `${defender.firstName} ${defender.lastName} fouls ${shooter.firstName} ${shooter.lastName}. Hits ${made} of ${ftCount} FTs.`;
    } else {
      /* 5. Field Goal Resolution */
      const basePct =
        shotType === "3PT" ? 0.33 : shotType === "MID" ? 0.42 : 0.54;
      const offSkill =
        shotType === "3PT"
          ? shooter.ratings.threePt + shooterPosMods.threePtDelta
          : shotType === "MID"
            ? shooter.ratings.mid
            : shooter.ratings.ins + shooterPosMods.insDelta;
      const defSkill =
        shotType === "INS"
          ? defender.ratings.intD + defenderPosMods.intDDelta
          : defender.ratings.perD + defenderPosMods.perDDelta;

      let schemeBonus = 0;
      if (activeOffScheme === "Slow Motion / Princeton") {
        const teamIQ =
          offLineup.reduce((s, p) => s + p.ratings.iq, 0) / offLineup.length;
        schemeBonus += (teamIQ - 60) * 0.0025;
      }
      if (activeDefScheme === "Pack Line" && shotType === "INS")
        schemeBonus -= 0.06;
      if (activeDefScheme === "Box-and-One" && shooter.usageWeight >= 4)
        schemeBonus -= 0.09;
      schemeBonus += coachEdge * 0.022;

      schemeBonus += matchup.fgDelta;
      if (poiseActive) schemeBonus += isUserOff ? 0.025 : -0.02;
      if (isUserOffCall) {
        if (activeCall === "ISO_STAR") {
          schemeBonus += activeDefScheme === "Box-and-One" ? -0.05 : 0.04;
        } else if (activeCall === "PICK_AND_ROLL") {
          schemeBonus +=
            activeDefScheme === "Switch Everything" ? -0.035 : 0.045;
        } else if (activeCall === "KICK_OUT_3") {
          schemeBonus +=
            activeDefScheme === "2-3 Zone" || activeDefScheme === "Pack Line"
              ? 0.055
              : 0.02;
        } else if (activeCall === "POUND_PAINT") {
          schemeBonus += activeDefScheme === "Pack Line" ? -0.045 : 0.045;
        }
      }
      if (isUserDefCall) {
        if (activeCall === "TRAP_BALL") schemeBonus += 0.04; // If they beat the trap, open look
        if (activeCall === "PROTECT_PAINT" && shotType === "INS")
          schemeBonus -= 0.07;
        if (activeCall === "LOCK_STAR") schemeBonus -= 0.035;
      }

      const makePct = Math.max(
        0.14,
        Math.min(
          0.76,
          basePct +
            (offSkill - defSkill) * 0.0045 +
            shooterFluid.delta * 0.004 +
            schemeBonus +
            homeCourtBonus +
            shootJitter +
            fatiguePenalty,
        ),
      );

      shooterLine.fga += 1;
      offStats.fga += 1;
      if (shotType === "3PT") {
        shooterLine.tpa += 1;
        offStats.tpa += 1;
      }

      if (Math.random() < makePct) {
        pointsScored = shotType === "3PT" ? 3 : 2;
        shooterLine.fgm += 1;
        offStats.fgm += 1;
        if (shotType === "3PT") {
          shooterLine.tpm += 1;
          offStats.tpm += 1;
          isHighlight = true;
        }
        shooterLine.pts += pointsScored;
        offStats.pts += pointsScored;

        const teammates = offLineup.filter((p) => p.id !== shooter.id);
        const passer = teammates[Math.floor(Math.random() * teammates.length)];
        const assistChance =
          activeOffScheme === "Slow Motion / Princeton" ? 0.72 : 0.56;
        if (passer && Math.random() < assistChance) {
          next.boxScore[passer.id] = {
            ...next.boxScore[passer.id],
            ast: next.boxScore[passer.id].ast + 1,
          };
          offStats.ast += 1;
          eventText = `${shooter.firstName} ${shooter.lastName} drains the ${shotType === "3PT" ? "3-pointer" : shotType === "INS" ? "layup" : "jumper"}! (Ast: ${passer.firstName[0]}. ${passer.lastName})`;
        } else {
          eventText = `${shooter.firstName} ${shooter.lastName} scores ${pointsScored} (${shotType})!`;
        }
      } else {
        const blocked =
          shotType === "INS" && Math.random() < defender.ratings.blk / 450;
        if (blocked) {
          defenderLine.blk += 1;
          defStats.blk += 1;
        }
        const orbChance = Math.max(
          0.12,
          Math.min(
            0.4,
            0.23 +
              matchup.orbDelta +
              (isUserOffCall && activeCall === "POUND_PAINT" ? 0.07 : 0),
          ),
        );
        const isOrb = !blocked && Math.random() < orbChance;

        if (isOrb) {
          const orbPlayer =
            [...offLineup].sort(
              (a, b) =>
                b.ratings.reb +
                getPositionalModifiers(b, b.assignedSlot).rebDelta -
                (a.ratings.reb +
                  getPositionalModifiers(a, a.assignedSlot).rebDelta),
            )[0] || shooter;
          next.boxScore[orbPlayer.id] = {
            ...next.boxScore[orbPlayer.id],
            reb: next.boxScore[orbPlayer.id].reb + 1,
            orb: next.boxScore[orbPlayer.id].orb + 1,
          };
          offStats.orb += 1;
          keepPossession = true;
          eventText = `${shooter.firstName} ${shooter.lastName} misses the ${shotType}, but ${orbPlayer.firstName[0]}. ${orbPlayer.lastName} grabs the OFFENSIVE rebound!`;
        } else {
          const rebPlayer =
            [...defLineup].sort(
              (a, b) =>
                b.ratings.reb +
                getPositionalModifiers(b, b.assignedSlot).rebDelta -
                (a.ratings.reb +
                  getPositionalModifiers(a, a.assignedSlot).rebDelta),
            )[0] || defender;
          next.boxScore[rebPlayer.id] = {
            ...next.boxScore[rebPlayer.id],
            reb: next.boxScore[rebPlayer.id].reb + 1,
            drb: next.boxScore[rebPlayer.id].drb + 1,
          };
          defStats.drb += 1;
          eventText = blocked
            ? `${defender.firstName} ${defender.lastName} BLOCKS ${shooter.firstName} ${shooter.lastName}!`
            : `${shooter.firstName} ${shooter.lastName} misses the ${shotType}. Rebound ${rebPlayer.firstName[0]}. ${rebPlayer.lastName}.`;
        }
      }
    }
  }

  /* Save updated player lines */
  next.boxScore[shooter.id] = shooterLine;
  next.boxScore[defender.id] = defenderLine;

  if (isHomeOff) next.homeScore += pointsScored;
  else next.awayScore += pointsScored;

  /* Track opponent scoring run for Critical Moments */
  if (!isUserOff && pointsScored > 0) {
    next.opponentRunPoints += pointsScored;
  } else if (isUserOff && pointsScored > 0) {
    next.opponentRunPoints = 0;
  }

  next.playByPlay.unshift({
    id: `pbp-${next.half}-${next.secondsRemaining}-${Math.random().toString(36).slice(2, 6)}`,
    half: next.half,
    clock: formatClock(next.secondsRemaining),
    teamAbbr: offTeam.abbreviation,
    teamColor: offTeam.primaryColor,
    text: eventText,
    homeScore: next.homeScore,
    awayScore: next.awayScore,
    isHighlight,
  });

  if (isUserOffCall || isUserDefCall) {
    const positive = isUserOffCall
      ? pointsScored > 0 || keepPossession
      : pointsScored === 0;
    next.lastPlayOutcome = {
      label: activeCall!.replace(/_/g, " "),
      detail: eventText,
      positive,
    };
  }

  if (!keepPossession) {
    next.possession = isHomeOff ? "away" : "home";
  }

  if (next.secondsRemaining <= 0) {
    if (next.half === 1) {
      next.half = 2;
      next.secondsRemaining = 1200;
    } else if (next.homeScore === next.awayScore) {
      next.half = 3;
      next.secondsRemaining = 300;
    } else {
      next.isFinished = true;
    }
  }

  return next;
}

export function simUntilNextCriticalMoment(
  session: LiveGameSession,
  userTactics: LiveTacticalState,
): LiveGameSession {
  let curr = session;

  while (!curr.isFinished) {
    curr = simulatePossession(curr, userTactics);
    if (curr.isFinished) break;

    const userScore = curr.userIsHome ? curr.homeScore : curr.awayScore;
    const oppScore = curr.userIsHome ? curr.awayScore : curr.homeScore;
    const margin = Math.abs(userScore - oppScore);
    const oppName = curr.userIsHome ? curr.awayTeam.name : curr.homeTeam.name;

    /* Trigger 1: Opponent 10-0 Run */
    if (
      curr.opponentRunPoints >= 10 &&
      !curr.triggeredMoments.includes(`RUN_${curr.half}`)
    ) {
      curr.triggeredMoments.push(`RUN_${curr.half}`);
      curr.opponentRunPoints = 0;
      curr.activePrompt = {
        id: `RUN_${curr.half}`,
        type: "OPPONENT_RUN",
        half: curr.half === 1 ? 1 : 2,
        secondsRemaining: curr.secondsRemaining,
        homeScore: curr.homeScore,
        awayScore: curr.awayScore,
        headline: `${oppName} on a 10-0 Run!`,
        description:
          "Momentum is swinging away from you. Call a timeout to adjust your defense or slow the pace.",
        recommendedAction: "Switch Defense or Milk Clock",
      };
      break;
    }

    /* Trigger 2: Blowout / Garbage Time */
    if (
      curr.half === 2 &&
      curr.secondsRemaining <= 360 &&
      margin >= 18 &&
      !curr.triggeredMoments.includes("BLOWOUT")
    ) {
      curr.triggeredMoments.push("BLOWOUT");
      curr.activePrompt = {
        id: "BLOWOUT",
        type: "BLOWOUT_SUBS",
        half: 2,
        secondsRemaining: curr.secondsRemaining,
        homeScore: curr.homeScore,
        awayScore: curr.awayScore,
        headline:
          userScore > oppScore
            ? "Commanding Lead — Empty the Bench?"
            : "Game Out of Reach — Develop Bench?",
        description:
          "Giving your freshmen and bench players garbage-time minutes boosts their confidence and offseason potential.",
        recommendedAction: 'Select "Empty Bench (Develop)" Preset',
      };
      break;
    }

    /* Trigger 3: Crunch Time! */
    if (
      curr.half >= 2 &&
      curr.secondsRemaining <= 240 &&
      margin <= 8 &&
      !curr.triggeredMoments.includes("CRUNCH")
    ) {
      curr.triggeredMoments.push("CRUNCH");
      curr.activePrompt = {
        id: "CRUNCH",
        type: "CRUNCH_TIME",
        half: 2,
        secondsRemaining: curr.secondsRemaining,
        homeScore: curr.homeScore,
        awayScore: curr.awayScore,
        headline: "CRUNCH TIME — Final 4 Minutes!",
        description:
          "Every possession matters. Swap Defensive Lock / 3PT Barrage lineups, adjust pace, and coach it home.",
        recommendedAction: "Coach Live Possession-by-Possession",
      };
      break;
    }

    const userLineupIds = curr.userIsHome ? curr.homeLineup : curr.awayLineup;
    const userRoster = curr.userIsHome ? curr.homeRoster : curr.awayRoster;

    /* Trigger 4: Foul Trouble (2+ fouls in 1H or 4+ fouls in 2H) */
    const foulLimit = curr.half === 1 ? 2 : 4;
    const foulPlayerId = userLineupIds.find(
      (id) => (curr.boxScore[id]?.pf ?? 0) >= foulLimit,
    );
    if (
      foulPlayerId &&
      !curr.triggeredMoments.includes(`FOUL_${curr.half}_${foulPlayerId}`)
    ) {
      const p = userRoster.find((x) => x.id === foulPlayerId);
      const pf = curr.boxScore[foulPlayerId]?.pf ?? foulLimit;
      curr.triggeredMoments.push(`FOUL_${curr.half}_${foulPlayerId}`);
      curr.activePrompt = {
        id: `FOUL_${curr.half}_${foulPlayerId}`,
        type: "FOUL_TROUBLE",
        half: curr.half === 1 ? 1 : 2,
        secondsRemaining: curr.secondsRemaining,
        homeScore: curr.homeScore,
        awayScore: curr.awayScore,
        headline: `Foul Trouble: ${p?.firstName} ${p?.lastName} (${pf} PF)`,
        description:
          curr.half === 1
            ? "Your starter picked up early fouls in the first half. Gamble by leaving them in, or protect them for the second half."
            : "One more foul and they're done for the night. Protect them or ride it out?",
        recommendedAction: "Adjust Defense / Lineup Preset",
      };
      break;
    }

    /* Trigger 5: Hot Hand (16+ points and shooting well) */
    const hotPlayerId = userLineupIds.find((id) => {
      const line = curr.boxScore[id];
      return (
        line && line.pts >= 16 && line.fga >= 6 && line.fgm / line.fga >= 0.6
      );
    });
    if (hotPlayerId && !curr.triggeredMoments.includes(`HOT_${hotPlayerId}`)) {
      const p = userRoster.find((x) => x.id === hotPlayerId);
      const line = curr.boxScore[hotPlayerId];
      curr.triggeredMoments.push(`HOT_${hotPlayerId}`);
      curr.activePrompt = {
        id: `HOT_${hotPlayerId}`,
        type: "HOT_HAND",
        half: curr.half === 1 ? 1 : 2,
        secondsRemaining: curr.secondsRemaining,
        homeScore: curr.homeScore,
        awayScore: curr.awayScore,
        headline: `Heating Up: ${p?.firstName} ${p?.lastName} (${line.pts} PTS)!`,
        description: `${p?.firstName} is ${line.fgm}-for-${line.fga} from the field. Push the tempo or switch to 3PT Barrage to ride the hot hand.`,
        recommendedAction: "Switch Pace to Shoot Early or 3PT Barrage",
      };
      break;
    }

    /* Trigger 6: Final Possession / Last Shot (Under 30 seconds, 1-possession game) */
    if (
      curr.half >= 2 &&
      curr.secondsRemaining <= 30 &&
      curr.secondsRemaining > 0 &&
      margin <= 3 &&
      !curr.triggeredMoments.includes(`FINAL_SHOT_${curr.half}`)
    ) {
      curr.triggeredMoments.push(`FINAL_SHOT_${curr.half}`);
      curr.activePrompt = {
        id: `FINAL_SHOT_${curr.half}`,
        type: "FINAL_POSSESSION",
        half: 2,
        secondsRemaining: curr.secondsRemaining,
        homeScore: curr.homeScore,
        awayScore: curr.awayScore,
        headline: "FINAL POSSESSION — Game on the Line!",
        description:
          userScore >= oppScore
            ? "Under 30 seconds left with a razor-thin lead. Lock in your Defensive Lock lineup and get one stop."
            : "Under 30 seconds left and trailing by one possession. Draw up a quick bucket or foul to extend the game.",
        recommendedAction:
          userScore >= oppScore
            ? "Switch to Defensive Lock"
            : "Switch to 3PT Barrage / Shoot Early",
      };
      break;
    }
  }

  return curr;
}

export function simToEnd(
  session: LiveGameSession,
  userTactics: LiveTacticalState,
): LiveGameSession {
  let curr = session;
  while (!curr.isFinished) {
    curr = simulatePossession(curr, userTactics);
  }
  return curr;
}
