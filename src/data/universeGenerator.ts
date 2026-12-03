import type { Team, LeagueTier, InstitutionalCulture } from '../types/team';
import type { Player, Position, ClassYear, PlayerArchetype } from '../types/player';
import { calculateEffectiveRating } from '../engine/positionalFluidity';

const FIRST_NAMES = [
  'Cooper', 'Jarvis', 'Juwan', 'Reese', 'Devaris', 'Nehemiah', 'Yadiel', 'Collin', 'Thomas', 'Victor',
  'Brandon', 'Darius', 'Patrick', 'Felix', 'Marcus', 'Isaiah', 'Caleb', 'Xavier', 'Micah', 'Donovan',
  'Trey', 'Landon', 'Jalen', 'Kieran', 'Malik', 'Desmond', 'Gavin', 'Kendrick', 'Roman', 'Elias',
  'Zane', 'Quentin', 'Nolan', 'Bryce', 'Cedric', 'Devin', 'Keegan', 'Julian', 'Miles', 'Sterling'
];

const LAST_NAMES = [
  'Mitchell', 'Elmore', 'Newton', 'Buckley', 'Whitfield', 'Dunbar', 'Meza', 'Armstrong', 'McKenzie', 'Onuaku',
  'Burke', 'Jeter', 'Edwards', 'Malone', 'Langston', 'Vance', 'Callahan', 'Holloway', 'Mercer', 'Thornton',
  'Kowalski', 'Bauer', 'Lindstrom', 'Okafor', 'Delgado', 'Harrington', 'Sorensen', 'Gallagher', 'Pritchard', 'boone'
];

const STATES = ['NY', 'CT', 'MA', 'PA', 'NC', 'SC', 'GA', 'FL', 'OH', 'IN', 'IL', 'MI', 'MN', 'ND', 'SD', 'WI', 'IA', 'KS', 'TX', 'CA', 'WA', 'OR', 'CO', 'VA'];

interface SeedSchool {
  name: string;
  mascot: string;
  abbr: string;
  state: string;
  tier: LeagueTier;
  conf: string;
  culture: InstitutionalCulture;
  prestige: number;
  primary: string;
  secondary: string;
}

const SEED_SCHOOLS: SeedSchool[] = [
  // DIVISION I - Low/Mid Majors, Ivies, Service Academies & Power Giants
  { name: 'Sacred Heart', mascot: 'Pioneers', abbr: 'SHU', state: 'CT', tier: 'D1', conf: 'MAAC', culture: 'Standard', prestige: 38, primary: '#ce1141', secondary: '#ffffff' },
  { name: 'Chicago State', mascot: 'Cougars', abbr: 'CHST', state: 'IL', tier: 'D1', conf: 'NEC', culture: 'Standard', prestige: 28, primary: '#006633', secondary: '#ffffff' },
  { name: 'Western Illinois', mascot: 'Leathernecks', abbr: 'WIU', state: 'IL', tier: 'D1', conf: 'OVC', culture: 'Standard', prestige: 35, primary: '#663399', secondary: '#ffcc00' },
  { name: 'St. Thomas', mascot: 'Tommies', abbr: 'UST', state: 'MN', tier: 'D1', conf: 'Summit', culture: 'Standard', prestige: 46, primary: '#510c76', secondary: '#999999' },
  { name: 'North Dakota State', mascot: 'Bison', abbr: 'NDSU', state: 'ND', tier: 'D1', conf: 'Summit', culture: 'Standard', prestige: 58, primary: '#0a5640', secondary: '#ffc72c' },
  { name: 'Army West Point', mascot: 'Black Knights', abbr: 'ARMY', state: 'NY', tier: 'D1', conf: 'Patriot', culture: 'Military_Academy', prestige: 42, primary: '#d4bf91', secondary: '#1c1c1c' },
  { name: 'Navy', mascot: 'Midshipmen', abbr: 'NAVY', state: 'MD', tier: 'D1', conf: 'Patriot', culture: 'Military_Academy', prestige: 45, primary: '#00205b', secondary: '#c5b783' },
  { name: 'Air Force', mascot: 'Falcons', abbr: 'AFA', state: 'CO', tier: 'D1', conf: 'MWC', culture: 'Military_Academy', prestige: 44, primary: '#003087', secondary: '#8a8d8f' },
  { name: 'VMI', mascot: 'Keydets', abbr: 'VMI', state: 'VA', tier: 'D1', conf: 'SoCon', culture: 'Military_Academy', prestige: 34, primary: '#ae122a', secondary: '#ffd616' },
  { name: 'Harvard', mascot: 'Crimson', abbr: 'HARV', state: 'MA', tier: 'D1', conf: 'Ivy', culture: 'Academic_Elite', prestige: 56, primary: '#a51c30', secondary: '#ffffff' },
  { name: 'Yale', mascot: 'Bulldogs', abbr: 'YALE', state: 'CT', tier: 'D1', conf: 'Ivy', culture: 'Academic_Elite', prestige: 62, primary: '#00356b', secondary: '#ffffff' },
  { name: 'Princeton', mascot: 'Tigers', abbr: 'PRIN', state: 'NJ', tier: 'D1', conf: 'Ivy', culture: 'Academic_Elite', prestige: 64, primary: '#ff8f00', secondary: '#000000' },
  { name: 'Clemson', mascot: 'Tigers', abbr: 'CLEM', state: 'SC', tier: 'D1', conf: 'ACC', culture: 'Standard', prestige: 76, primary: '#f56600', secondary: '#522d80' },
  { name: 'Colorado', mascot: 'Buffaloes', abbr: 'COLO', state: 'CO', tier: 'D1', conf: 'Big 12', culture: 'Standard', prestige: 72, primary: '#cfb87c', secondary: '#000000' },
  { name: 'Gonzaga', mascot: 'Bulldogs', abbr: 'GONZ', state: 'WA', tier: 'D1', conf: 'WCC', culture: 'Blue_Blood', prestige: 91, primary: '#041e42', secondary: '#c8102e' },
  { name: 'Duke', mascot: 'Blue Devils', abbr: 'DUKE', state: 'NC', tier: 'D1', conf: 'ACC', culture: 'Blue_Blood', prestige: 95, primary: '#003087', secondary: '#ffffff' },

  // DIVISION II
  { name: 'Minnesota State Moorhead', mascot: 'Dragons', abbr: 'MSUM', state: 'MN', tier: 'D2', conf: 'NSIC', culture: 'Standard', prestige: 64, primary: '#c8102e', secondary: '#ffffff' },
  { name: 'Northern State', mascot: 'Wolves', abbr: 'NSU', state: 'SD', tier: 'D2', conf: 'NSIC', culture: 'Standard', prestige: 66, primary: '#862633', secondary: '#ffc72c' },
  { name: 'Minnesota Duluth', mascot: 'Bulldogs', abbr: 'UMD', state: 'MN', tier: 'D2', conf: 'NSIC', culture: 'Standard', prestige: 62, primary: '#7a0019', secondary: '#ffcc33' },
  { name: 'Shepherd', mascot: 'Rams', abbr: 'SHEP', state: 'WV', tier: 'D2', conf: 'PSAC', culture: 'Standard', prestige: 48, primary: '#003366', secondary: '#ffcc00' },
  { name: 'Colorado Mines', mascot: 'Orediggers', abbr: 'MINES', state: 'CO', tier: 'D2', conf: 'RMAC', culture: 'Academic_Elite', prestige: 68, primary: '#00205b', secondary: '#c0c0c0' },
  { name: 'Bemidji State', mascot: 'Beavers', abbr: 'BSU', state: 'MN', tier: 'D2', conf: 'NSIC', culture: 'Standard', prestige: 44, primary: '#004e37', secondary: '#ffffff' },

  // DIVISION III (Non-scholarship, high scheme & homegrown diamond potential)
  { name: 'Concordia Moorhead', mascot: 'Cobbers', abbr: 'CONC', state: 'MN', tier: 'D3', conf: 'MIAC', culture: 'D3_Homegrown', prestige: 46, primary: '#6f263d', secondary: '#f2a900' },
  { name: 'Saint Johns (MN)', mascot: 'Johnnies', abbr: 'SJU', state: 'MN', tier: 'D3', conf: 'MIAC', culture: 'D3_Homegrown', prestige: 65, primary: '#c8102e', secondary: '#00205b' },
  { name: 'MIT', mascot: 'Engineers', abbr: 'MIT', state: 'MA', tier: 'D3', conf: 'NEWMAC', culture: 'Academic_Elite', prestige: 42, primary: '#a31f34', secondary: '#8a8b8c' },
  { name: 'Coast Guard Academy', mascot: 'Bears', abbr: 'USCGA', state: 'CT', tier: 'D3', conf: 'NEWMAC', culture: 'Military_Academy', prestige: 40, primary: '#003366', secondary: '#ff6600' },
  { name: 'Merchant Marine', mascot: 'Mariners', abbr: 'USMMA', state: 'NY', tier: 'D3', conf: 'Skyline', culture: 'Military_Academy', prestige: 38, primary: '#00205b', secondary: '#999999' },
  { name: 'UW-Platteville', mascot: 'Pioneers', abbr: 'UWP', state: 'WI', tier: 'D3', conf: 'WIAC', culture: 'D3_Homegrown', prestige: 70, primary: '#003087', secondary: '#fe5000' },

  // JUCO (2-Year max eligibility, high raw talent, volatile focus rolls)
  { name: 'North Dakota SCS', mascot: 'Wildcats', abbr: 'NDSCS', state: 'ND', tier: 'JUCO', conf: 'Mon-Dak', culture: 'JuCo_Talent_Pool', prestige: 58, primary: '#e41c38', secondary: '#000000' },
  { name: 'Vincennes', mascot: 'Trailblazers', abbr: 'VU', state: 'IN', tier: 'JUCO', conf: 'NJCAA-Central', culture: 'JuCo_Talent_Pool', prestige: 74, primary: '#00205b', secondary: '#ffd100' },
  { name: 'Hutchinson CC', mascot: 'Blue Dragons', abbr: 'HUTCH', state: 'KS', tier: 'JUCO', conf: 'Jayhawk', culture: 'JuCo_Talent_Pool', prestige: 78, primary: '#0033a0', secondary: '#c8102e' },
  { name: 'Indian Hills CC', mascot: 'Warriors', abbr: 'IHCC', state: 'IA', tier: 'JUCO', conf: 'ICCAC', culture: 'JuCo_Talent_Pool', prestige: 76, primary: '#862633', secondary: '#ffc72c' },
  { name: 'Lake Region State', mascot: 'Royals', abbr: 'LRSC', state: 'ND', tier: 'JUCO', conf: 'Mon-Dak', culture: 'JuCo_Talent_Pool', prestige: 39, primary: '#00205b', secondary: '#ffffff' },
];

const ARCHETYPES_BY_POS: Record<Position, PlayerArchetype[]> = {
  PG: ['Floor General', 'Drive PG', '3&D Guard', 'Combo Scorer'],
  SG: ['Perimeter Sniper', 'Mid-Range Threat', '3&D Guard', 'Combo Scorer'],
  SF: ['Point Forward', '3&D Wing', 'Up-Tempo Slasher', 'Lockdown Defender'],
  PF: ['Point Forward', 'Stretch Big', 'High-Post Hub', 'Rim Runner'],
  C:  ['Rim Runner', 'Back-to-Basket Post', 'High-Post Hub', 'Stretch Big']
};

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generatePlayerForTeam(team: Team, pos: Position, isStarter: boolean, index: number): Player {
  // Base rating scale by Tier & Prestige
  const tierBase: Record<LeagueTier, number> = {
    D3: 44,
    JUCO: 54, // High raw talent in JuCo!
    D2: 52,
    D1: 58
  };

  const base = tierBase[team.tier] + Math.round((team.prestige - 45) * 0.25) + (isStarter ? 5 : -3);
  const spread = () => Math.max(35, Math.min(95, base + randInt(-9, 10)));

  // Culture-specific adjustments (Ivy IQ/Pass boost, Military Conditioning boost)
  const iqBoost = team.culture === 'Academic_Elite' ? randInt(10, 18) : 0;
  const conBoost = team.culture === 'Military_Academy' ? randInt(14, 22) : 0;
  const athMod = team.culture === 'Academic_Elite' ? -4 : team.culture === 'JuCo_Talent_Pool' ? 6 : 0;

  const ins = spread() + (pos === 'C' || pos === 'PF' ? 8 : 0);
  const mid = spread();
  const threePt = spread() + (pos === 'SG' || pos === 'PG' ? 6 : -4);
  const sht = Math.round(ins * 0.35 + mid * 0.25 + threePt * 0.40);

  const hdl = spread() + (pos === 'PG' ? 10 : pos === 'C' ? -10 : 0);
  const pass = Math.min(99, spread() + (pos === 'PG' ? 8 : 0) + Math.floor(iqBoost * 0.5));
  const reb = spread() + (pos === 'C' || pos === 'PF' ? 10 : -5);
  const perD = spread() + (pos === 'PG' || pos === 'SG' || pos === 'SF' ? 5 : -5);
  const intD = spread() + (pos === 'C' || pos === 'PF' ? 10 : -6);
  const stl = spread();
  const blk = spread() + (pos === 'C' ? 10 : -4);
  const ath = Math.max(40, Math.min(99, spread() + athMod));
  const iq = Math.max(45, Math.min(99, spread() + iqBoost));
  const con = Math.max(50, Math.min(99, spread() + conBoost));
  const ft = randInt(58, 90);

  const off = Math.round((sht * 0.45) + (hdl * 0.25) + (pass * 0.20) + (ath * 0.10));
  const def = Math.round((perD * 0.30) + (intD * 0.30) + (reb * 0.20) + (stl * 0.10) + (blk * 0.10));

  const classOptions: ClassYear[] = team.tier === 'JUCO' ? ['FR', 'SO'] : ['FR', 'SO', 'JR', 'SR'];
  const classYear = pick(classOptions);

  const heightRanges: Record<Position, [number, number]> = {
    PG: [70, 76], SG: [73, 78], SF: [76, 80], PF: [78, 82], C: [80, 85]
  };
  const [hMin, hMax] = heightRanges[pos];
  const heightInches = randInt(hMin, hMax);
  const archetype = pick(ARCHETYPES_BY_POS[pos]);

  const tempPlayer: Player = {
    id: `${team.id}-p-${index}-${Math.random().toString(36).slice(2, 6)}`,
    firstName: pick(FIRST_NAMES),
    lastName: pick(LAST_NAMES),
    jerseyNumber: randInt(0, 55),
    teamId: team.id,
    naturalPos: pos,
    assignedSlot: pos,
    heightInches,
    classYear,
    isRedshirt: false,
    hasUsedRedshirt: false,
    archetype,
    hometownState: Math.random() < 0.55 ? team.state : pick(STATES),
    stars: base > 76 ? 5 : base > 69 ? 4 : base > 60 ? 3 : base > 52 ? 2 : 1,
    ratings: {
      ovr: 60, pot: 65, off, def, sht, ins, mid, threePt, ft,
      hdl, pass, reb, perD, intD, stl, blk, ath, iq, con
    },
    hidden: {
      workEthic: team.culture === 'Military_Academy' || team.culture === 'D3_Homegrown' ? randInt(72, 98) : randInt(45, 95),
      discipline: team.culture === 'JuCo_Talent_Pool' ? randInt(30, 82) : team.culture === 'Military_Academy' ? randInt(80, 99) : randInt(55, 95),
      loyalty: randInt(40, 95),
      clutch: randInt(45, 95),
    },
    targetMinutes: isStarter ? 28 : 12,
    usageWeight: isStarter ? 3 : 2,
    happiness: 80,
    injuryGamesRemaining: 0,
    seasonStats: {
      gp: 0, gs: 0, min: 0, pts: 0, reb: 0, orb: 0, drb: 0, ast: 0,
      stl: 0, blk: 0, tov: 0, pf: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0
    },
    offseasonHistoryLog: []
  };

  const { effectiveOvr } = calculateEffectiveRating(tempPlayer, pos);
  tempPlayer.ratings.ovr = effectiveOvr;

  // Potential calculation (Younger players have higher upside; rare "Generational" ceiling roll!)
  const isGenerational = Math.random() < 0.03;
  const upsideWindow = classYear === 'FR' ? randInt(4, 19) : classYear === 'SO' ? randInt(2, 14) : classYear === 'JR' ? randInt(1, 8) : randInt(0, 3);
  tempPlayer.ratings.pot = Math.min(99, effectiveOvr + upsideWindow + (isGenerational ? 12 : 0));

  return tempPlayer;
}

export function generateDefaultUniverse(): { teams: Team[]; players: Player[] } {
  const teams: Team[] = [];
  const players: Player[] = [];
  const positions: Position[] = ['PG', 'SG', 'SF', 'PF', 'C'];

  SEED_SCHOOLS.forEach((seed, idx) => {
    const team: Team = {
      id: `team-${seed.abbr.toLowerCase()}-${idx}`,
      name: seed.name,
      mascot: seed.mascot,
      abbreviation: seed.abbr,
      state: seed.state,
      tier: seed.tier,
      conferenceId: seed.conf,
      culture: seed.culture,
      primaryColor: seed.primary,
      secondaryColor: seed.secondary,
      prestige: seed.prestige,
      legacy: seed.prestige,
      buzz: 'Quiet',
      power: seed.prestige,
      offRating: seed.prestige,
      defRating: seed.prestige,
      coachId: `ai-coach-${idx}`,
      offensiveScheme: seed.culture === 'Academic_Elite' ? 'Slow Motion / Princeton' : 'Balanced',
      defensiveScheme: seed.culture === 'Military_Academy' ? 'Full-Court Press' : 'Man-to-Man',
      wins: 0,
      losses: 0,
      confWins: 0,
      confLosses: 0,
      streak: 0,
      apRank: null,
      netRank: idx + 1,
      sos: 0.500,
      wab: 0.0,
      projectedSeed: null,
      quadrants: { q1: { w: 0, l: 0 }, q2: { w: 0, l: 0 }, q3: { w: 0, l: 0 }, q4: { w: 0, l: 0 } },
      adPatience: 80
    };

    // Generate 11 players per school (5 starters + 6 bench)
    const teamPlayers: Player[] = [];
    positions.forEach((pos, pIdx) => {
      teamPlayers.push(generatePlayerForTeam(team, pos, true, pIdx));
    });
    positions.forEach((pos, pIdx) => {
      teamPlayers.push(generatePlayerForTeam(team, pos, false, pIdx + 5));
    });
    teamPlayers.push(generatePlayerForTeam(team, 'PG', false, 10));

    // Calculate live Team Power, OFF, and DEF from top 8 rotation players
    const sorted = [...teamPlayers].sort((a, b) => b.ratings.ovr - a.ratings.ovr).slice(0, 8);
    team.offRating = Math.round(sorted.reduce((sum, p) => sum + p.ratings.off, 0) / sorted.length);
    team.defRating = Math.round(sorted.reduce((sum, p) => sum + p.ratings.def, 0) / sorted.length);
    team.power = Math.round((team.offRating + team.defRating) / 2);

    teams.push(team);
    players.push(...teamPlayers);
  });

  return { teams, players };
}