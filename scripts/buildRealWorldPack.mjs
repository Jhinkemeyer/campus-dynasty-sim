import fs from "node:fs";
import path from "node:path";

const POWER_CONFS = new Set([
  "ACC",
  "Big Ten",
  "Big 12",
  "SEC",
  "Big East",
  "Pac-12",
]);
const HIGH_MID_CONFS = new Set([
  "A-10",
  "Atlantic 10",
  "Mountain West",
  "MWC",
  "WCC",
  "American",
  "AAC",
]);
const MID_MAJOR_CONFS = new Set([
  "Missouri Valley",
  "MVC",
  "SoCon",
  "Ivy",
  "Ivy League",
  "MAC",
  "Sun Belt",
  "C-USA",
  "Conference USA",
  "CAA",
  "WAC",
  "Big West",
]);

const PALETTE = [
  "#1d4ed8",
  "#b91c1c",
  "#047857",
  "#6d28d9",
  "#c2410c",
  "#0f766e",
  "#4338ca",
  "#be123c",
  "#15803d",
  "#a16207",
  "#1e3a8a",
  "#7c2d12",
  "#3730a3",
  "#065f46",
  "#9f1239",
];

function hashColor(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

function makeAbbr(name) {
  const words = name
    .replace(/[^A-Za-z ]/g, "")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 4).toUpperCase();
  return words
    .map((w) => w[0])
    .join("")
    .slice(0, 4)
    .toUpperCase();
}

function cleanWikiText(raw) {
  return raw
    .replace(/<ref[^>]*>.*?<\/ref>/gs, "")
    .replace(/<ref[^>]*\/>/g, "")
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, "$1")
    .replace(/\{\{[^}]+\}\}/g, "")
    .replace(/''+/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\[[^\]]+\]/g, "")
    .trim();
}

async function fetchWikiText(pageTitle) {
  const url = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(pageTitle)}&prop=wikitext&format=json`;
  const res = await fetch(url, {
    headers: { "User-Agent": "CampusDynastySimPackBuilder/1.0 (local dev)" },
  });
  if (!res.ok)
    throw new Error(`Wikipedia fetch failed for ${pageTitle}: ${res.status}`);
  const data = await res.json();
  return data.parse?.wikitext?.["*"] || "";
}

function parseNcaaWikiTable(wikitext, tier, defaultCulture, basePrestige) {
  const teams = [];
  const rows = wikitext.split(/\n\|-/);

  for (const row of rows) {
    // Extract table cells (lines starting with | or !)
    const rawCells = [];
    const lines = row.split("\n");
    for (const line of lines) {
      if (
        line.startsWith("|") &&
        !line.startsWith("|}") &&
        !line.startsWith("|+")
      ) {
        const parts = line.slice(1).split("||");
        parts.forEach((p) => {
          // Strip inline cell attributes like style="..." |
          const cleaned =
            p.includes("|") && !p.includes("[[")
              ? p.split("|").slice(1).join("|")
              : p;
          rawCells.push(cleanWikiText(cleaned));
        });
      }
    }

    // Standard NCAA institution tables: [School, Nickname, City, State, ..., Conference]
    if (rawCells.length < 5) continue;
    const school = rawCells[0];
    const mascot = rawCells[1] || "Eagles";
    const conf = rawCells[rawCells.length - 1] || rawCells[5] || "Independent";

    if (
      !school ||
      school.length < 3 ||
      school.toLowerCase().includes("school") ||
      school.toLowerCase().includes("institution")
    ) {
      continue;
    }
    if (!conf || conf.length < 2 || /^\d/.test(conf)) continue;

    // Shorten conference names slightly if needed
    const shortConf = conf
      .replace(/\s+Conference$/i, "")
      .replace(/\s+Athletic$/i, "")
      .trim();
    const prestige = Math.max(
      25,
      Math.min(72, basePrestige + ((school.length * 7) % 17) - 8),
    );

    teams.push({
      name: school,
      abbreviation: makeAbbr(school),
      mascot: mascot.split("&")[0].trim() || "Eagles",
      tier,
      conferenceId: shortConf,
      prestige,
      primaryColor: hashColor(school),
      culture:
        shortConf.includes("UAA") || shortConf.includes("NESCAC")
          ? "Academic_Elite"
          : defaultCulture,
    });
  }
  return teams;
}

function parseJucoBulletList(wikitext, fallbackConfPrefix) {
  const teams = [];
  let currentRegion = fallbackConfPrefix;

  for (const line of wikitext.split("\n")) {
    const heading = line.match(/^==+\s*([^=]+?)\s*==+/);
    if (heading) {
      const h = cleanWikiText(heading[1]);
      if (
        h &&
        !/references|see also|external links|notes|sports|records/i.test(h)
      ) {
        currentRegion = `${fallbackConfPrefix} - ${h}`;
      }
      continue;
    }

    if (!line.startsWith("*")) continue;
    const text = cleanWikiText(line.replace(/^\*+\s*/, ""));
    if (
      !text ||
      text.length < 4 ||
      text.includes(":") ||
      /list of|category/i.test(text)
    )
      continue;

    // Pattern like "Hutchinson Community College Blue Dragons in Hutchinson."
    const beforeIn = text.split(/\s+in\s+/i)[0].trim();
    const collegeMatch = beforeIn.match(
      /^(.+?(?:Community College|Junior College|Technical College|State College|College|Institute))\s*(.*)$/i,
    );

    const name = collegeMatch ? collegeMatch[1].trim() : beforeIn;
    const mascot =
      (collegeMatch && collegeMatch[2] ? collegeMatch[2].trim() : "Eagles")
        .replace(/\(.*?\)/g, "")
        .split("/")[0]
        .trim() || "Eagles";

    if (name.length < 4 || name.length > 65) continue;

    teams.push({
      name,
      abbreviation: makeAbbr(name),
      mascot,
      tier: "JUCO",
      conferenceId: currentRegion,
      prestige: 38 + (name.length % 15),
      primaryColor: hashColor(name),
      culture: "JuCo_Talent_Pool",
    });
  }
  return teams;
}

async function fetchD1FromEspn() {
  const url =
    "https://site.web.api.espn.com/apis/v2/sports/basketball/mens-college-basketball/standings";
  const res = await fetch(url);
  if (!res.ok) throw new Error(`ESPN API returned ${res.status}`);
  const data = await res.json();

  const d1Teams = [];
  const seen = new Set();

  for (const conf of data.children || []) {
    const confName =
      conf.shortName || conf.abbreviation || conf.name || "Independent";
    const basePrestige = POWER_CONFS.has(confName)
      ? 80
      : HIGH_MID_CONFS.has(confName)
        ? 68
        : MID_MAJOR_CONFS.has(confName)
          ? 56
          : 45;

    for (const [idx, entry] of (conf.standings?.entries || []).entries()) {
      const t = entry.team;
      if (!t || seen.has(t.id)) continue;
      seen.add(t.id);

      const name = t.location || t.shortDisplayName || t.displayName;
      const mascot = t.name || "Eagles";
      const color = t.color ? `#${t.color.replace("#", "")}` : hashColor(name);
      const spread = Math.max(-8, Math.min(10, 6 - Math.floor(idx * 1.1)));
      const prestige = Math.max(25, Math.min(96, basePrestige + spread));

      const culture =
        confName.includes("Ivy") || confName.includes("Patriot")
          ? "Academic_Elite"
          : ["Army", "Navy", "Air Force", "VMI", "The Citadel"].some((m) =>
                name.includes(m),
              )
            ? "Military_Academy"
            : "Standard";

      d1Teams.push({
        id: `espn-d1-${t.id}`,
        name,
        abbreviation: t.abbreviation || makeAbbr(name),
        mascot,
        tier: "D1",
        conferenceId: confName,
        prestige,
        primaryColor: color,
        culture,
      });
    }
  }
  return d1Teams;
}

async function main() {
  console.log("1/4 Fetching D1 from ESPN...");
  const d1 = await fetchD1FromEspn();
  console.log(`   -> ${d1.length} D1 teams`);

  console.log("2/4 Fetching D2 from Wikipedia...");
  const d2Wiki = await fetchWikiText("List_of_NCAA_Division_II_institutions");
  const d2 = parseNcaaWikiTable(d2Wiki, "D2", "Standard", 48);
  console.log(`   -> ${d2.length} D2 teams`);

  console.log("3/4 Fetching D3 from Wikipedia...");
  const d3Wiki = await fetchWikiText("List_of_NCAA_Division_III_institutions");
  const d3 = parseNcaaWikiTable(d3Wiki, "D3", "D3_Homegrown", 42);
  console.log(`   -> ${d3.length} D3 teams`);

  console.log("4/4 Fetching JuCo (NJCAA & CCCAA) from Wikipedia...");
  const jucoPages = [
    ["List_of_NJCAA_Division_I_schools", "NJCAA"],
    ["List_of_NJCAA_Division_II_schools", "NJCAA"],
    ["List_of_NJCAA_Division_III_schools", "NJCAA"],
    ["California_Community_College_Athletic_Association", "CCCAA"],
  ];

  const jucoRaw = [];
  for (const [page, prefix] of jucoPages) {
    try {
      const wt = await fetchWikiText(page);
      jucoRaw.push(...parseJucoBulletList(wt, prefix));
    } catch (e) {
      console.warn(`   (Skipped ${page}: ${e.message})`);
    }
  }

  // Deduplicate across all tiers by tier + lowercase name
  const seenKeys = new Set();
  const allTeams = [...d1, ...d2, ...d3, ...jucoRaw].filter((t) => {
    const key = `${t.tier}::${t.name.toLowerCase()}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });

  const jucoCount = allTeams.filter((t) => t.tier === "JUCO").length;
  console.log(`   -> ${jucoCount} JuCo teams`);

  const pack = {
    packName: "2026-27 Complete Real-World 4-Tier Pyramid",
    author: "Campus Dynasty Sim",
    teams: allTeams,
  };

  const outDir = path.resolve("public/packs");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "real-world-2026.json");
  fs.writeFileSync(outPath, JSON.stringify(pack, null, 2));

  console.log(
    `\nDONE! Wrote ${allTeams.length} total real-world teams to ${outPath}`,
  );
}

main().catch((err) => {
  console.error("Failed to build pack:", err);
  process.exit(1);
});
