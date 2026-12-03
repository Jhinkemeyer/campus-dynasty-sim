import React, { useState, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Users,
  Sliders,
  Gamepad2,
  Trophy,
  Link2,
  FolderOpen,
  Database,
  Sparkles,
  GraduationCap,
} from "lucide-react";
import type { Player } from "../types/player";
import {
  buildUniverseFromPack,
  downloadSamplePackJson,
} from "../data/dataPackLoader";
import type {
  DynastyRulesConfig,
  DifficultyLevel,
  SimDifficulty,
  DraftExitRule,
  PortalIntensity,
} from "../types/league";
import type { Coach } from "../types/coach";
import type {
  Team,
  LeagueTier,
  OffensiveScheme,
  DefensiveScheme,
} from "../types/team";

interface Props {
  teams: Team[];
  onCompleteSetup: (
    rules: DynastyRulesConfig,
    coach: Coach,
    selectedTeamId: string,
  ) => void;
  onLoadCustomPack?: (teams: Team[], players: Player[]) => void;
}

const DIFFICULTY_STEPS: DifficultyLevel[] = [
  "Forgiving",
  "Easy",
  "Default",
  "Hard",
  "Ruthless",
];
const SIM_STEPS: SimDifficulty[] = ["Default", "Hard", "Extreme"];
const DRAFT_STEPS: DraftExitRule[] = [
  "Protected",
  "Final Year",
  "Fewer Exits",
  "Realistic",
];
const PORTAL_STEPS: PortalIntensity[] = ["Off", "Standard", "Wild West"];
const COACH_ARCHETYPES = [
  {
    id: "Newbie",
    label: "Absolute Newbie",
    desc: "Trial by fire: All attributes start at 25.",
    stats: { off: 25, def: 25, rec: 25, dev: 25 },
  },
  {
    id: "Balanced",
    label: "Balanced Veteran",
    desc: "Standard balanced start: All attributes at 50.",
    stats: { off: 50, def: 50, rec: 50, dev: 50 },
  },
  {
    id: "Tactician",
    label: "Master Tactician",
    desc: "Elite Xs & Os: 70 Offense & Defense, lower recruiting.",
    stats: { off: 70, def: 70, rec: 35, dev: 40 },
  },
  {
    id: "Recruiter",
    label: "Ace Recruiter",
    desc: "Portal & HS magnetism: 75 Recruiting.",
    stats: { off: 45, def: 45, rec: 75, dev: 40 },
  },
  {
    id: "Developer",
    label: "Program Builder",
    desc: "Potential maximizer: 75 Development.",
    stats: { off: 45, def: 48, rec: 42, dev: 75 },
  },
  {
    id: "Legend",
    label: "Veteran Legend (Easy)",
    desc: "Powerhouse start: All attributes at 70.",
    stats: { off: 70, def: 70, rec: 70, dev: 70 },
  },
];

export const NewDynastyWizard: React.FC<Props> = ({
  teams,
  onCompleteSetup,
  onLoadCustomPack,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Game Rules State
  const [rules, setRules] = useState<DynastyRulesConfig>({
    difficulty: "Standard",
    enableRedshirting: true,
    enableConfRealignment: true,
    enableFourTierPyramid: true,
    enableInjuries: true,
    autoRecruit: false,
    enableAdFiring: true,
    portalMode: "Standard",
    enableMysteryRolls: true,
    recruitingDifficulty: "Default",
    gameSimDifficulty: "Default",
    draftDifficulty: "Realistic",
  });

  // Step 2: Data Pack State
  const [selectedPack, setSelectedPack] =
    useState<string>("default-4tier-2026");
  const [packStatus, setPackStatus] = useState<string | null>(null);
  const [packError, setPackError] = useState<string | null>(null);
  const packFileInputRef = useRef<HTMLInputElement | null>(null);

  const applyParsedPack = (parsed: unknown) => {
    setPackError(null);
    const result = buildUniverseFromPack(parsed, teams[0]);
    if (!result.ok) {
      setPackError(result.error);
      return;
    }
    onLoadCustomPack?.(result.teams, result.players);
    setSelectedPack("custom-json");
    setSelectedTeamId(result.teams[0]?.id || "");
    setPackStatus(
      `Loaded "${result.packName}" (${result.teams.length} programs)!`,
    );
  };

  const handlePackFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      applyParsedPack(parsed);
    } catch {
      setPackError("Could not parse JSON file.");
    }
    e.target.value = "";
  };

  const handlePackFromUrl = async () => {
    const url = window.prompt("Paste direct URL to a .json Data Pack:");
    if (!url?.trim()) return;
    try {
      const res = await fetch(url.trim());
      if (!res.ok) throw new Error("Fetch failed");
      const parsed = await res.json();
      applyParsedPack(parsed);
    } catch {
      setPackError("Could not fetch JSON from that URL (check CORS or link).");
    }
  };

  const handleLoadBuiltInRealWorld = async () => {
    setPackError(null);
    setPackStatus("Loading 2026-27 Real-World Pyramid...");
    try {
      const res = await fetch("/packs/real-world-2026.json");
      if (!res.ok) throw new Error("Pack file not found");
      const parsed = await res.json();
      applyParsedPack(parsed);
      setSelectedPack("real-world-2026");
    } catch {
      setPackStatus(null);
      setPackError("Could not load /packs/real-world-2026.json.");
    }
  };

  // Step 3: Coach Builder State
  const [firstName, setFirstName] = useState("J");
  const [lastName, setLastName] = useState("J");
  const [almaMater, setAlmaMater] = useState("");
  const [offScheme, setOffScheme] = useState<OffensiveScheme>("Balanced");
  const [defScheme, setDefScheme] = useState<DefensiveScheme>("Man-to-Man");
  const [startingArchetypeIndex, setStartingArchetypeIndex] = useState(1); // Defaults to Balanced Veteran
  const currentArch = COACH_ARCHETYPES[startingArchetypeIndex];
  const [startingAge, setStartingAge] = useState(35);
  const [suitColor] = useState("#1e3a8a");

  // Step 4: School Selection State
  // Step 4: School Selection State
  const [selectedTierFilter, setSelectedTierFilter] = useState<
    LeagueTier | "ALL"
  >("D1");
  const [onlyHiringLowPrestige, setOnlyHiringLowPrestige] =
    useState<boolean>(true);
  const [teamSearch, setTeamSearch] = useState<string>("");
  const [visibleCount, setVisibleCount] = useState<number>(50);
  const [selectedTeamId, setSelectedTeamId] = useState<string>(
    teams[0]?.id || "",
  );

  const filteredTeams = teams.filter((t) => {
    if (selectedTierFilter !== "ALL" && t.tier !== selectedTierFilter)
      return false;
    if (onlyHiringLowPrestige && t.prestige > 50) return false;
    if (teamSearch.trim()) {
      const q = teamSearch.toLowerCase();
      const match =
        t.name.toLowerCase().includes(q) ||
        t.mascot.toLowerCase().includes(q) ||
        t.conferenceId.toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });

  const handleFinish = () => {
    const baseStats = currentArch.stats;

    const newCoach: Coach = {
      id: "user-coach-1",
      firstName: firstName.trim() || "Coach",
      lastName: lastName.trim() || "Kovix",
      age: startingAge,
      almaMater: almaMater.trim() || "Undecided",
      currentTeamId: selectedTeamId,
      prestige: 38,
      xpPoints: 0,
      offense: baseStats.off,
      defense: baseStats.def,
      recruit: baseStats.rec,
      develop: baseStats.dev,
      preferredOffense: offScheme,
      preferredDefense: defScheme,
      avatar: {
        skinTone: "#e0a97f",
        hairStyle: "Short",
        facialHair: "None",
        glasses: "None",
        hairColor: "#1c1917",
        suitColor,
      },
      badges: [],
      careerWins: 0,
      careerLosses: 0,
      confWins: 0,
      confLosses: 0,
      confTourneyWins: 0,
      confTourneyLosses: 0,
      ncaaTourneyWins: 0,
      ncaaTourneyLosses: 0,
      tournamentsMade: 0,
      finalFours: 0,
      championships: 0,
      playersDrafted: 0,
      hallOfFamers: 0,
      natlCoachOfYear: 0,
      confCoachOfYear: 0,
      history: [],
    };

    onCompleteSetup(rules, newCoach, selectedTeamId);
  };

  return (
    <div className="min-h-screen bg-bg-main text-zinc-100 max-w-md mx-auto px-4 py-6 pb-28 flex flex-col justify-between">
      {/* Top Step Header */}
      <div>
        <div className="flex items-center gap-3 text-xs font-semibold tracking-wider text-zinc-400 mb-4">
          {step > 1 && (
            <button
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="p-1 hover:text-white"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <span>STEP {step} OF 4</span>
        </div>

        {/* STEP 1: GAME RULES */}
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h1 className="text-3xl font-bold text-white">Game Rules</h1>
              <p className="text-sm text-zinc-400 mt-1">
                Set the rules and sandbox toggles of your dynasty
              </p>
            </div>

            <div className="text-xs font-bold tracking-wider text-zinc-500 uppercase pt-2">
              Permanent · Can't Undo Later
            </div>

            {/* Redshirting Toggle */}
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <div className="font-semibold text-white">Redshirting</div>
                <div className="text-xs text-zinc-400 mt-0.5">
                  Sit a player a season to bank an extra year + POT boost.
                </div>
              </div>
              <input
                type="checkbox"
                checked={rules.enableRedshirting}
                onChange={(e) =>
                  setRules({ ...rules, enableRedshirting: e.target.checked })
                }
                className="w-5 h-5 accent-accent-purple rounded cursor-pointer"
              />
            </div>

            {/* Conference Realignment Toggle */}
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <div className="font-semibold text-white">
                  Conference Realignment & 4-Tier Climb
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">
                  Enable JuCo, D3, D2, and D1 career movement & invites.
                </div>
              </div>
              <input
                type="checkbox"
                checked={rules.enableConfRealignment}
                onChange={(e) =>
                  setRules({
                    ...rules,
                    enableConfRealignment: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-accent-purple rounded cursor-pointer"
              />
            </div>

            <div className="text-xs font-bold tracking-wider text-zinc-500 uppercase pt-3">
              Adjustable · Change Anytime
            </div>

            {/* Dynasty Difficulty */}
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-3">
              <div>
                <div className="font-semibold text-white">
                  Dynasty Difficulty
                </div>
                <div className="text-xs text-zinc-400">
                  Scales player progression, mystery rolls & Coach XP.
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(["Casual", "Standard", "Hardcore"] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setRules({ ...rules, difficulty: diff })}
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      (rules.difficulty || "Standard") === diff
                        ? "bg-accent-purple/20 border-accent-purple text-accent-purpleLight"
                        : "bg-zinc-900 border-zinc-800 text-zinc-400"
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>

            {/* Injuries Toggle */}
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ShieldAlert className="w-5 h-5 text-zinc-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">Injuries</div>
                  <div className="text-xs text-zinc-400">
                    Players can get hurt and miss games.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={rules.enableInjuries}
                onChange={(e) =>
                  setRules({ ...rules, enableInjuries: e.target.checked })
                }
                className="w-5 h-5 accent-accent-purple rounded cursor-pointer"
              />
            </div>

            {/* AD Firing / Hot Seat Toggle */}
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Trophy className="w-5 h-5 text-zinc-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">
                    AD Expectations & Hot Seat
                  </div>
                  <div className="text-xs text-zinc-400">
                    Turn off for pure sandbox no-firing mode.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={rules.enableAdFiring}
                onChange={(e) =>
                  setRules({ ...rules, enableAdFiring: e.target.checked })
                }
                className="w-5 h-5 accent-accent-purple rounded cursor-pointer"
              />
            </div>

            {/* Hidden Mystery Rolls Toggle */}
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-accent-purpleLight shrink-0" />
                <div>
                  <div className="font-semibold text-white">
                    Culture & Mystery Potential Rolls
                  </div>
                  <div className="text-xs text-zinc-400">
                    Military grit boosts, D3 late-bloomers & JuCo academic risk.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={rules.enableMysteryRolls}
                onChange={(e) =>
                  setRules({ ...rules, enableMysteryRolls: e.target.checked })
                }
                className="w-5 h-5 accent-accent-purple rounded cursor-pointer"
              />
            </div>

            {/* Transfer Portal Intensity */}
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-2 font-semibold text-white">
                <Users className="w-4 h-4 text-zinc-400" />
                <span>Transfer Portal Activity</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {PORTAL_STEPS.map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setRules({ ...rules, portalMode: mode })}
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      rules.portalMode === mode
                        ? "bg-accent-purple/20 border-accent-purple text-accent-purpleLight"
                        : "bg-zinc-900 border-zinc-800 text-zinc-400"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Recruiting Difficulty Slider */}
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-zinc-400" /> Recruiting
                  Difficulty
                </span>
                <span className="text-xs font-bold text-accent-purpleLight">
                  {rules.recruitingDifficulty}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={4}
                value={DIFFICULTY_STEPS.indexOf(rules.recruitingDifficulty)}
                onChange={(e) =>
                  setRules({
                    ...rules,
                    recruitingDifficulty:
                      DIFFICULTY_STEPS[Number(e.target.value)],
                  })
                }
                className="w-full accent-accent-purple"
              />
              <div className="flex justify-between text-[10px] text-zinc-500">
                {DIFFICULTY_STEPS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
            </div>

            {/* Game Sim Difficulty Slider */}
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-white flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-zinc-400" /> Game Sim
                  Difficulty
                </span>
                <span className="text-xs font-bold text-accent-purpleLight">
                  {rules.gameSimDifficulty}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                value={SIM_STEPS.indexOf(rules.gameSimDifficulty)}
                onChange={(e) =>
                  setRules({
                    ...rules,
                    gameSimDifficulty: SIM_STEPS[Number(e.target.value)],
                  })
                }
                className="w-full accent-accent-purple"
              />
              <div className="flex justify-between text-[10px] text-zinc-500">
                {SIM_STEPS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
            </div>

            {/* Draft Exit Slider */}
            <div className="bg-bg-card border border-zinc-800/80 rounded-2xl p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-white">
                  Draft / Early Exit Behavior
                </span>
                <span className="text-xs font-bold text-accent-purpleLight">
                  {rules.draftDifficulty}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={3}
                value={DRAFT_STEPS.indexOf(rules.draftDifficulty)}
                onChange={(e) =>
                  setRules({
                    ...rules,
                    draftDifficulty: DRAFT_STEPS[Number(e.target.value)],
                  })
                }
                className="w-full accent-accent-purple"
              />
              <div className="flex justify-between text-[10px] text-zinc-500">
                {DRAFT_STEPS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: PICK YOUR DATA PACK */}
        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h1 className="text-3xl font-bold text-white">
                Pick your data pack
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                Sets every tier, school, conference, and roster
              </p>
            </div>

            <input
              ref={packFileInputRef}
              type="file"
              accept=".json"
              onChange={handlePackFileUpload}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={handlePackFromUrl}
                className="bg-accent-purple/15 border border-accent-purple/40 rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 text-sm font-semibold text-accent-purpleLight hover:bg-accent-purple/25"
              >
                <Link2 className="w-4 h-4" /> From URL
              </button>
              <button
                type="button"
                onClick={() => packFileInputRef.current?.click()}
                className="bg-accent-purple/15 border border-accent-purple/40 rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 text-sm font-semibold text-accent-purpleLight hover:bg-accent-purple/25"
              >
                <FolderOpen className="w-4 h-4" /> From File
              </button>
            </div>

            {packStatus && (
              <div className="bg-accent-green/15 border border-accent-green/40 text-accent-green text-xs font-bold px-3.5 py-2.5 rounded-xl">
                {packStatus}
              </div>
            )}
            {packError && (
              <div className="bg-accent-red/15 border border-accent-red/40 text-accent-red text-xs font-bold px-3.5 py-2.5 rounded-xl">
                {packError}
              </div>
            )}

            <button
              type="button"
              onClick={handleLoadBuiltInRealWorld}
              className="w-full py-3 rounded-xl bg-accent-green/15 border border-accent-green/40 hover:bg-accent-green/25 text-xs font-bold text-accent-green transition"
            >
              Load 2026/27 Real-World NCAA Pack (360+ Real D1 + Lower Tiers)
            </button>

            <button
              type="button"
              onClick={() => downloadSamplePackJson(teams)}
              className="w-full py-2 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-xs font-semibold text-zinc-400 hover:text-white transition"
            >
              Download Sample JSON Template
            </button>

            <div className="space-y-3 pt-2">
              {[
                {
                  id: "default-4tier-2026",
                  title:
                    "2026-27 4-Tier Collegiate Pyramid (D1 / D2 / D3 / JuCo)",
                  desc: "Includes D1, D2, D3, JuCo, Service Academies & Ivy League cultures",
                },
                {
                  id: "fictional-365",
                  title: "Default Fictional 365 Dataset",
                  desc: "Procedural collegiate basketball universe with balanced conferences",
                },
              ].map((pack) => (
                <div
                  key={pack.id}
                  onClick={() => setSelectedPack(pack.id)}
                  className={`bg-bg-card border rounded-2xl p-4 flex items-center justify-between cursor-pointer transition ${
                    selectedPack === pack.id
                      ? "border-accent-purple"
                      : "border-zinc-800/80"
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-accent-purple/20 flex items-center justify-center text-accent-purpleLight">
                      <Database className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-white text-sm">
                        {pack.title}
                      </div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {pack.desc}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-zinc-500 shrink-0" />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 3: BUILD YOUR COACH */}
        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h1 className="text-3xl font-bold text-white">
                Build your coach
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                Name, look, alma mater, and scheme preferences
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <input
                type="text"
                placeholder="First Name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="bg-bg-card border border-zinc-700 rounded-xl px-3.5 py-3 text-white focus:outline-none focus:border-accent-purple"
              />
              <input
                type="text"
                placeholder="Last Name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="bg-bg-card border border-zinc-700 rounded-xl px-3.5 py-3 text-white focus:outline-none focus:border-accent-purple"
              />
            </div>

            {/* Coach Avatar Circle */}
            <div className="flex justify-center py-2">
              <div className="w-24 h-24 rounded-full bg-zinc-800 border-2 border-zinc-700 flex flex-col items-center justify-end overflow-hidden shadow-lg">
                <div className="w-9 h-10 rounded-full bg-[#e0a97f] border-t-8 border-zinc-900 mb-1" />
                <div
                  className="w-20 h-9 rounded-t-2xl flex justify-center pt-1"
                  style={{ backgroundColor: suitColor }}
                >
                  <div className="w-2 h-6 bg-red-600 rounded-t" />
                </div>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold tracking-wider text-zinc-400 uppercase">
                Alma Mater
              </label>
              <input
                type="text"
                placeholder="University (optional, e.g., North Dakota State)"
                value={almaMater}
                onChange={(e) => setAlmaMater(e.target.value)}
                className="w-full mt-1 bg-bg-card border border-zinc-800 rounded-xl px-3.5 py-3 text-sm text-white focus:outline-none focus:border-accent-purple"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold tracking-wider text-zinc-400 uppercase">
                Offense Scheme
              </label>
              <select
                value={offScheme}
                onChange={(e) =>
                  setOffScheme(e.target.value as OffensiveScheme)
                }
                className="w-full mt-1 bg-bg-card border border-zinc-800 rounded-xl px-3.5 py-3 text-sm text-white focus:outline-none focus:border-accent-purple"
              >
                <option value="Balanced">
                  Balanced — Versatile offense adapting to personnel
                </option>
                <option value="Slow Motion / Princeton">
                  Slow Motion / Princeton — High IQ backdoor cuts & clock burn
                </option>
                <option value="Pace & Space">
                  Pace & Space — Up-tempo transition & early 3PT hunting
                </option>
                <option value="Inside-Out">
                  Inside-Out — Post-hub touches kicking out to snipers
                </option>
                <option value="Drive & Kick">
                  Drive & Kick — Slasher guards collapsing the paint
                </option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold tracking-wider text-zinc-400 uppercase">
                Defense Scheme
              </label>
              <select
                value={defScheme}
                onChange={(e) =>
                  setDefScheme(e.target.value as DefensiveScheme)
                }
                className="w-full mt-1 bg-bg-card border border-zinc-800 rounded-xl px-3.5 py-3 text-sm text-white focus:outline-none focus:border-accent-purple"
              >
                <option value="Man-to-Man">
                  Man-to-Man — Each defender guards a specific matchup
                </option>
                <option value="Pack Line">
                  Pack Line — Walls off the paint, dares outside jumpers
                </option>
                <option value="2-3 Zone">
                  2-3 Zone — Protects the rim & hides foul-prone defenders
                </option>
                <option value="Box-and-One">
                  Box-and-One — Locks chaser onto opponent's #1 star scorer
                </option>
                <option value="Full-Court Press">
                  Full-Court Press — Relentless conditioning & trap pressure
                </option>
              </select>
            </div>

            <div className="bg-bg-card border border-zinc-800 rounded-2xl p-4 flex items-center justify-between">
              <button
                onClick={() =>
                  setStartingArchetypeIndex(
                    (i) =>
                      (i + COACH_ARCHETYPES.length - 1) %
                      COACH_ARCHETYPES.length,
                  )
                }
                className="p-2 bg-zinc-800/80 rounded-xl"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-center px-2">
                <div className="font-bold text-white">{currentArch.label}</div>
                <div className="text-xs text-zinc-400 mt-0.5">
                  {currentArch.desc}
                </div>
              </div>
              <button
                onClick={() =>
                  setStartingArchetypeIndex(
                    (i) => (i + 1) % COACH_ARCHETYPES.length,
                  )
                }
                className="p-2 bg-zinc-800/80 rounded-xl"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-bg-card border border-zinc-800 rounded-2xl p-3.5 flex items-center justify-between">
              <button
                onClick={() => setStartingAge((a) => Math.max(25, a - 1))}
                className="p-2 bg-zinc-800/80 rounded-xl"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="text-center">
                <div className="font-bold text-white">
                  Starting Age: {startingAge}
                </div>
                <div className="text-[11px] text-zinc-500">Default 35</div>
              </div>
              <button
                onClick={() => setStartingAge((a) => Math.min(65, a + 1))}
                className="p-2 bg-zinc-800/80 rounded-xl"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: PICK STARTING PROGRAM (JUCO / D3 / D2 / D1) */}
        {step === 4 && (
          <div className="space-y-4">
            <div>
              <h1 className="text-3xl font-bold text-white">
                Choose Your Program
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                Start at JuCo or D3 and climb, or jump straight into D1
              </p>
            </div>

            {/* Tier Tabs */}
            <div className="grid grid-cols-5 gap-1.5 bg-bg-card p-1 rounded-xl border border-zinc-800">
              {(["ALL", "JUCO", "D3", "D2", "D1"] as const).map((tier) => (
                <button
                  key={tier}
                  onClick={() => setSelectedTierFilter(tier)}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    selectedTierFilter === tier
                      ? "bg-accent-purple text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>

            {/* Search Bar */}
            <input
              type="text"
              placeholder="Search school, mascot, or conference..."
              value={teamSearch}
              onChange={(e) => {
                setTeamSearch(e.target.value);
                setVisibleCount(50);
              }}
              className="w-full bg-bg-card border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-accent-purple"
            />

            {/* Filter for Low-Prestige Rebuilds vs Any School */}
            <div className="flex items-center justify-between bg-bg-card border border-zinc-800 px-3.5 py-2.5 rounded-xl">
              <span className="text-xs text-zinc-300 font-medium">
                Realistic Hiring (Prestige ≤ 50 Only)
              </span>
              <input
                type="checkbox"
                checked={onlyHiringLowPrestige}
                onChange={(e) => setOnlyHiringLowPrestige(e.target.checked)}
                className="w-4 h-4 accent-accent-purple rounded"
              />
            </div>

            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filteredTeams.slice(0, visibleCount).map((team) => (
                <div
                  key={team.id}
                  onClick={() => setSelectedTeamId(team.id)}
                  className={`bg-bg-card border rounded-2xl p-3.5 flex items-center justify-between cursor-pointer transition ${
                    selectedTeamId === team.id
                      ? "border-accent-purple bg-accent-purple/10"
                      : "border-zinc-800/80"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs text-white shrink-0 border border-white/10"
                      style={{ backgroundColor: team.primaryColor }}
                    >
                      {team.abbreviation}
                    </div>
                    <div>
                      <div className="font-bold text-white text-sm flex items-center gap-2">
                        <span>{team.name}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 font-semibold">
                          {team.tier} · {team.conferenceId}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-400 flex items-center gap-2 mt-0.5">
                        <span>{team.mascot}</span>
                        {team.culture !== "Standard" && (
                          <span className="text-[10px] text-accent-purpleLight flex items-center gap-1">
                            <GraduationCap className="w-3 h-3" />{" "}
                            {team.culture.replace("_", " ")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-sm font-black text-accent-orange">
                      PWR {team.power}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      PRES {team.prestige}
                    </div>
                  </div>
                </div>
              ))}
              {filteredTeams.length > visibleCount && (
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 50)}
                  className="w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-zinc-600 text-xs font-bold text-zinc-300 transition"
                >
                  Show More ({filteredTeams.length - visibleCount} remaining)
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Sticky Continue Button */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-bg-main via-bg-main to-transparent max-w-md mx-auto">
        <button
          onClick={() => {
            if (step < 4) setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
            else handleFinish();
          }}
          className="w-full py-4 rounded-2xl bg-accent-purple hover:bg-accent-purpleLight text-white font-bold text-base shadow-lg shadow-accent-purple/25 transition"
        >
          {step < 4 ? "Continue" : "Start Dynasty"}
        </button>
      </div>
    </div>
  );
};
