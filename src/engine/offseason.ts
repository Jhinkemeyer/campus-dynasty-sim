import { getEndgameDevBonus } from "./endgameSinks";
import {
  calculateBoosterDonation,
  evaluateSecretAwards,
  getTeamFacilities,
  hasDynastyCompound,
} from "./campusBuilder";
import {
  evaluateJobSecurity,
  generateBuyGameInvites,
  generateRivalCandidates,
  type JobSecurityResult,
  type BuyGameInvite,
} from "./stakesAndRivals";
import type { Team } from "../types/team";
import type { Player, ClassYear, Position } from "../types/player";
import type { Coach } from "../types/coach";
import type { DynastyRulesConfig } from "../types/league";
import type { AdGoal } from "../types/schedule";
import { generatePlayerForTeam } from "../data/universeGenerator";
import { calculateEffectiveRating } from "./positionalFluidity";
import {
  runConferenceRealignment,
  runDivisionReclassification,
  type DivisionJumpInvite,
  checkUserConferenceUpgrade,
  type ConferenceUpgradeInvite,
} from "./realignment";
import {
  computeNbaDraftBoard,
  generateSeasonRecap,
  type SeasonRecapData,
} from "./awardsAndDraft";

export interface OffseasonReport {
  seasonYear: number;
  wins: number;
  losses: number;
  confWins: number;
  confLosses: number;
  xpEarned: number;
  graduatedNames: string[];
  mysteryEvents: { playerName: string; text: string; isPositive: boolean }[];
  topImprovers: { playerName: string; oldOvr: number; newOvr: number }[];
  incomingFreshmen: Player[];
  realignmentLog: string[];
  userDivisionInvite?: DivisionJumpInvite | null;
  userConferenceInvite?: ConferenceUpgradeInvite | null;
  seasonRecap?: SeasonRecapData;
  postseasonSummary?: {
    confChampName?: string;
    natlChampName?: string;
    userWonConf?: boolean;
    userWonNatl?: boolean;
  };
  jobSecurity?: JobSecurityResult;
  buyGameInvites?: BuyGameInvite[];
  rivalCandidates?: Team[];
  boosterFunds?: number;
  updatedTeams: Team[];
  updatedPlayers: Player[];
  updatedCoach: Coach;
}

const NEXT_CLASS: Record<ClassYear, ClassYear | "GRAD"> = {
  FR: "SO",
  SO: "JR",
  JR: "SR",
  SR: "GRAD",
};

const POSITIONS: Position[] = ["PG", "SG", "SF", "PF", "C"];

function clamp(val: number, min = 30, max = 99): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function runOffseason(
  seasonYear: number,
  userTeam: Team,
  allTeams: Team[],
  allPlayers: Player[],
  coach: Coach,
  rules: DynastyRulesConfig,
  adGoals: AdGoal[],
  postseasonSummary?: {
    confChampName?: string;
    natlChampName?: string;
    userWonConf?: boolean;
    userWonNatl?: boolean;
  },
): OffseasonReport {
  const graduatedNames: string[] = [];
  const departingUserPlayers: Player[] = [];
  const draftBoard = computeNbaDraftBoard(allTeams, allPlayers, userTeam.id);
  const draftedPlayerIds = new Set(draftBoard.map((d) => d.playerId));
  const mysteryEvents: {
    playerName: string;
    text: string;
    isPositive: boolean;
  }[] = [];
  const topImprovers: { playerName: string; oldOvr: number; newOvr: number }[] =
    [];
  const incomingFreshmen: Player[] = [];

  const difficulty = rules.difficulty || "Standard";
  const diffDevMult =
    difficulty === "Casual" ? 1.2 : difficulty === "Hardcore" ? 0.85 : 1.0;
  const diffRollMult =
    difficulty === "Casual" ? 1.25 : difficulty === "Hardcore" ? 0.75 : 1.0;

  /* 1. Calculate AD Goal Bonus XP */
  const completedGoalsXp = adGoals
    .filter((g) => g.completed)
    .reduce((sum, g) => sum + g.rewardXp, 0);
  const seasonBonusXp = userTeam.wins * 8 + Math.round(completedGoalsXp * 0.5);

  const totalGames = Math.max(1, userTeam.wins + userTeam.losses);
  const winPct = userTeam.wins / totalGames;
  let coachPrestigeDelta = 0;
  if (winPct >= 0.75) coachPrestigeDelta = 5;
  else if (winPct >= 0.65) coachPrestigeDelta = 3;
  else if (winPct >= 0.55) coachPrestigeDelta = 2;
  else if (winPct >= 0.45) coachPrestigeDelta = 1;
  else if (winPct < 0.3) coachPrestigeDelta = -2;
  else if (winPct < 0.4) coachPrestigeDelta = -1;
  if (userTeam.wins >= 20) coachPrestigeDelta += 2;

  /* 2. Archive Coach History & Add XP */
  const confPeers = allTeams.filter(
    (t) => t.tier === userTeam.tier && t.conferenceId === userTeam.conferenceId,
  );
  const bestConfWins = Math.max(...confPeers.map((t) => t.confWins), 0);
  const wonConfReg =
    confPeers.length > 1 &&
    userTeam.confWins > 0 &&
    userTeam.confWins >= bestConfWins;

  const postseasonLabel = postseasonSummary?.userWonNatl
    ? "National Champ"
    : postseasonSummary?.userWonConf
      ? "Conf Tourney Champ"
      : wonConfReg
        ? "Conf Reg Champ"
        : userTeam.wins >= 18
          ? "Postseason Bid"
          : "Regular Season";

  /* 2. Archive Coach History & Add XP */
  const updatedCoach: Coach = {
    ...coach,
    age: coach.age + 1,
    prestige: clamp((coach.prestige ?? 30) + coachPrestigeDelta, 10, 99),
    xpPoints: coach.xpPoints + seasonBonusXp,
    activeFocusCamp: null,
    confRegTitles: (coach.confRegTitles || 0) + (wonConfReg ? 1 : 0),
    history: [
      {
        year: seasonYear,
        teamId: userTeam.id,
        teamName: userTeam.name,
        tier: userTeam.tier,
        conferenceId: userTeam.conferenceId,
        prestigeAtEnd: userTeam.prestige,
        wins: userTeam.wins,
        losses: userTeam.losses,
        confWins: userTeam.confWins,
        confLosses: userTeam.confLosses,
        postseasonResult: postseasonLabel,
        wonConfTitle: Boolean(postseasonSummary?.userWonConf || wonConfReg),
        wonNatlTitle: Boolean(postseasonSummary?.userWonNatl),
      },
      ...coach.history,
    ],
  };

  /* 3. Process Every Team's Roster (Graduation, Redshirts, Mystery Rolls, Progression) */
  const nextPlayers: Player[] = [];
  const nextTeams: Team[] = [];

  const playersByTeam = new Map<string, Player[]>();
  allPlayers.forEach((p) => {
    if (!p.teamId) return;
    const list = playersByTeam.get(p.teamId) || [];
    list.push(p);
    playersByTeam.set(p.teamId, list);
  });

  allTeams.forEach((team) => {
    const isUser = team.id === userTeam.id;
    const practiceBonus = isUser
      ? (getTeamFacilities(team).practice - 2) * 2 +
        (hasDynastyCompound(team) ? 3 : 0) +
        getEndgameDevBonus(coach)
      : 0;
    const devRating = isUser
      ? clamp(coach.develop + practiceBonus, 30, 99)
      : 55;
    const teamRoster = playersByTeam.get(team.id) || [];
    const survivingPlayers: Player[] = [];

    teamRoster.forEach((p) => {
      const fullName = `${p.firstName} ${p.lastName}`;

      /* Check Graduation (JuCo maxes out after SO; others after SR) */
      const isJuCoGrad =
        team.tier === "JUCO" && p.classYear === "SO" && !p.isRedshirt;
      const nextClass = p.isRedshirt ? p.classYear : NEXT_CLASS[p.classYear];

      const isDraftedEarly =
        draftedPlayerIds.has(p.id) && !isJuCoGrad && nextClass !== "GRAD";

      if (isJuCoGrad || nextClass === "GRAD" || isDraftedEarly) {
        if (isUser) {
          departingUserPlayers.push(p);
          graduatedNames.push(
            `${fullName} (${p.classYear} ${p.naturalPos}, ${p.ratings.ovr} OVR${
              isDraftedEarly ? " — NBA Draft" : ""
            })`,
          );
        }
        return;
      }

      const oldOvr = p.ratings.ovr;
      const updatedRatings = { ...p.ratings };
      const updatedHidden = { ...p.hidden };
      let updatedHeight = p.heightInches;
      const historyLog = [...p.offseasonHistoryLog];

      /* Redshirt Bonus */
      const wasRedshirt = p.isRedshirt;
      if (wasRedshirt) {
        updatedRatings.pot = clamp(updatedRatings.pot + 2);
      }

      /* Culture & Mystery Potential Rolls */
      if (rules.enableMysteryRolls) {
        const roll = Math.random() / diffRollMult;

        if (
          team.culture === "Military_Academy" &&
          roll < 0.09 &&
          p.hidden.workEthic >= 70
        ) {
          const potBump = Math.floor(Math.random() * 3) + 2;
          updatedRatings.pot = clamp(updatedRatings.pot + potBump);
          updatedRatings.con = clamp(updatedRatings.con + 3);
          const msg = `Regimented Grit: Thrived in academy structure (+${potBump} POT, +3 CON).`;
          historyLog.push(`${seasonYear}: ${msg}`);
          if (isUser)
            mysteryEvents.push({
              playerName: fullName,
              text: msg,
              isPositive: true,
            });
        } else if (team.culture === "Academic_Elite" && roll < 0.08) {
          updatedRatings.iq = clamp(updatedRatings.iq + 3);
          updatedRatings.pass = clamp(updatedRatings.pass + 2);
          updatedRatings.pot = clamp(updatedRatings.pot + 2);
          const msg = `Film Room Savant: Mastered the playbook (+3 IQ, +2 PASS, +2 POT).`;
          historyLog.push(`${seasonYear}: ${msg}`);
          if (isUser)
            mysteryEvents.push({
              playerName: fullName,
              text: msg,
              isPositive: true,
            });
        } else if (team.culture === "D3_Homegrown" && roll < 0.07) {
          const inchGain = Math.random() < 0.7 ? 1 : 2;
          updatedHeight += inchGain;
          updatedRatings.ath = clamp(updatedRatings.ath + 4);
          updatedRatings.pot = clamp(updatedRatings.pot + 4);
          const msg = `Late Growth Spurt: Grew ${inchGain}" over the summer (+4 ATH, +4 POT)!`;
          historyLog.push(`${seasonYear}: ${msg}`);
          if (isUser)
            mysteryEvents.push({
              playerName: fullName,
              text: msg,
              isPositive: true,
            });
        } else if (team.culture === "JuCo_Talent_Pool") {
          if (roll < 0.14 && p.hidden.discipline < 65) {
            const potDrop = Math.floor(Math.random() * 3) + 2;
            updatedRatings.pot = clamp(updatedRatings.pot - potDrop);
            const msg = `Off-Court Setback: Struggled with classes & focus (-${potDrop} POT).`;
            historyLog.push(`${seasonYear}: ${msg}`);
            if (isUser)
              mysteryEvents.push({
                playerName: fullName,
                text: msg,
                isPositive: false,
              });
          } else if (roll > 0.92) {
            updatedHidden.battleTested = true;
            updatedRatings.pot = clamp(updatedRatings.pot + 3);
            const msg = `Battle-Tested: Locked in and earned scout attention (+3 POT).`;
            historyLog.push(`${seasonYear}: ${msg}`);
            if (isUser)
              mysteryEvents.push({
                playerName: fullName,
                text: msg,
                isPositive: true,
              });
          }
        } else if (roll < 0.03) {
          updatedRatings.pot = clamp(updatedRatings.pot + 3);
          const msg = `Summer Breakout: Lived in the gym all offseason (+3 POT).`;
          historyLog.push(`${seasonYear}: ${msg}`);
          if (isUser)
            mysteryEvents.push({
              playerName: fullName,
              text: msg,
              isPositive: true,
            });
        }
      }

      /* Standard Skill Progression toward Potential */
      const headroom = Math.max(0, updatedRatings.pot - oldOvr);
      const devFactor =
        ((devRating / 100) * 0.45 + (p.hidden.workEthic / 100) * 0.25) *
        diffDevMult;
      const baseGrowth = Math.max(
        1,
        Math.round(headroom * devFactor * (wasRedshirt ? 1.25 : 1.0)),
      );

      if (headroom > 0) {
        updatedRatings.ins = clamp(updatedRatings.ins + baseGrowth);
        updatedRatings.mid = clamp(updatedRatings.mid + baseGrowth);
        updatedRatings.threePt = clamp(updatedRatings.threePt + baseGrowth);
        updatedRatings.sht = Math.round(
          updatedRatings.ins * 0.35 +
            updatedRatings.mid * 0.25 +
            updatedRatings.threePt * 0.4,
        );
        updatedRatings.hdl = clamp(
          updatedRatings.hdl + Math.max(1, Math.floor(baseGrowth * 0.8)),
        );
        updatedRatings.pass = clamp(
          updatedRatings.pass + Math.max(1, Math.floor(baseGrowth * 0.8)),
        );
        updatedRatings.reb = clamp(
          updatedRatings.reb + Math.max(1, Math.floor(baseGrowth * 0.8)),
        );
        updatedRatings.perD = clamp(updatedRatings.perD + baseGrowth);
        updatedRatings.intD = clamp(updatedRatings.intD + baseGrowth);
        updatedRatings.stl = clamp(
          updatedRatings.stl + Math.floor(baseGrowth * 0.7),
        );
        updatedRatings.blk = clamp(
          updatedRatings.blk + Math.floor(baseGrowth * 0.7),
        );
        updatedRatings.iq = clamp(updatedRatings.iq + 2);
        updatedRatings.off = Math.round(
          updatedRatings.sht * 0.45 +
            updatedRatings.hdl * 0.25 +
            updatedRatings.pass * 0.2 +
            updatedRatings.ath * 0.1,
        );
        updatedRatings.def = Math.round(
          updatedRatings.perD * 0.3 +
            updatedRatings.intD * 0.3 +
            updatedRatings.reb * 0.2 +
            updatedRatings.stl * 0.1 +
            updatedRatings.blk * 0.1,
        );
      }

      const progressedPlayer: Player = {
        ...p,
        classYear: nextClass,
        heightInches: updatedHeight,
        isRedshirt: false,
        hasUsedRedshirt: p.hasUsedRedshirt || wasRedshirt,
        ratings: updatedRatings,
        hidden: updatedHidden,
        offseasonHistoryLog: historyLog,
        seasonStats: {
          gp: 0,
          gs: 0,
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
        },
      };

      const { effectiveOvr } = calculateEffectiveRating(
        progressedPlayer,
        progressedPlayer.naturalPos,
      );
      progressedPlayer.ratings.ovr = effectiveOvr;

      if (isUser && effectiveOvr > oldOvr) {
        topImprovers.push({
          playerName: fullName,
          oldOvr,
          newOvr: effectiveOvr,
        });
      }

      survivingPlayers.push(progressedPlayer);
    });

    /* 4. Fill Open Roster Spots with Incoming Freshmen (AI teams only; User recruits interactively) */
    if (!isUser) {
      const needed = Math.max(0, 11 - survivingPlayers.length);
      const posCounts: Record<Position, number> = {
        PG: 0,
        SG: 0,
        SF: 0,
        PF: 0,
        C: 0,
      };
      survivingPlayers.forEach((p) => {
        posCounts[p.naturalPos] = (posCounts[p.naturalPos] || 0) + 1;
      });

      for (let i = 0; i < needed; i++) {
        const neediestPos = [...POSITIONS].sort(
          (a, b) => posCounts[a] - posCounts[b],
        )[0];
        posCounts[neediestPos] += 1;
        const recruit = generatePlayerForTeam(
          team,
          neediestPos,
          false,
          100 + i,
        );
        recruit.classYear = "FR";
        survivingPlayers.push(recruit);
      }
    }

    /* 5. Recalculate Team Power, Prestige Adjustment, and Reset Record */
    const top8 = [...survivingPlayers]
      .sort((a, b) => b.ratings.ovr - a.ratings.ovr)
      .slice(0, 8);
    const newOff = Math.round(
      top8.reduce((s, p) => s + p.ratings.off, 0) / top8.length,
    );
    const newDef = Math.round(
      top8.reduce((s, p) => s + p.ratings.def, 0) / top8.length,
    );
    const newPower = Math.round((newOff + newDef) / 2);

    const prestigeDelta =
      team.wins >= 13 ? 2 : team.wins >= 10 ? 1 : team.wins <= 5 ? -1 : 0;

    const madeTourney = team.wins >= 20 || team.confWins >= 13;
    const wonTitle = team.wins >= 27;
    const seasonRecord = {
      year: seasonYear,
      wins: team.wins,
      losses: team.losses,
      confWins: team.confWins,
      confLosses: team.confLosses,
      madeTournament: madeTourney,
      wonChampionship: wonTitle,
      prestige: clamp(team.prestige + prestigeDelta, 15, 99),
    };
    const updatedHistory = [seasonRecord, ...(team.recentHistory || [])].slice(
      0,
      10,
    );

    nextTeams.push({
      ...team,
      prestige: clamp(team.prestige + prestigeDelta, 15, 99),
      recentHistory: updatedHistory,
      power: newPower,
      offRating: newOff,
      defRating: newDef,
      wins: 0,
      losses: 0,
      confWins: 0,
      confLosses: 0,
      streak: 0,
      quadrants: {
        q1: { w: 0, l: 0 },
        q2: { w: 0, l: 0 },
        q3: { w: 0, l: 0 },
        q4: { w: 0, l: 0 },
      },
    });

    nextPlayers.push(...survivingPlayers);
  });

  topImprovers.sort((a, b) => b.newOvr - b.oldOvr - (a.newOvr - a.oldOvr));

  const realigned = runConferenceRealignment(
    nextTeams,
    seasonYear,
    rules.enableConfRealignment,
  );

  const divJump = runDivisionReclassification(
    realigned.teams,
    userTeam.id,
    seasonYear,
    rules.enableConfRealignment && rules.enableFourTierPyramid,
  );

  const userConferenceInvite = !divJump.userDivisionInvite
    ? checkUserConferenceUpgrade(
        divJump.teams,
        userTeam.id,
        seasonYear,
        rules.enableConfRealignment,
      )
    : null;

  const seasonRecap = generateSeasonRecap({
    seasonYear,
    userTeam,
    allTeams,
    allPlayers,
    coach,
    departingUserPlayers,
    precomputedDraftBoard: draftBoard,
  });

  const userWonCoty = seasonRecap.awards.some(
    (a) => a.award === "Coach of the Year" && a.isUserTeam,
  );
  updatedCoach.playersDrafted =
    (updatedCoach.playersDrafted || 0) + seasonRecap.proAlumniSummary.nba;
  updatedCoach.proAlumni =
    (updatedCoach.proAlumni || 0) + seasonRecap.proAlumniSummary.pro;
  updatedCoach.nbaLotteryPicks =
    (updatedCoach.nbaLotteryPicks || 0) +
    seasonRecap.proAlumniSummary.nbaLottery;
  updatedCoach.nbaDraftees =
    (updatedCoach.nbaDraftees || 0) + seasonRecap.proAlumniSummary.nbaOther;
  updatedCoach.gLeagueAlumni =
    (updatedCoach.gLeagueAlumni || 0) + seasonRecap.proAlumniSummary.gLeague;
  updatedCoach.euroLeagueAlumni =
    (updatedCoach.euroLeagueAlumni || 0) +
    seasonRecap.proAlumniSummary.euroLeague;
  updatedCoach.otherProAlumni =
    (updatedCoach.otherProAlumni || 0) + seasonRecap.proAlumniSummary.otherPro;
  if (updatedCoach.history[0]) {
    updatedCoach.history[0] = {
      ...updatedCoach.history[0],
      drafteesCount: seasonRecap.proAlumniSummary.nba,
    };
  }
  if (userWonCoty) {
    updatedCoach.natlCoachOfYear = (updatedCoach.natlCoachOfYear || 0) + 1;
  }

  const jobSecurity = evaluateJobSecurity({
    currentSecurity: coach.jobSecurity ?? 75,
    team: userTeam,
    wins: userTeam.wins,
    losses: userTeam.losses,
    adGoals,
    enableAdFiring: rules.enableAdFiring,
    wonConfTitle: postseasonSummary?.userWonConf,
    wonNatlTitle: postseasonSummary?.userWonNatl,
  });
  updatedCoach.jobSecurity = jobSecurity.newSecurity;

  const boosterFunds = calculateBoosterDonation({
    team: userTeam,
    wins: userTeam.wins,
    wonConfTitle: postseasonSummary?.userWonConf,
    wonNatlTitle: postseasonSummary?.userWonNatl,
    proAlumniThisYear: seasonRecap.proAlumniSummary.total,
  });
  updatedCoach.programFunds = (updatedCoach.programFunds || 0) + boosterFunds;
  updatedCoach.secretAwards = evaluateSecretAwards(updatedCoach, userTeam);

  const buyGameInvites = generateBuyGameInvites(userTeam, divJump.teams);
  const rivalCandidates = generateRivalCandidates(userTeam, divJump.teams);

  return {
    seasonYear,
    wins: userTeam.wins,
    losses: userTeam.losses,
    confWins: userTeam.confWins,
    confLosses: userTeam.confLosses,
    xpEarned: seasonBonusXp,
    graduatedNames,
    mysteryEvents,
    topImprovers: topImprovers.slice(0, 5),
    incomingFreshmen,
    realignmentLog: [...divJump.divisionLog, ...realigned.realignmentLog],
    userDivisionInvite: divJump.userDivisionInvite,
    userConferenceInvite,
    seasonRecap,
    postseasonSummary,
    jobSecurity,
    buyGameInvites,
    rivalCandidates,
    boosterFunds,
    updatedTeams: divJump.teams,
    updatedPlayers: nextPlayers,
    updatedCoach,
  };
}
