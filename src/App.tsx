import { useState, useMemo, useEffect } from "react";
import {
  Home,
  Users,
  Trophy,
  Crown,
  RefreshCw,
  Calendar,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { generateDefaultUniverse } from "./data/universeGenerator";
import { expandUniverse } from "./data/universeExpander";
import type { OffensiveScheme, DefensiveScheme } from "./types/team";
import { NewDynastyWizard } from "./pages/NewDynastyWizard";
import { calculateEffectiveRating } from "./engine/positionalFluidity";
import type { DynastyRulesConfig } from "./types/league";
import type { Coach } from "./types/coach";
import { RotationManager } from "./components/roster/RotationManager";
import type { Position, Player } from "./types/player";
import { initGameSession, simToEnd } from "./engine/gameSim";
import { GameModal } from "./pages/GameModal";
import type { LiveGameSession } from "./types/game";
import {
  generateSeasonSchedule,
  generateAdGoals,
} from "./engine/scheduleGenerator";
import { ScheduleModal } from "./components/schedule/ScheduleModal";
import type { ScheduledGame, AdGoal } from "./types/schedule";
import { db } from "./db/database";
import { runOffseason } from "./engine/offseason";
import type { OffseasonReport } from "./engine/offseason";
import { OffseasonModal } from "./pages/OffseasonModal";
import {
  createConferenceTournament,
  createPostseasonBracket,
  advanceBracketRound,
  createNitBracket,
} from "./engine/tournaments";
import type { PostseasonBracket, BracketMatchup } from "./types/tournament";
import { TournamentModal } from "./pages/TournamentModal";
import { RecruitingModal } from "./pages/RecruitingModal";
import { SaveHub } from "./pages/SaveHub";
import { loadSaveSlot, writeSaveSlot, type SaveSlotId } from "./db/saveSlots";
import { simulateLeagueGameDay } from "./engine/leagueSim";
import { ConferenceStandings } from "./components/league/ConferenceStandings";
import { LeagueLeaders } from "./components/league/LeagueLeaders";
import { Top25Polls } from "./components/league/Top25Polls";
import { getTop25Map } from "./engine/rankings";
import {
  generatePreseasonArticle,
  generateGameRecapArticle,
  generateChampionshipArticle,
  type NewsArticle,
  generateNarrativeColumn,
} from "./engine/newspaper";
import { LocalNewspaper } from "./components/news/LocalNewspaper";
import {
  applyDivisionJump,
  type DivisionJumpInvite,
  applyConferenceUpgrade,
  type ConferenceUpgradeInvite,
} from "./engine/realignment";
import {
  getTeamFacilities,
  getFacilityUpgradeCost,
  getNamingRightsStatus,
  evaluateSecretAwards,
  SECRET_AWARDS,
  getMaxFacilityStars,
  hasDynastyCompound,
} from "./engine/campusBuilder";
import { getEffectiveCoachRatings, getBadgeTier } from "./engine/endgameSinks";
import { calculateHofIndex } from "./engine/hallOfFame";
import { RetirementModal } from "./pages/RetirementModal";

const POSITIONS: Position[] = ["PG", "SG", "SF", "PF", "C"];

function getRatingColor(val: number): string {
  if (val >= 75) return "text-accent-green font-bold";
  if (val >= 60) return "text-accent-orange font-bold";
  return "text-accent-red font-bold";
}

export function App() {
  const initialUniverse = useMemo(() => {
    const base = generateDefaultUniverse();
    return expandUniverse(base.teams, base.players);
  }, []);
  const [teams, setTeams] = useState(initialUniverse.teams);
  const [players, setPlayers] = useState(initialUniverse.players);
  const [rules, setRules] = useState<DynastyRulesConfig | null>(null);
  const [activeSlotId, setActiveSlotId] = useState<SaveSlotId | null>(null);
  const [coach, setCoach] = useState<Coach | null>(null);
  const [activeTab, setActiveTab] = useState<
    "Home" | "Program" | "League" | "Dynasty"
  >("Home");
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [leagueSubTab, setLeagueSubTab] = useState<
    "standings" | "polls" | "leaders" | "news"
  >("standings");
  const [rosterSubTab, setRosterSubTab] = useState<
    "Ratings" | "Rotation" | "Positional_Fluidity" | "Campus"
  >("Ratings");
  const [rosterSortKey, setRosterSortKey] = useState<
    | "name"
    | "slot"
    | "ovr"
    | "pot"
    | "off"
    | "def"
    | "sht"
    | "hdl"
    | "pass"
    | "reb"
    | "perD"
    | "intD"
    | "stl"
    | "blk"
  >("ovr");
  const [rosterSortDir, setRosterSortDir] = useState<"asc" | "desc">("desc");
  const [activeGame, setActiveGame] = useState<{
    session: LiveGameSession;
    mode: "instant" | "coach";
    tournamentMatchupId?: string;
  } | null>(null);
  const [schedule, setSchedule] = useState<ScheduledGame[]>([]);
  const [adGoals, setAdGoals] = useState<AdGoal[]>([]);
  const [showSchedule, setShowSchedule] = useState(false);
  const [simProgress, setSimProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [seasonYear, setSeasonYear] = useState(2026);
  const [offseasonReport, setOffseasonReport] =
    useState<OffseasonReport | null>(null);
  const [tournament, setTournament] = useState<PostseasonBracket | null>(null);
  const [postseasonRecap, setPostseasonRecap] = useState<{
    confChampName?: string;
    natlChampName?: string;
    userWonConf?: boolean;
    userWonNatl?: boolean;
  }>({});
  const [showRecruiting, setShowRecruiting] = useState(false);
  const [showRetirement, setShowRetirement] = useState(false);
  const [showCareerLog, setShowCareerLog] = useState(false);
  const [isLoadingSave, setIsLoadingSave] = useState(true);

  // Load saved dynasty on startup
  useEffect(() => {
    db.saves.get("active-dynasty").then((saved) => {
      if (saved) {
        setSeasonYear(saved.seasonYear);
        setRules(saved.rules);
        setCoach(saved.coach);
        setTeams(saved.teams);
        setPlayers(saved.players);
        setSchedule(saved.schedule);
        setAdGoals(saved.adGoals);
      }
      setIsLoadingSave(false);
    });
  }, []);

  // Auto-save active dynasty to its selected slot (debounced 1.5s for mobile/large saves)
  useEffect(() => {
    if (!activeSlotId || !rules || !coach || teams.length === 0) return;
    const timer = setTimeout(() => {
      writeSaveSlot({
        slotId: activeSlotId,
        seasonYear,
        rules,
        coach,
        teams,
        players,
        schedule,
        adGoals,
        articles,
      });
    }, 1500);

    return () => clearTimeout(timer);
  }, [
    activeSlotId,
    seasonYear,
    rules,
    coach,
    teams,
    players,
    schedule,
    adGoals,
    articles,
  ]);

  const handleLoadSlot = async (slotId: SaveSlotId) => {
    const saved = await loadSaveSlot(slotId);
    if (!saved) return;
    setRules(saved.rules);
    setCoach(saved.coach);
    setTeams(saved.teams);
    setPlayers(saved.players);
    setSeasonYear(saved.seasonYear);
    setSchedule(saved.schedule);
    setAdGoals(saved.adGoals);
    setArticles(saved.articles || []);
    setActiveSlotId(slotId);
  };

  const handleStartNewInSlot = (slotId: SaveSlotId) => {
    const base = generateDefaultUniverse();
    const fresh = expandUniverse(base.teams, base.players);
    setTeams(fresh.teams);
    setPlayers(fresh.players);
    setRules(null);
    setCoach(null);
    setSeasonYear(2026);
    setSchedule([]);
    setAdGoals([]);
    setArticles([]);
    setActiveSlotId(slotId);
  };

  const handleReturnToSaveHub = () => {
    setActiveGame(null);
    setTournament(null);
    setOffseasonReport(null);
    setShowRecruiting(false);
    setActiveSlotId(null);
    setCoach(null);
  };

  const handleConfirmSuccession = (
    nextCoach: Coach,
    startingTeamId: string,
  ) => {
    const nextTeam = teams.find((t) => t.id === startingTeamId) || teams[0];
    const nextRoster = players.filter((p) => p.teamId === startingTeamId);

    setCoach(nextCoach);
    setSchedule(generateSeasonSchedule(nextTeam, teams));
    setAdGoals(generateAdGoals(nextTeam));
    setArticles((prev) => [
      generatePreseasonArticle(seasonYear, nextTeam, nextRoster, nextCoach),
      ...prev.slice(0, 49),
    ]);
    setShowRetirement(false);
    setActiveTab("Home");
  };

  const handleResetDynasty = async () => {
    handleReturnToSaveHub();
  };

  if (isLoadingSave) {
    return (
      <div className="min-h-screen bg-bg-main text-zinc-400 flex items-center justify-center text-sm font-semibold">
        Loading Dynasty...
      </div>
    );
  }

  if (!activeSlotId) {
    return (
      <SaveHub
        onSelectExistingSlot={handleLoadSlot}
        onStartNewInSlot={handleStartNewInSlot}
      />
    );
  }

  if (!rules || !coach) {
    return (
      <NewDynastyWizard
        teams={teams}
        onLoadCustomPack={(customTeams, customPlayers) => {
          setTeams(customTeams);
          setPlayers(customPlayers);
        }}
        onCompleteSetup={(newRules, newCoach, selectedTeamId) => {
          setRules(newRules);
          setCoach({ ...newCoach, currentTeamId: selectedTeamId });
          const pickedTeam =
            teams.find((t) => t.id === selectedTeamId) || teams[0];
          setSchedule(generateSeasonSchedule(pickedTeam, teams));
          setAdGoals(generateAdGoals(pickedTeam));
          const pickedRoster = players.filter(
            (p) => p.teamId === selectedTeamId,
          );
          setArticles([
            generatePreseasonArticle(2026, pickedTeam, pickedRoster, {
              ...newCoach,
              currentTeamId: selectedTeamId,
            }),
          ]);
          setTeams((prev) =>
            prev.map((t) =>
              t.id === selectedTeamId
                ? {
                    ...t,
                    offensiveScheme: newCoach.preferredOffense,
                    defensiveScheme: newCoach.preferredDefense,
                  }
                : t,
            ),
          );
        }}
      />
    );
  }

  const userTeam = teams.find((t) => t.id === coach.currentTeamId) || teams[0];
  const userTierTop25 = getTop25Map(teams, userTeam.tier);
  const userRank = userTierTop25.get(userTeam.id);
  const teamRoster = players
    .filter((p) => p.teamId === userTeam.id)
    .sort((a, b) => b.ratings.ovr - a.ratings.ovr);
  const handleRosterSort = (key: typeof rosterSortKey) => {
    if (rosterSortKey === key) {
      setRosterSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setRosterSortKey(key);
      setRosterSortDir(key === "name" || key === "slot" ? "asc" : "desc");
    }
  };

  const sortedTeamRoster = [...teamRoster].sort((a, b) => {
    const mult = rosterSortDir === "asc" ? 1 : -1;
    if (rosterSortKey === "name") {
      return a.lastName.localeCompare(b.lastName) * mult;
    }
    if (rosterSortKey === "slot") {
      return (
        (POSITIONS.indexOf(a.assignedSlot) -
          POSITIONS.indexOf(b.assignedSlot)) *
        mult
      );
    }
    if (rosterSortKey === "ovr") {
      const aOvr = calculateEffectiveRating(
        a,
        a.assignedSlot,
        userTeam.offensiveScheme,
      ).effectiveOvr;
      const bOvr = calculateEffectiveRating(
        b,
        b.assignedSlot,
        userTeam.offensiveScheme,
      ).effectiveOvr;
      return (aOvr - bOvr) * mult;
    }
    return (a.ratings[rosterSortKey] - b.ratings[rosterSortKey]) * mult;
  });

  const cycleAssignedPosition = (playerId: string, currentSlot: Position) => {
    const nextSlot =
      POSITIONS[(POSITIONS.indexOf(currentSlot) + 1) % POSITIONS.length];
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === playerId ? { ...p, assignedSlot: nextSlot } : p,
      ),
    );
  };

  const handleUpgradeFacility = (key: "arena" | "practice" | "campusNil") => {
    const currentFac = getTeamFacilities(userTeam);
    const currentStars = currentFac[key];
    const maxStars = getMaxFacilityStars(userTeam.tier);
    if (currentStars >= maxStars) return;
    const cost = getFacilityUpgradeCost(currentStars);
    const funds = coach.programFunds || 0;
    if (funds < cost) return;

    const nextFac = { ...currentFac, [key]: currentStars + 1 };
    const updatedUserTeam = { ...userTeam, facilities: nextFac };

    setTeams((prev) =>
      prev.map((t) => (t.id === userTeam.id ? updatedUserTeam : t)),
    );
    setCoach((prev) => {
      if (!prev) return prev;
      const nextCoach = {
        ...prev,
        programFunds: (prev.programFunds || 0) - cost,
      };
      nextCoach.secretAwards = evaluateSecretAwards(nextCoach, updatedUserTeam);
      return nextCoach;
    });
  };

  const handleUpdatePlayer = (playerId: string, updates: Partial<Player>) => {
    setPlayers((prev) =>
      prev.map((p) => (p.id === playerId ? { ...p, ...updates } : p)),
    );
  };

  const handleSetStarter = (slot: Position, playerId: string) => {
    setPlayers((prev) =>
      prev.map((p) => {
        if (p.teamId !== userTeam.id) return p;
        if (p.id === playerId) {
          return {
            ...p,
            isStarter: true,
            assignedSlot: slot,
            isRedshirt: false,
          };
        }
        if (p.isStarter && p.assignedSlot === slot) {
          return { ...p, isStarter: false };
        }
        return p;
      }),
    );
  };

  const handleAutoBalanceMinutes = () => {
    const active = teamRoster.filter((p) => !p.isRedshirt);
    const distribution = [32, 30, 28, 28, 26, 18, 15, 13, 10]; // Sums to 200
    const updatedMap = new Map<string, number>();

    active.forEach((p, idx) => {
      updatedMap.set(p.id, distribution[idx] ?? 0);
    });

    setPlayers((prev) =>
      prev.map((p) =>
        updatedMap.has(p.id)
          ? { ...p, targetMinutes: updatedMap.get(p.id)! }
          : p,
      ),
    );
  };

  const nextScheduledGame = schedule.find((g) => !g.played) || null;
  const nextOpponent = nextScheduledGame
    ? teams.find((t) => t.id === nextScheduledGame.opponentId) || null
    : null;

  const startNextGame = (mode: "instant" | "coach") => {
    if (!nextScheduledGame || !nextOpponent) return;
    const oppRoster = players.filter((p) => p.teamId === nextOpponent.id);
    const session = nextScheduledGame.isHome
      ? initGameSession(
          userTeam,
          nextOpponent,
          teamRoster,
          oppRoster,
          true,
          getEffectiveCoachRatings(coach),
        )
      : initGameSession(
          nextOpponent,
          userTeam,
          oppRoster,
          teamRoster,
          false,
          getEffectiveCoachRatings(coach),
        );
    setActiveGame({ session, mode });
  };

  const handleFinishGame = (finalSession: LiveGameSession) => {
    const userScore = finalSession.userIsHome
      ? finalSession.homeScore
      : finalSession.awayScore;
    const oppScore = finalSession.userIsHome
      ? finalSession.awayScore
      : finalSession.homeScore;
    const userWon = userScore > oppScore;
    const oppTeam = finalSession.userIsHome
      ? finalSession.awayTeam
      : finalSession.homeTeam;

    if (activeGame?.tournamentMatchupId && tournament) {
      const updatedBracket = advanceBracketRound(
        tournament,
        userTeam.id,
        teams,
        players,
        {
          matchupId: activeGame.tournamentMatchupId,
          scoreA: finalSession.homeScore,
          scoreB: finalSession.awayScore,
        },
      );
      setTournament(updatedBracket);

      setTeams((prev) =>
        prev.map((t) => {
          if (t.id === userTeam.id) {
            return {
              ...t,
              wins: t.wins + (userWon ? 1 : 0),
              losses: t.losses + (userWon ? 0 : 1),
              streak: userWon
                ? t.streak > 0
                  ? t.streak + 1
                  : 1
                : t.streak < 0
                  ? t.streak - 1
                  : -1,
            };
          }
          if (t.id === oppTeam.id) {
            return {
              ...t,
              wins: t.wins + (userWon ? 0 : 1),
              losses: t.losses + (userWon ? 1 : 0),
              streak: !userWon
                ? t.streak > 0
                  ? t.streak + 1
                  : 1
                : t.streak < 0
                  ? t.streak - 1
                  : -1,
            };
          }
          return t;
        }),
      );

      const userWonTitle = updatedBracket.championId === userTeam.id;
      const isConfTourney = tournament.stage === "CONFERENCE";
      const isNit = tournament.stage === "NIT";
      setCoach((prev) =>
        prev
          ? {
              ...prev,
              careerWins: prev.careerWins + (userWon ? 1 : 0),
              careerLosses: prev.careerLosses + (userWon ? 0 : 1),
              confTourneyWins:
                (prev.confTourneyWins || 0) +
                (isConfTourney && userWon ? 1 : 0),
              confTourneyLosses:
                (prev.confTourneyLosses || 0) +
                (isConfTourney && !userWon ? 1 : 0),
              ncaaTourneyWins:
                prev.ncaaTourneyWins + (!isConfTourney && userWon ? 1 : 0),
              ncaaTourneyLosses:
                prev.ncaaTourneyLosses + (!isConfTourney && !userWon ? 1 : 0),
              championships:
                prev.championships +
                (!isConfTourney && !isNit && userWonTitle ? 1 : 0),
              confTourneyTitles:
                (prev.confTourneyTitles || 0) +
                (isConfTourney && userWonTitle ? 1 : 0),
              nitTitles:
                (prev.nitTitles || 0) + (isNit && userWonTitle ? 1 : 0),
              xpPoints:
                prev.xpPoints + (userWonTitle ? 300 : userWon ? 60 : 15),
            }
          : prev,
      );
      const recap = generateGameRecapArticle({
        seasonYear,
        gameNumber: userTeam.wins + userTeam.losses + 1,
        userTeam,
        oppTeam,
        userScore,
        oppScore,
        boxScore: finalSession.boxScore,
        roster: players.filter((p) => p.teamId === userTeam.id),
        coach,
        isTournament: Boolean(activeGame?.tournamentMatchupId),
      });
      const gamesPlayedAfter = userTeam.wins + userTeam.losses + 1;
      const nextArticles = [recap];
      setArticles((prev) => [recap, ...prev.slice(0, 49)]);
      setActiveGame(null);
      return;
    }

    if (nextScheduledGame) {
      setSchedule((prev) =>
        prev.map((g) =>
          g.id === nextScheduledGame.id
            ? { ...g, played: true, userScore, oppScore }
            : g,
        ),
      );
    }

    const newWins = userTeam.wins + (userWon ? 1 : 0);
    const newConfWins =
      userTeam.confWins + (userWon && nextScheduledGame?.isConference ? 1 : 0);

    setAdGoals((prev) =>
      prev.map((goal) => {
        if (goal.completed) return goal;
        if (goal.type === "WINS" && newWins >= goal.targetValue)
          return { ...goal, completed: true };
        if (goal.type === "CONF_WINS" && newConfWins >= goal.targetValue)
          return { ...goal, completed: true };
        if (
          goal.type === "PRESTIGE_UPSET" &&
          userWon &&
          oppTeam.prestige > userTeam.prestige
        ) {
          return { ...goal, completed: true };
        }
        return goal;
      }),
    );

    const isConf = Boolean(nextScheduledGame?.isConference);

    const withUserGame = teams.map((t) => {
      if (t.id === userTeam.id) {
        return {
          ...t,
          wins: t.wins + (userWon ? 1 : 0),
          losses: t.losses + (userWon ? 0 : 1),
          confWins: t.confWins + (isConf && userWon ? 1 : 0),
          confLosses: t.confLosses + (isConf && !userWon ? 1 : 0),
          streak: userWon
            ? t.streak > 0
              ? t.streak + 1
              : 1
            : t.streak < 0
              ? t.streak - 1
              : -1,
        };
      }
      if (t.id === oppTeam.id) {
        return {
          ...t,
          wins: t.wins + (userWon ? 0 : 1),
          losses: t.losses + (userWon ? 1 : 0),
          confWins: t.confWins + (isConf && !userWon ? 1 : 0),
          confLosses: t.confLosses + (isConf && userWon ? 1 : 0),
          streak: !userWon
            ? t.streak > 0
              ? t.streak + 1
              : 1
            : t.streak < 0
              ? t.streak - 1
              : -1,
        };
      }
      return t;
    });

    const simmedDay = simulateLeagueGameDay(
      withUserGame,
      players,
      userTeam.id,
      oppTeam.id,
      isConf,
    );
    setTeams(simmedDay.teams);
    setPlayers(simmedDay.players);

    const prestigeGap = oppTeam.prestige - userTeam.prestige;
    const isBuyGame = prestigeGap >= 15 || oppTeam.tier !== userTeam.tier;
    const margin = Math.abs(userScore - oppScore);
    const diffXpMult =
      rules.difficulty === "Casual"
        ? 1.2
        : rules.difficulty === "Hardcore"
          ? 0.8
          : 1.0;

    let earnedXp = 8; // Base loss XP
    if (userWon) {
      // Base win XP (20) + prestige bonus (up to +30) + massive Buy Game upset bonus (+45)
      const prestigeBonus = Math.max(
        -5,
        Math.min(30, Math.round(prestigeGap * 1.2)),
      );
      earnedXp = 20 + prestigeBonus + (isBuyGame ? 45 : 0);
    } else if (isBuyGame && margin <= 9) {
      // Kept a Buy Game within single digits -> pays win-equivalent XP!
      earnedXp = 22;
    }

    if (userWon && coach.rivalTeamId === oppTeam.id) {
      earnedXp += 35;
    }

    if (userWon && prestigeGap >= 15) {
      const gkTier = getBadgeTier(coach, "Giant_Killer");
      earnedXp += gkTier === 3 ? 50 : gkTier === 2 ? 30 : gkTier === 1 ? 15 : 0;
    }

    const finalXp = Math.max(5, Math.round(earnedXp * diffXpMult));

    setCoach((prev) =>
      prev
        ? {
            ...prev,
            careerWins: prev.careerWins + (userWon ? 1 : 0),
            careerLosses: prev.careerLosses + (userWon ? 0 : 1),
            xpPoints: prev.xpPoints + finalXp,
          }
        : prev,
    );
    const recap = generateGameRecapArticle({
      seasonYear,
      gameNumber: userTeam.wins + userTeam.losses + 1,
      userTeam,
      oppTeam,
      userScore,
      oppScore,
      boxScore: finalSession.boxScore,
      roster: players.filter((p) => p.teamId === userTeam.id),
      coach,
      isTournament: Boolean(activeGame?.tournamentMatchupId),
    });
    const gamesPlayedAfter = userTeam.wins + userTeam.losses + 1;
    const nextArticles = [recap];
    if (gamesPlayedAfter === 16 && newWins / gamesPlayedAfter < 0.45) {
      nextArticles.unshift(
        generateNarrativeColumn({
          kind: "HOT_SEAT",
          seasonYear,
          userTeam: {
            ...userTeam,
            wins: newWins,
            losses: userTeam.losses + (userWon ? 0 : 1),
          },
          coach,
        }),
      );
    } else if (gamesPlayedAfter === 24) {
      nextArticles.unshift(
        generateNarrativeColumn({
          kind: "BUBBLE_WATCH",
          seasonYear,
          userTeam: {
            ...userTeam,
            wins: newWins,
            losses: userTeam.losses + (userWon ? 0 : 1),
          },
          coach,
        }),
      );
    }
    setArticles((prev) => [...nextArticles, ...prev].slice(0, 50));
    setActiveGame(null);
  };

  const handleSimMultipleGames = async (maxGames: number) => {
    if (simProgress) return;
    const unplayed = schedule.filter((g) => !g.played).slice(0, maxGames);
    if (unplayed.length === 0) return;

    setSimProgress({ current: 0, total: unplayed.length });

    let curTeams = teams;
    let curPlayers = players;
    let curSchedule = schedule;
    let curAdGoals = adGoals;
    let curCoach = coach;
    let curArticles = articles;

    for (let i = 0; i < unplayed.length; i++) {
      const game = unplayed[i];
      const curUserTeam =
        curTeams.find((t) => t.id === curCoach.currentTeamId) || curTeams[0];
      const oppTeam = curTeams.find((t) => t.id === game.opponentId);
      if (!oppTeam) continue;

      const userRoster = curPlayers.filter((p) => p.teamId === curUserTeam.id);
      const oppRoster = curPlayers.filter((p) => p.teamId === oppTeam.id);

      const session = game.isHome
        ? initGameSession(
            curUserTeam,
            oppTeam,
            userRoster,
            oppRoster,
            true,
            getEffectiveCoachRatings(curCoach),
          )
        : initGameSession(
            oppTeam,
            curUserTeam,
            oppRoster,
            userRoster,
            false,
            getEffectiveCoachRatings(curCoach),
          );

      const finalSession = simToEnd(session, {
        pace: "Normal",
        offensiveScheme: curUserTeam.offensiveScheme,
        defensiveScheme: curUserTeam.defensiveScheme,
        activePreset: "Standard Rotation",
        pressActive: false,
        intentionalFoul: false,
      });

      const userScore = finalSession.userIsHome
        ? finalSession.homeScore
        : finalSession.awayScore;
      const oppScore = finalSession.userIsHome
        ? finalSession.awayScore
        : finalSession.homeScore;
      const userWon = userScore > oppScore;

      curSchedule = curSchedule.map((g) =>
        g.id === game.id ? { ...g, played: true, userScore, oppScore } : g,
      );

      const newWins = curUserTeam.wins + (userWon ? 1 : 0);
      const newConfWins =
        curUserTeam.confWins + (userWon && game.isConference ? 1 : 0);

      curAdGoals = curAdGoals.map((goal) => {
        if (goal.completed) return goal;
        if (goal.type === "WINS" && newWins >= goal.targetValue)
          return { ...goal, completed: true };
        if (goal.type === "CONF_WINS" && newConfWins >= goal.targetValue)
          return { ...goal, completed: true };
        if (
          goal.type === "PRESTIGE_UPSET" &&
          userWon &&
          oppTeam.prestige > curUserTeam.prestige
        ) {
          return { ...goal, completed: true };
        }
        return goal;
      });

      const isConf = Boolean(game.isConference);
      const withUserGame = curTeams.map((t) => {
        if (t.id === curUserTeam.id) {
          return {
            ...t,
            wins: t.wins + (userWon ? 1 : 0),
            losses: t.losses + (userWon ? 0 : 1),
            confWins: t.confWins + (isConf && userWon ? 1 : 0),
            confLosses: t.confLosses + (isConf && !userWon ? 1 : 0),
            streak: userWon
              ? t.streak > 0
                ? t.streak + 1
                : 1
              : t.streak < 0
                ? t.streak - 1
                : -1,
          };
        }
        if (t.id === oppTeam.id) {
          return {
            ...t,
            wins: t.wins + (userWon ? 0 : 1),
            losses: t.losses + (userWon ? 1 : 0),
            confWins: t.confWins + (isConf && !userWon ? 1 : 0),
            confLosses: t.confLosses + (isConf && userWon ? 1 : 0),
            streak: !userWon
              ? t.streak > 0
                ? t.streak + 1
                : 1
              : t.streak < 0
                ? t.streak - 1
                : -1,
          };
        }
        return t;
      });

      const simmedDay = simulateLeagueGameDay(
        withUserGame,
        curPlayers,
        curUserTeam.id,
        oppTeam.id,
        isConf,
      );
      curTeams = simmedDay.teams;
      curPlayers = simmedDay.players;

      const prestigeGap = oppTeam.prestige - curUserTeam.prestige;
      const isBuyGame = prestigeGap >= 15 || oppTeam.tier !== curUserTeam.tier;
      const margin = Math.abs(userScore - oppScore);
      const diffXpMult =
        rules.difficulty === "Casual"
          ? 1.2
          : rules.difficulty === "Hardcore"
            ? 0.8
            : 1.0;

      let earnedXp = 8;
      if (userWon) {
        const prestigeBonus = Math.max(
          -5,
          Math.min(30, Math.round(prestigeGap * 1.2)),
        );
        earnedXp = 20 + prestigeBonus + (isBuyGame ? 45 : 0);
      } else if (isBuyGame && margin <= 9) {
        earnedXp = 22;
      }

      curCoach = {
        ...curCoach,
        careerWins: curCoach.careerWins + (userWon ? 1 : 0),
        careerLosses: curCoach.careerLosses + (userWon ? 0 : 1),
        xpPoints:
          curCoach.xpPoints + Math.max(5, Math.round(earnedXp * diffXpMult)),
      };

      const recap = generateGameRecapArticle({
        seasonYear,
        gameNumber: curUserTeam.wins + curUserTeam.losses + 1,
        userTeam: curUserTeam,
        oppTeam,
        userScore,
        oppScore,
        boxScore: finalSession.boxScore,
        roster: userRoster,
        coach: curCoach,
        isTournament: false,
      });
      curArticles = [recap, ...curArticles.slice(0, 49)];

      setSimProgress({ current: i + 1, total: unplayed.length });
      await new Promise((r) => setTimeout(r, 0));
    }

    setTeams(curTeams);
    setPlayers(curPlayers);
    setSchedule(curSchedule);
    setAdGoals(curAdGoals);
    setCoach(curCoach);
    setArticles(curArticles);
    setSimProgress(null);
  };

  const handleEnterPostseason = () => {
    setTournament(createConferenceTournament(userTeam, teams));
  };

  const handlePlayTournamentGame = (
    matchup: BracketMatchup,
    mode: "coach" | "instant",
  ) => {
    const teamA = teams.find((t) => t.id === matchup.teamAId)!;
    const teamB = teams.find((t) => t.id === matchup.teamBId)!;
    const rosterA = players.filter((p) => p.teamId === teamA.id);
    const rosterB = players.filter((p) => p.teamId === teamB.id);
    const userIsHome = teamA.id === userTeam.id;

    const session = initGameSession(
      teamA,
      teamB,
      rosterA,
      rosterB,
      userIsHome,
      getEffectiveCoachRatings(coach),
    );
    setActiveGame({ session, mode, tournamentMatchupId: matchup.id });
  };

  const handleStartOffseason = (summary?: typeof postseasonRecap) => {
    if (!rules || !coach) return;
    const report = runOffseason(
      seasonYear,
      userTeam,
      teams,
      players,
      coach,
      rules,
      adGoals,
      summary ?? postseasonRecap,
    );
    setOffseasonReport(report);
  };

  const handleAcceptDivisionJump = (invite: DivisionJumpInvite) => {
    setOffseasonReport((prev) =>
      prev
        ? {
            ...prev,
            updatedTeams: applyDivisionJump(
              prev.updatedTeams,
              invite,
              seasonYear,
            ),
          }
        : prev,
    );
  };

  const handleAcceptConferenceUpgrade = (invite: ConferenceUpgradeInvite) => {
    setOffseasonReport((prev) =>
      prev
        ? {
            ...prev,
            updatedTeams: applyConferenceUpgrade(
              prev.updatedTeams,
              invite,
              seasonYear,
            ),
          }
        : prev,
    );
  };

  const handleBeginNextSeason = (finalCoach: Coach, selectedTeamId: string) => {
    if (!offseasonReport) return;
    const nextYear = seasonYear + 1;
    const updatedTeams = offseasonReport.updatedTeams.map((t) =>
      t.id === selectedTeamId
        ? {
            ...t,
            offensiveScheme: finalCoach.preferredOffense,
            defensiveScheme: finalCoach.preferredDefense,
          }
        : t,
    );
    const nextUserTeam =
      updatedTeams.find((t) => t.id === selectedTeamId) || updatedTeams[0];

    setTeams(updatedTeams);
    setPlayers(offseasonReport.updatedPlayers);
    setCoach({
      ...finalCoach,
      currentTeamId: selectedTeamId,
      pendingBuyGameId: undefined,
    });
    setSeasonYear(nextYear);
    setSchedule(
      generateSeasonSchedule(nextUserTeam, updatedTeams, {
        forcedBuyGameId: finalCoach.pendingBuyGameId,
        rivalTeamId: finalCoach.rivalTeamId,
      }),
    );
    setAdGoals(generateAdGoals(nextUserTeam));
    const nextRoster = offseasonReport.updatedPlayers.filter(
      (p) => p.teamId === selectedTeamId,
    );
    const newSeasonArticles: NewsArticle[] = [
      generatePreseasonArticle(nextYear, nextUserTeam, nextRoster, {
        ...finalCoach,
        currentTeamId: selectedTeamId,
      }),
    ];
    const proSum = offseasonReport.seasonRecap?.proAlumniSummary;
    if (proSum && proSum.total > 0) {
      newSeasonArticles.push(
        generateNarrativeColumn({
          kind: "DRAFT_GRADES",
          seasonYear,
          userTeam,
          coach: finalCoach,
          extraDetail: `${userTeam.name} placed ${proSum.nba} player${proSum.nba === 1 ? "" : "s"} in the NBA Draft (${proSum.nbaLottery} lottery) and ${proSum.pro} more into the G-League & overseas pro ranks.`,
        }),
      );
    }
    setArticles((prev) => [...newSeasonArticles, ...prev].slice(0, 50));
    setOffseasonReport(null);
    setShowRecruiting(true);
  };

  const handleCompleteRecruiting = (signedPlayers: Player[]) => {
    const mergedPlayers = [...players, ...signedPlayers];
    const newUserRoster = mergedPlayers.filter((p) => p.teamId === userTeam.id);
    const top8 = [...newUserRoster]
      .sort((a, b) => b.ratings.ovr - a.ratings.ovr)
      .slice(0, 8);
    const newOff = Math.round(
      top8.reduce((s, p) => s + p.ratings.off, 0) / Math.max(1, top8.length),
    );
    const newDef = Math.round(
      top8.reduce((s, p) => s + p.ratings.def, 0) / Math.max(1, top8.length),
    );
    const newPower = Math.round((newOff + newDef) / 2);

    setPlayers(mergedPlayers);
    setTeams((prev) =>
      prev.map((t) =>
        t.id === userTeam.id
          ? { ...t, power: newPower, offRating: newOff, defRating: newDef }
          : t,
      ),
    );
    setCoach((prev) => (prev ? { ...prev, nilWarChestPts: 0 } : prev));
    setShowRecruiting(false);
  };

  return (
    <div className="min-h-screen bg-bg-main text-zinc-100 max-w-2xl mx-auto pb-24">
      {/* Top School Header */}
      <div className="bg-bg-card border-b border-zinc-800 px-4 pt-4 pb-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center font-black text-xs text-white shadow"
            style={{ backgroundColor: userTeam.primaryColor }}
          >
            {userTeam.abbreviation}
          </div>
          <div>
            <div className="font-bold text-lg text-white leading-tight flex items-center gap-1.5">
              {userRank && (
                <span className="text-xs font-black px-1.5 py-0.5 rounded bg-accent-orange/20 text-accent-orange">
                  #{userRank}
                </span>
              )}
              <span>
                {userTeam.name} ({userTeam.abbreviation})
              </span>
            </div>
            <div className="text-xs text-zinc-400">
              {userTeam.mascot} · {userTeam.tier} ·{" "}
              {userTeam.culture.replace("_", " ")}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-bold text-accent-purpleLight">
            {coach.firstName} {coach.lastName}
          </div>
          <div className="text-[11px] text-zinc-400">Season {seasonYear}</div>
        </div>
      </div>

      {/* Conference / Next Game Banner */}
      <div
        className="grid grid-cols-3 text-center py-2.5 px-2 text-white shadow-inner"
        style={{ backgroundColor: userTeam.primaryColor }}
      >
        <div>
          <div className="text-[10px] uppercase tracking-wider opacity-80">
            Conference
          </div>
          <div className="font-bold text-sm">{userTeam.conferenceId}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider opacity-80">
            Tier
          </div>
          <div className="font-bold text-sm">{userTeam.tier}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider opacity-80">
            Next Game
          </div>
          <div className="font-bold text-sm">
            {nextScheduledGame && nextOpponent
              ? `${nextScheduledGame.isHome ? "vs" : "@"} ${
                  userTierTop25.has(nextOpponent.id)
                    ? `#${userTierTop25.get(nextOpponent.id)} `
                    : ""
                }${nextOpponent.abbreviation}`
              : "SEASON DONE"}
          </div>
        </div>
      </div>

      {/* TAB 1: HOME OVERVIEW */}
      {activeTab === "Home" && (
        <div className="p-4 space-y-5">
          {/* Age-75 Retirement Milestone Prompt */}
          {coach.age >= 75 && (
            <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div className="text-xs">
                <div className="font-black text-amber-300">
                  Age {coach.age} Legacy Milestone
                </div>
                <div className="text-zinc-300">
                  Ready to enter the Hall of Fame &amp; pass the torch to Gen{" "}
                  {(coach.generation || 1) + 1}?
                </div>
              </div>
              <button
                onClick={() => setShowRetirement(true)}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-xs shrink-0 transition"
              >
                Retire
              </button>
            </div>
          )}

          {/* Play Next Game or Advance to Offseason */}
          {nextScheduledGame ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-3">
                <button
                  disabled={Boolean(simProgress)}
                  onClick={() => startNextGame("coach")}
                  className="py-3.5 px-4 rounded-2xl bg-accent-purple hover:bg-accent-purpleLight disabled:opacity-40 text-white font-bold text-sm shadow-lg shadow-accent-purple/25 transition"
                >
                  Coach Game (Critical Moments)
                </button>
                <button
                  disabled={Boolean(simProgress)}
                  onClick={() => startNextGame("instant")}
                  className="py-3.5 px-4 rounded-2xl bg-bg-card border border-zinc-700 hover:bg-zinc-800 disabled:opacity-40 text-white font-bold text-sm transition"
                >
                  Instant Sim
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={Boolean(simProgress)}
                  onClick={() => handleSimMultipleGames(5)}
                  className="py-2 px-3 rounded-xl bg-bg-card border border-zinc-800 hover:border-accent-purple/50 disabled:opacity-40 text-zinc-300 font-bold text-xs transition"
                >
                  {simProgress
                    ? `Simming ${simProgress.current}/${simProgress.total}...`
                    : "Sim 5 Games"}
                </button>
                <button
                  disabled={Boolean(simProgress)}
                  onClick={() => handleSimMultipleGames(schedule.length)}
                  className="py-2 px-3 rounded-xl bg-bg-card border border-zinc-800 hover:border-accent-purple/50 disabled:opacity-40 text-zinc-300 font-bold text-xs transition"
                >
                  {simProgress
                    ? `Simming ${simProgress.current}/${simProgress.total}...`
                    : "Sim Regular Season"}
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={handleEnterPostseason}
              className="w-full py-4 px-4 rounded-2xl bg-accent-green hover:bg-green-400 text-zinc-950 font-black text-sm shadow-lg transition"
            >
              Season Complete — Enter {seasonYear} Postseason
            </button>
          )}

          {/* View Schedule Button */}
          <button
            onClick={() => setShowSchedule(true)}
            className="w-full py-2.5 px-4 rounded-xl bg-bg-card border border-zinc-800 hover:border-accent-purple/50 text-zinc-200 font-bold text-xs flex items-center justify-center gap-2 transition"
          >
            <Calendar className="w-4 h-4 text-accent-purpleLight" />
            View Schedule & Non-Conference Market (
            {schedule.filter((g) => g.played).length}/{schedule.length} Played)
          </button>

          {/* AD Season Expectations */}
          {rules.enableAdFiring && adGoals.length > 0 && (
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                AD Season Expectations
              </div>
              {adGoals.map((goal) => (
                <div
                  key={goal.id}
                  className="flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    {goal.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-accent-green shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-zinc-600 shrink-0" />
                    )}
                    <span
                      className={
                        goal.completed
                          ? "line-through text-zinc-500"
                          : "text-zinc-200"
                      }
                    >
                      {goal.description}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-accent-purpleLight">
                    +{goal.rewardXp} XP
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* 4x5 Matrix Grid */}
          <div className="grid grid-cols-5 gap-y-4 text-center bg-bg-card border border-zinc-800/80 rounded-2xl p-4">
            <div>
              <div className="text-[10px] text-zinc-500">WINS</div>
              <div className="text-lg font-bold">{userTeam.wins}</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">LOSSES</div>
              <div className="text-lg font-bold">{userTeam.losses}</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">WIN %</div>
              <div className="text-lg font-bold">
                {userTeam.wins + userTeam.losses > 0
                  ? (userTeam.wins / (userTeam.wins + userTeam.losses))
                      .toFixed(3)
                      .replace(/^0/, "")
                  : ".000"}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">STRK</div>
              <div
                className={`text-lg font-bold ${
                  userTeam.streak > 0
                    ? "text-accent-green"
                    : userTeam.streak < 0
                      ? "text-accent-red"
                      : ""
                }`}
              >
                {userTeam.streak > 0
                  ? `W${userTeam.streak}`
                  : userTeam.streak < 0
                    ? `L${Math.abs(userTeam.streak)}`
                    : "--"}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">PROJ SEED</div>
              <div className="text-lg font-bold">--</div>
            </div>

            <div>
              <div className="text-[10px] text-zinc-500">POWER</div>
              <div className={`text-lg ${getRatingColor(userTeam.power)}`}>
                {userTeam.power}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">OVERALL</div>
              <div className={`text-lg ${getRatingColor(userTeam.power)}`}>
                {userTeam.power}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">OFFENSE</div>
              <div className={`text-lg ${getRatingColor(userTeam.offRating)}`}>
                {userTeam.offRating}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">DEFENSE</div>
              <div className={`text-lg ${getRatingColor(userTeam.defRating)}`}>
                {userTeam.defRating}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">PRESTIGE</div>
              <div className={`text-lg ${getRatingColor(userTeam.prestige)}`}>
                {userTeam.prestige}
              </div>
            </div>

            <div>
              <div className="text-[10px] text-zinc-500">Q1</div>
              <div className="text-base font-bold">0-0</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">Q2</div>
              <div className="text-base font-bold">0-0</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">Q3</div>
              <div className="text-base font-bold">0-0</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">Q4</div>
              <div className="text-base font-bold">0-0</div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">WAB</div>
              <div className="text-base font-bold">
                {userTeam.wab.toFixed(1)}
              </div>
            </div>
          </div>

          {/* Information List */}
          <div className="bg-bg-card border border-zinc-800/80 rounded-2xl divide-y divide-zinc-800/70 text-sm">
            <div className="px-4 py-2.5 flex items-center justify-between">
              <span className="text-zinc-400">Offense Scheme</span>
              <select
                value={userTeam.offensiveScheme}
                onChange={(e) => {
                  const val = e.target.value as OffensiveScheme;
                  setTeams((prev) =>
                    prev.map((t) =>
                      t.id === userTeam.id ? { ...t, offensiveScheme: val } : t,
                    ),
                  );
                }}
                className="bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 text-xs font-semibold text-white"
              >
                <option value="Balanced">Balanced</option>
                <option value="Slow Motion / Princeton">Princeton</option>
                <option value="Pace & Space">Pace &amp; Space</option>
                <option value="Inside-Out">Inside-Out</option>
                <option value="Drive & Kick">Drive &amp; Kick</option>
                <option value="Five-Out Motion">Five-Out Motion</option>
                <option value="Dribble Drive">Dribble Drive</option>
                <option value="Twin Towers Post">Twin Towers Post</option>
              </select>
            </div>
            <div className="px-4 py-2.5 flex items-center justify-between">
              <span className="text-zinc-400">Defense Scheme</span>
              <select
                value={userTeam.defensiveScheme}
                onChange={(e) => {
                  const val = e.target.value as DefensiveScheme;
                  setTeams((prev) =>
                    prev.map((t) =>
                      t.id === userTeam.id ? { ...t, defensiveScheme: val } : t,
                    ),
                  );
                }}
                className="bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1 text-xs font-semibold text-white"
              >
                <option value="Man-to-Man">Man-to-Man</option>
                <option value="Pack Line">Pack Line</option>
                <option value="2-3 Zone">2-3 Zone</option>
                <option value="Box-and-One">Box-and-One</option>
                <option value="Full-Court Press">Full-Court Press</option>
                <option value="1-3-1 Trap">1-3-1 Trap</option>
                <option value="Switch Everything">Switch Everything</option>
                <option value="Havoc Press">Havoc Press</option>
              </select>
            </div>
            <div className="px-4 py-3 flex justify-between">
              <span className="text-zinc-400">Institutional Culture</span>
              <span className="font-semibold text-accent-purpleLight">
                {userTeam.culture.replace("_", " ")}
              </span>
            </div>
            <div className="px-4 py-3 flex justify-between">
              <span className="text-zinc-400">Transfer Portal Rule</span>
              <span className="font-semibold">{rules.portalMode}</span>
            </div>
            <div className="px-4 py-3 flex justify-between">
              <span className="text-zinc-400">SOS</span>
              <span className="font-semibold">{userTeam.sos.toFixed(3)}</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PROGRAM & ROSTER DETAILS TABLE */}
      {activeTab === "Program" && (
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">Roster Details</h2>
              <p className="text-xs text-zinc-400">
                Tap any player's POS badge to test Positional Fluidity
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => setRosterSubTab("Ratings")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  rosterSubTab === "Ratings"
                    ? "bg-accent-purple text-white"
                    : "bg-bg-card text-zinc-400"
                }`}
              >
                Ratings
              </button>
              <button
                onClick={() => setRosterSubTab("Rotation")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  rosterSubTab === "Rotation"
                    ? "bg-accent-purple text-white"
                    : "bg-bg-card text-zinc-400"
                }`}
              >
                Rotation
              </button>
              <button
                onClick={() => setRosterSubTab("Positional_Fluidity")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  rosterSubTab === "Positional_Fluidity"
                    ? "bg-accent-purple text-white"
                    : "bg-bg-card text-zinc-400"
                }`}
              >
                Archetypes
              </button>
              <button
                onClick={() => setRosterSubTab("Campus")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                  rosterSubTab === "Campus"
                    ? "bg-accent-purple text-white"
                    : "bg-bg-card text-zinc-400"
                }`}
              >
                Campus
              </button>
            </div>
          </div>

          {/* Custom Team Color Picker */}
          <div className="bg-bg-card border border-zinc-800/80 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="text-xs font-bold text-zinc-300">
              Team Primary Color
            </div>
            <div className="flex items-center gap-1.5">
              {[
                "#b91c1c",
                "#1d4ed8",
                "#047857",
                "#6d28d9",
                "#c2410c",
                "#a16207",
                "#0f766e",
                "#18181b",
              ].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() =>
                    setTeams((prev) =>
                      prev.map((t) =>
                        t.id === userTeam.id ? { ...t, primaryColor: hex } : t,
                      ),
                    )
                  }
                  className={`w-5 h-5 rounded-full border-2 transition ${
                    userTeam.primaryColor.toLowerCase() === hex
                      ? "border-white scale-110"
                      : "border-zinc-700"
                  }`}
                  style={{ backgroundColor: hex }}
                  title={`Set color ${hex}`}
                />
              ))}
              <input
                type="color"
                value={userTeam.primaryColor}
                onChange={(e) => {
                  const hex = e.target.value;
                  setTeams((prev) =>
                    prev.map((t) =>
                      t.id === userTeam.id ? { ...t, primaryColor: hex } : t,
                    ),
                  );
                }}
                className="w-6 h-6 rounded cursor-pointer bg-transparent border-0"
                title="Pick custom color"
              />
            </div>
          </div>

          {rosterSubTab === "Campus" ? (
            (() => {
              const fac = getTeamFacilities(userTeam);
              const maxStars = getMaxFacilityStars(userTeam.tier);
              const compoundActive = hasDynastyCompound(userTeam);
              const funds = coach.programFunds || 0;
              const naming = getNamingRightsStatus(coach, userTeam);
              const items = [
                {
                  key: "arena" as const,
                  label: "Arena & Student Section",
                  stars: fac.arena,
                  effect: `+$${fac.arena * 18}K base booster pull & home court edge`,
                },
                {
                  key: "practice" as const,
                  label: "Practice Facility",
                  stars: fac.practice,
                  effect: `${(fac.practice - 2) * 2 >= 0 ? "+" : ""}${(fac.practice - 2) * 2} offseason dev rating`,
                },
                {
                  key: "campusNil" as const,
                  label: "Campus & NIL Collective",
                  stars: fac.campusNil,
                  effect: `+${(fac.campusNil - 1) * 10} offseason recruiting pts`,
                },
              ];

              return (
                <div className="space-y-4">
                  <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold text-white">
                        Booster &amp; Program Treasury
                      </div>
                      <div className="text-xs text-zinc-400">
                        Earned from wins, Buy Games, and pro alumni
                      </div>
                    </div>
                    <div className="text-2xl font-black text-accent-green">
                      ${funds}K
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {items.map((item) => {
                      const cost = getFacilityUpgradeCost(item.stars);
                      const maxed = item.stars >= maxStars;
                      return (
                        <div
                          key={item.key}
                          className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="font-bold text-white text-sm">
                              {item.label}
                            </div>
                            <div className="text-xs text-amber-400 font-bold mt-0.5">
                              {"★".repeat(item.stars)}
                              {"☆".repeat(maxStars - item.stars)} ({item.stars}/
                              {maxStars} · {userTeam.tier} Cap)
                            </div>
                            <div className="text-[11px] text-zinc-400 mt-0.5">
                              {item.effect}
                            </div>
                          </div>
                          <button
                            disabled={maxed || funds < cost}
                            onClick={() => handleUpgradeFacility(item.key)}
                            className="px-3 py-2 rounded-xl bg-accent-purple hover:bg-accent-purpleLight disabled:opacity-35 text-white text-xs font-bold shrink-0 transition"
                          >
                            {maxed ? "Maxed" : `Upgrade ($${cost}K)`}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {compoundActive && (
                    <div className="bg-amber-500/15 border border-amber-400/50 rounded-2xl p-3.5 text-xs">
                      <div className="font-black text-amber-300 uppercase tracking-wider">
                        ★ 10/10/10 Dynasty Compound Active
                      </div>
                      <div className="text-zinc-200 mt-0.5">
                        +25 bonus Recruiting Points every offseason &amp; +3
                        global Player Development rating.
                      </div>
                    </div>
                  )}

                  {/* Court & Arena Naming Rights */}
                  <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-3">
                    <div className="text-sm font-bold text-white">
                      Court &amp; Arena Naming Rights
                    </div>
                    <div className="space-y-2 text-xs">
                      <div>
                        <div className="text-zinc-400 mb-1">
                          Court Name{" "}
                          {naming.canNameCourt
                            ? "(Unlocked)"
                            : `(Unlock: ${naming.courtRequirementText})`}
                        </div>
                        <input
                          type="text"
                          disabled={!naming.canNameCourt}
                          placeholder={`${coach.lastName} Court`}
                          value={userTeam.courtName || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTeams((prev) =>
                              prev.map((t) =>
                                t.id === userTeam.id
                                  ? { ...t, courtName: val }
                                  : t,
                              ),
                            );
                          }}
                          className="w-full bg-zinc-900 border border-zinc-800 disabled:opacity-40 rounded-xl px-3 py-2 text-white text-xs"
                        />
                      </div>
                      <div>
                        <div className="text-zinc-400 mb-1">
                          Arena Name{" "}
                          {naming.canNameArena
                            ? "(Unlocked)"
                            : `(Unlock: ${naming.arenaRequirementText})`}
                        </div>
                        <input
                          type="text"
                          disabled={!naming.canNameArena}
                          placeholder={`${userTeam.name} Pavilion`}
                          value={userTeam.arenaName || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTeams((prev) =>
                              prev.map((t) =>
                                t.id === userTeam.id
                                  ? { ...t, arenaName: val }
                                  : t,
                              ),
                            );
                          }}
                          className="w-full bg-zinc-900 border border-zinc-800 disabled:opacity-40 rounded-xl px-3 py-2 text-white text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : rosterSubTab === "Rotation" ? (
            <RotationManager
              roster={teamRoster}
              scheme={userTeam.offensiveScheme}
              enableRedshirting={rules.enableRedshirting}
              seasonStarted={schedule.some((g) => g.played)}
              onUpdatePlayer={handleUpdatePlayer}
              onSetStarter={handleSetStarter}
              onAutoBalance={handleAutoBalanceMinutes}
            />
          ) : rosterSubTab === "Ratings" ? (
            <div className="overflow-x-auto bg-bg-card border border-zinc-800/80 rounded-2xl">
              <table className="w-full text-xs text-center">
                <thead>
                  <tr className="border-b border-zinc-800 text-[10px] text-zinc-400 uppercase select-none">
                    {(
                      [
                        ["name", "Player", "text-left px-2"],
                        ["slot", "Slot", "px-1.5"],
                        ["ovr", "OVR", "px-1.5"],
                        ["pot", "POT", "px-1.5"],
                        ["off", "OFF", "px-1.5"],
                        ["def", "DEF", "px-1.5"],
                        ["sht", "SHT", "px-1.5"],
                        ["hdl", "HDL", "px-1.5"],
                        ["pass", "PASS", "px-1.5"],
                        ["reb", "REB", "px-1.5"],
                        ["perD", "PER D", "px-1.5"],
                        ["intD", "INT D", "px-1.5"],
                        ["stl", "STL", "px-1.5"],
                        ["blk", "BLK", "px-1.5"],
                      ] as const
                    ).map(([key, label, cls]) => {
                      const active = rosterSortKey === key;
                      return (
                        <th
                          key={key}
                          onClick={() => handleRosterSort(key)}
                          className={`py-3 ${cls} cursor-pointer hover:text-white transition ${
                            active ? "text-accent-purpleLight" : ""
                          }`}
                        >
                          {label}
                          {active
                            ? rosterSortDir === "desc"
                              ? " ↓"
                              : " ↑"
                            : ""}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {sortedTeamRoster.map((p) => {
                    const fluid = calculateEffectiveRating(
                      p,
                      p.assignedSlot,
                      userTeam.offensiveScheme,
                    );
                    return (
                      <tr key={p.id} className="hover:bg-bg-hover">
                        <td className="py-2.5 px-2 text-left whitespace-nowrap">
                          <div className="font-bold text-white">
                            {p.firstName[0]}. {p.lastName}
                          </div>
                          <div className="text-[10px] text-zinc-500">
                            {p.classYear} · {Math.floor(p.heightInches / 12)}'
                            {p.heightInches % 12}" · Nat {p.naturalPos}
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5">
                          <button
                            onClick={() =>
                              cycleAssignedPosition(p.id, p.assignedSlot)
                            }
                            className="px-2 py-1 rounded bg-zinc-800 hover:bg-accent-purple/30 text-white font-bold flex items-center gap-1 mx-auto"
                            title="Click to cycle position slot"
                          >
                            <span>{p.assignedSlot}</span>
                            <RefreshCw className="w-2.5 h-2.5 text-zinc-400" />
                          </button>
                        </td>
                        <td
                          className={`py-2.5 px-1.5 ${getRatingColor(fluid.effectiveOvr)}`}
                        >
                          {fluid.effectiveOvr}
                          {fluid.delta !== 0 && (
                            <span
                              className={`block text-[9px] ${fluid.delta > 0 ? "text-accent-green" : "text-accent-red"}`}
                            >
                              (
                              {fluid.delta > 0
                                ? `+${fluid.delta}`
                                : fluid.delta}
                              )
                            </span>
                          )}
                        </td>
                        <td
                          className={`py-2.5 px-1.5 ${getRatingColor(p.ratings.pot)}`}
                        >
                          {p.ratings.pot}
                        </td>
                        <td
                          className={`py-2.5 px-1.5 ${getRatingColor(p.ratings.off)}`}
                        >
                          {p.ratings.off}
                        </td>
                        <td
                          className={`py-2.5 px-1.5 ${getRatingColor(p.ratings.def)}`}
                        >
                          {p.ratings.def}
                        </td>
                        <td
                          className={`py-2.5 px-1.5 ${getRatingColor(p.ratings.sht)}`}
                        >
                          {p.ratings.sht}
                        </td>
                        <td className="py-2.5 px-1.5 text-zinc-300">
                          {p.ratings.hdl}
                        </td>
                        <td className="py-2.5 px-1.5 text-zinc-300">
                          {p.ratings.pass}
                        </td>
                        <td className="py-2.5 px-1.5 text-zinc-300">
                          {p.ratings.reb}
                        </td>
                        <td className="py-2.5 px-1.5 text-zinc-300">
                          {p.ratings.perD}
                        </td>
                        <td className="py-2.5 px-1.5 text-zinc-300">
                          {p.ratings.intD}
                        </td>
                        <td className="py-2.5 px-1.5 text-zinc-300">
                          {p.ratings.stl}
                        </td>
                        <td className="py-2.5 px-1.5 text-zinc-300">
                          {p.ratings.blk}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="space-y-2.5">
              {teamRoster.map((p) => {
                const fluid = calculateEffectiveRating(
                  p,
                  p.assignedSlot,
                  userTeam.offensiveScheme,
                );
                return (
                  <div
                    key={p.id}
                    className="bg-bg-card border border-zinc-800 rounded-2xl p-3.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-white text-sm">
                        {p.firstName} {p.lastName}{" "}
                        <span className="text-xs text-zinc-400">
                          ({p.classYear} · {p.naturalPos})
                        </span>
                      </div>
                      <div className="text-xs text-accent-purpleLight font-semibold mt-0.5">
                        Archetype: {p.archetype}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-1">
                        3PT: {p.ratings.threePt} · MID: {p.ratings.mid} · INS:{" "}
                        {p.ratings.ins} · IQ: {p.ratings.iq} · CON:{" "}
                        {p.ratings.con}
                      </div>
                    </div>
                    <div className="text-right">
                      <button
                        onClick={() =>
                          cycleAssignedPosition(p.id, p.assignedSlot)
                        }
                        className="px-3 py-1.5 rounded-xl bg-zinc-800 text-xs font-bold text-white"
                      >
                        Slot: {p.assignedSlot} ({fluid.effectiveOvr} OVR)
                      </button>
                      <div className="text-[10px] text-zinc-400 mt-1">
                        Fit: {fluid.fitLabel}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: MY DYNASTY SCREEN */}
      {activeTab === "Dynasty" && (
        <div className="p-4 space-y-5">
          <h1 className="text-2xl font-bold text-white">My Dynasty</h1>
          <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="font-bold text-lg text-white">
                {coach.firstName} {coach.lastName}
              </div>
              <div className="text-xs text-zinc-400">
                Age {coach.age} · {userTeam.name} · Alma Mater:{" "}
                {coach.almaMater}
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-black text-white">
                {coach.prestige}
              </div>
              <div className="text-[10px] text-zinc-400 uppercase">
                Prestige
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-y-4 text-center bg-bg-card border border-zinc-800 rounded-2xl p-4">
            <div>
              <div className="text-[10px] text-zinc-500">OFFENSE</div>
              <div className={`text-lg ${getRatingColor(coach.offense)}`}>
                {coach.offense}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">DEFENSE</div>
              <div className={`text-lg ${getRatingColor(coach.defense)}`}>
                {coach.defense}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">RECRUIT</div>
              <div className={`text-lg ${getRatingColor(coach.recruit)}`}>
                {coach.recruit}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">DEVELOP</div>
              <div className={`text-lg ${getRatingColor(coach.develop)}`}>
                {coach.develop}
              </div>
            </div>
          </div>

          {/* Coach Rating Live Effects */}
          <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-3.5 space-y-1.5 text-[11px] text-zinc-400">
            <div className="text-xs font-bold text-white mb-1">
              Active Coaching Bonuses
            </div>
            <div className="flex justify-between">
              <span>Offense ({coach.offense})</span>
              <span className="text-zinc-200 font-semibold">
                Up to ±2.2% FG% edge vs. opposing coach
              </span>
            </div>
            <div className="flex justify-between">
              <span>Defense ({coach.defense})</span>
              <span className="text-zinc-200 font-semibold">
                Up to ±2.2% Opp FG% &amp; ±1.2% TOV edge
              </span>
            </div>
            <div className="flex justify-between">
              <span>Recruiting ({coach.recruit})</span>
              <span className="text-zinc-200 font-semibold">
                Boosts offseason Recruiting Points &amp; pitch pull
              </span>
            </div>
            <div className="flex justify-between">
              <span>Development ({coach.develop})</span>
              <span className="text-zinc-200 font-semibold">
                {Math.round((coach.develop / 100) * 45)}% offseason potential
                growth rate
              </span>
            </div>
          </div>

          {/* Secret Awards & Career Milestones */}
          <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-white uppercase tracking-wider">
                Secret Awards &amp; Milestones
              </div>
              <span className="text-[11px] font-bold text-accent-purpleLight">
                {(coach.secretAwards || []).length} / {SECRET_AWARDS.length}{" "}
                Unlocked
              </span>
            </div>
            {(coach.secretAwards || []).length === 0 ? (
              <div className="text-xs text-zinc-500">
                Hidden career milestones unlock automatically as you climb
                tiers, send players pro, or build a 5★ campus.
              </div>
            ) : (
              <div className="space-y-1.5">
                {SECRET_AWARDS.filter((a) =>
                  (coach.secretAwards || []).includes(a.id),
                ).map((award) => (
                  <div
                    key={award.id}
                    className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30"
                  >
                    <div className="text-xs font-bold text-amber-300">
                      ★ {award.title}
                    </div>
                    <div className="text-[11px] text-zinc-300">
                      {award.description}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Advanced Career Stats & Hall of Fame Index */}
          {(() => {
            const hof = calculateHofIndex(coach);
            const totalG = coach.careerWins + coach.careerLosses;
            const winPct =
              totalG > 0
                ? ((coach.careerWins / totalG) * 100).toFixed(1)
                : "0.0";
            return (
              <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      Hall of Fame Index
                    </div>
                    <div className="text-sm font-black text-white">
                      {hof.tier} · {hof.score} / 65 pts
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-black px-2.5 py-1 rounded-lg ${
                      hof.inducted
                        ? "bg-amber-400 text-zinc-950"
                        : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {hof.inducted ? "HOF LOCK" : "BUILDING CASE"}
                  </span>
                </div>

                {coach.lineageNote && (
                  <div className="text-[11px] text-accent-purpleLight font-semibold">
                    {coach.lineageNote}
                  </div>
                )}

                <div className="grid grid-cols-4 gap-2 text-center bg-zinc-900/80 rounded-xl p-2.5 text-xs">
                  <div>
                    <div className="text-[10px] text-zinc-500">RECORD</div>
                    <div className="font-bold text-white">
                      {coach.careerWins}-{coach.careerLosses}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-500">WIN %</div>
                    <div className="font-bold text-white">{winPct}%</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-500">NATL / CONF</div>
                    <div className="font-bold text-amber-400">
                      {coach.championships || 0} /{" "}
                      {(coach.confTourneyTitles || 0) +
                        (coach.confRegTitles || 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-500">NBA / PRO</div>
                    <div className="font-bold text-accent-green">
                      {coach.playersDrafted || 0} / {coach.proAlumni || 0}
                    </div>
                  </div>
                </div>

                {/* Granular HOF Point Breakdown */}
                <div className="bg-zinc-900/60 rounded-xl p-2.5 space-y-1 text-[11px]">
                  {hof.breakdown.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between text-zinc-300"
                    >
                      <span className="text-zinc-400">{row.label}</span>
                      <span className="font-bold text-white">
                        +{row.pts} pts
                      </span>
                    </div>
                  ))}
                </div>

                {/* Expandable Season-by-Season Career Log */}
                {coach.history.length > 0 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowCareerLog((prev) => !prev)}
                      className="w-full py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-xs font-bold text-zinc-200 transition"
                    >
                      {showCareerLog
                        ? "Hide Season-by-Season Career Log"
                        : `View Full Career Log (${coach.history.length} Seasons)`}
                    </button>

                    {showCareerLog && (
                      <div className="mt-2 overflow-x-auto bg-zinc-900/80 border border-zinc-800 rounded-xl">
                        <table className="w-full text-[11px] text-left">
                          <thead>
                            <tr className="border-b border-zinc-800 text-[10px] text-zinc-500 uppercase">
                              <th className="py-2 px-2">Yr</th>
                              <th className="py-2 px-2">Program</th>
                              <th className="py-2 px-2">W-L</th>
                              <th className="py-2 px-2">Conf</th>
                              <th className="py-2 px-2">Finish</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-800/60">
                            {coach.history.map((h, idx) => (
                              <tr key={`${h.year}-${h.teamId}-${idx}`}>
                                <td className="py-1.5 px-2 font-bold text-zinc-300">
                                  {h.year}
                                </td>
                                <td className="py-1.5 px-2">
                                  <div className="font-bold text-white">
                                    {h.teamName}
                                  </div>
                                  <div className="text-[9px] text-zinc-500">
                                    {h.tier}
                                    {h.conferenceId
                                      ? ` · ${h.conferenceId}`
                                      : ""}
                                  </div>
                                </td>
                                <td className="py-1.5 px-2 font-semibold text-white">
                                  {h.wins}-{h.losses}
                                </td>
                                <td className="py-1.5 px-2 text-zinc-400">
                                  {h.confWins}-{h.confLosses}
                                </td>
                                <td className="py-1.5 px-2">
                                  <span
                                    className={`font-bold ${
                                      h.wonNatlTitle
                                        ? "text-amber-400"
                                        : h.wonConfTitle
                                          ? "text-accent-green"
                                          : "text-zinc-300"
                                    }`}
                                  >
                                    {h.postseasonResult}
                                  </span>
                                  {h.drafteesCount ? (
                                    <span className="block text-[9px] text-accent-purpleLight">
                                      {h.drafteesCount} NBA
                                    </span>
                                  ) : null}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {coach.retiredLegends && coach.retiredLegends.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
                    <div className="text-[10px] font-bold uppercase text-zinc-400">
                      Dynasty Lineage &amp; Hall of Fame Wall
                    </div>
                    {coach.retiredLegends.map((leg) => (
                      <div
                        key={leg.id}
                        className="flex items-center justify-between text-xs bg-zinc-900/70 rounded-lg px-2.5 py-1.5"
                      >
                        <div>
                          <span className="font-bold text-white">
                            Gen {leg.generation}: {leg.name}
                          </span>
                          <span className="text-[10px] text-zinc-400 ml-1.5">
                            ({leg.wins}-{leg.losses}, {leg.championships}{" "}
                            titles)
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-black ${
                            leg.inducted ? "text-amber-400" : "text-zinc-400"
                          }`}
                        >
                          {leg.inducted ? "HOF" : `${leg.hofScore} pts`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => setShowRetirement(true)}
                  className="w-full py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 font-bold text-xs transition"
                >
                  Retire Coach &amp; Pass the Torch (Gen{" "}
                  {(coach.generation || 1) + 1})
                </button>
              </div>
            );
          })()}

          <button
            onClick={handleResetDynasty}
            className="w-full py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 font-bold text-xs transition"
          >
            Delete Save & Start New Dynasty
          </button>
        </div>
      )}

      {/* TAB 3: LEAGUE SCREEN */}
      {activeTab === "League" && (
        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white">
              League Hub ({teams.length} Programs)
            </h2>
          </div>

          <div className="grid grid-cols-4 gap-1 bg-bg-card p-1 rounded-xl border border-zinc-800">
            <button
              onClick={() => setLeagueSubTab("standings")}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                leagueSubTab === "standings"
                  ? "bg-accent-purple text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Standings
            </button>
            <button
              onClick={() => setLeagueSubTab("polls")}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                leagueSubTab === "polls"
                  ? "bg-accent-purple text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Top 25
            </button>
            <button
              onClick={() => setLeagueSubTab("leaders")}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                leagueSubTab === "leaders"
                  ? "bg-accent-purple text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Leaders
            </button>
            <button
              onClick={() => setLeagueSubTab("news")}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                leagueSubTab === "news"
                  ? "bg-accent-purple text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Paper
            </button>
          </div>

          {leagueSubTab === "standings" ? (
            <ConferenceStandings teams={teams} userTeam={userTeam} />
          ) : leagueSubTab === "polls" ? (
            <Top25Polls teams={teams} userTeam={userTeam} />
          ) : leagueSubTab === "leaders" ? (
            <LeagueLeaders
              teams={teams}
              players={players}
              userTeam={userTeam}
            />
          ) : (
            <LocalNewspaper
              userTeam={userTeam}
              seasonYear={seasonYear}
              articles={articles}
            />
          )}
        </div>
      )}

      {/* Bottom Navigation Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-bg-card border-t border-zinc-800 px-6 py-2.5 flex justify-between items-center max-w-2xl mx-auto">
        {[
          { id: "Home", icon: Home, label: "Home" },
          { id: "Program", icon: Users, label: "Program" },
          { id: "League", icon: Trophy, label: "League" },
          { id: "Dynasty", icon: Crown, label: "Dynasty" },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as typeof activeTab)}
              className={`flex flex-col items-center gap-1 text-xs font-medium ${
                active
                  ? "text-accent-purpleLight"
                  : "text-zinc-500 hover:text-zinc-300"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {activeGame && (
        <GameModal
          initialSession={activeGame.session}
          initialMode={activeGame.mode}
          onFinishGame={handleFinishGame}
        />
      )}

      {showSchedule && (
        <ScheduleModal
          userTeam={userTeam}
          allTeams={teams}
          schedule={schedule}
          onSwapOpponent={(gameId, newOppId, isHome) =>
            setSchedule((prev) =>
              prev.map((g) =>
                g.id === gameId ? { ...g, opponentId: newOppId, isHome } : g,
              ),
            )
          }
          onClose={() => setShowSchedule(false)}
        />
      )}

      {tournament && (
        <TournamentModal
          bracket={tournament}
          userTeam={userTeam}
          allTeams={teams}
          onPlayUserMatchup={handlePlayTournamentGame}
          onSimRound={() =>
            setTournament((b) =>
              b ? advanceBracketRound(b, userTeam.id, teams, players) : null,
            )
          }
          onProceedToOffseason={() => {
            const champTeam = teams.find((t) => t.id === tournament.championId);
            if (champTeam) {
              const specialArticle = generateChampionshipArticle({
                seasonYear,
                stage: tournament.stage || "NATIONAL",
                userTeam,
                championTeam: champTeam,
                coach,
              });
              setArticles((prev) => [specialArticle, ...prev.slice(0, 49)]);
            }

            if (tournament.stage === "CONFERENCE") {
              const nextRecap = {
                confChampName: champTeam?.name,
                userWonConf: champTeam?.id === userTeam.id,
              };
              setPostseasonRecap(nextRecap);

              const ncaa = createPostseasonBracket(
                userTeam,
                teams,
                tournament.championId,
              );
              if (userTeam.tier === "D1" && !ncaa.userQualified) {
                const nit = createNitBracket(userTeam, teams, ncaa);
                if (nit.userQualified) {
                  setTournament(nit);
                  return;
                }
              }
              setTournament(ncaa);
            } else {
              const finalRecap = {
                ...postseasonRecap,
                natlChampName: champTeam?.name,
                userWonNatl: champTeam?.id === userTeam.id,
              };
              setPostseasonRecap(finalRecap);
              setTournament(null);
              handleStartOffseason(finalRecap);
            }
          }}
        />
      )}

      {offseasonReport && (
        <OffseasonModal
          report={offseasonReport}
          onAcceptDivisionJump={handleAcceptDivisionJump}
          onAcceptConferenceUpgrade={handleAcceptConferenceUpgrade}
          onStartNextSeason={handleBeginNextSeason}
        />
      )}
      {showRecruiting && (
        <RecruitingModal
          seasonYear={seasonYear}
          team={userTeam}
          currentRoster={teamRoster}
          coach={coach}
          portalEnabled={
            !String(rules.portalMode).toLowerCase().includes("off")
          }
          onCompleteRecruiting={handleCompleteRecruiting}
        />
      )}

      {showRetirement && (
        <RetirementModal
          coach={coach}
          currentTeam={userTeam}
          allTeams={teams}
          seasonYear={seasonYear}
          isAgePrompt={coach.age >= 75}
          onConfirmSuccession={handleConfirmSuccession}
          onCancel={() => setShowRetirement(false)}
        />
      )}
    </div>
  );
}

export default App;
