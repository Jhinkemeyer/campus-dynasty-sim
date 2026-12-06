import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";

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
    .replace(/\(.*?\)/g, "")
    .replace(/[^A-Za-z ]/g, "")
    .split(/\s+/)
    .filter(
      (w) => w && !["of", "at", "the", "and", "in"].includes(w.toLowerCase()),
    );
  if (words.length === 0) return "TEAM";
  if (words.length === 1) return words[0].slice(0, 4).toUpperCase();
  return words
    .map((w) => w[0])
    .join("")
    .slice(0, 4)
    .toUpperCase();
}

function cleanText(str) {
  return (str || "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchWikiHtml(pageTitle) {
  const url = `https://en.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(pageTitle)}&prop=text&format=json`;
  const res = await fetch(url, {
    headers: { "User-Agent": "CampusDynastySimPackBuilder/2.0 (local dev)" },
  });
  if (!res.ok)
    throw new Error(`Wikipedia fetch failed for ${pageTitle}: ${res.status}`);
  const data = await res.json();
  return data.parse?.text?.["*"] || "";
}

function parseNcaaHtmlTables(html, tier, defaultCulture, basePrestige) {
  const $ = cheerio.load(html);
  // Strip citation footnotes and hidden sort keys before reading text
  $("sup, .reference, .sortkey, style, script").remove();

  const teams = [];

  $("table.wikitable").each((_, table) => {
    const headers = [];
    $(table)
      .find("tr")
      .first()
      .find("th, td")
      .each((__, cell) => {
        headers.push(cleanText($(cell).text()).toLowerCase());
      });

    const schoolIdx = headers.findIndex(
      (h) => h.includes("school") || h.includes("institution"),
    );
    const mascotIdx = headers.findIndex(
      (h) => h.includes("nickname") || h.includes("team"),
    );
    const confIdx = headers.findIndex((h) => h.includes("conference"));

    if (schoolIdx === -1 || confIdx === -1) return;

    $(table)
      .find("tr")
      .slice(1)
      .each((__, row) => {
        const cells = $(row)
          .find("th, td")
          .map((___, c) => cleanText($(c).text()))
          .get();

        if (cells.length <= Math.max(schoolIdx, confIdx)) return;

        const school = cells[schoolIdx];
        const rawMascot = mascotIdx !== -1 ? cells[mascotIdx] : "";
        const rawConf = cells[confIdx];

        if (!school || school.length < 3 || /[<>{}]/.test(school)) return;
        if (!rawConf || rawConf.length < 2 || /^\d+$/.test(rawConf)) return;

        const mascot =
          rawMascot
            .split(/\/|&| and /i)[0]
            .replace(/^the\s+/i, "")
            .trim() || "Eagles";

        const shortConf = rawConf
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
          mascot,
          tier,
          conferenceId: shortConf,
          prestige,
          primaryColor: hashColor(school),
          culture:
            shortConf.includes("UAA") || shortConf.includes("NESCAC")
              ? "Academic_Elite"
              : defaultCulture,
        });
      });
  });

  return teams;
}

function parseJucoHtmlLists(html, fallbackConfPrefix) {
  const $ = cheerio.load(html);
  $(
    "sup, .reference, style, script, .mw-editsection, .toc, #toc, .navbox, .reflist, .mw-references-wrap",
  ).remove();
  const teams = [];
  let currentRegion = fallbackConfPrefix;

  $(".mw-parser-output")
    .children()
    .each((_, el) => {
      const tag = el.tagName?.toLowerCase();
      if (tag === "h2" || tag === "h3" || $(el).hasClass("mw-heading")) {
        const h = cleanText($(el).text());
        if (
          h &&
          !/references|see also|external links|notes|sports|records|contents/i.test(
            h,
          )
        ) {
          currentRegion = `${fallbackConfPrefix} - ${h}`;
        }
        return;
      }

      if (tag === "ul" || tag === "div") {
        $(el)
          .find("li")
          .each((__, li) => {
            const text = cleanText($(li).text());
            if (
              !text ||
              text.length < 4 ||
              text.includes(":") ||
              /^\d+(\.\d+)*\s/.test(text) ||
              /list of|category|archived|retrieved|official website|njcaa\.org|http|isbn|issn/i.test(
                text,
              )
            )
              return;

            const beforeIn = text.split(/\s+in\s+/i)[0].trim();
            const collegeMatch = beforeIn.match(
              /^(.+?(?:Community College|Junior College|Technical College|State College|College|Institute))\s*(.*)$/i,
            );

            const name = collegeMatch ? collegeMatch[1].trim() : beforeIn;
            const mascot =
              (collegeMatch && collegeMatch[2]
                ? collegeMatch[2].trim()
                : "Eagles"
              )
                .replace(/\(.*?\)/g, "")
                .replace(/^the\s+/i, "")
                .split("/")[0]
                .trim() || "Eagles";

            if (name.length < 4 || name.length > 65 || /[<>{}]/.test(name))
              return;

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
          });
      }
    });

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
      const mascot = (t.name || "Eagles").replace(/^the\s+/i, "").trim();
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

  console.log("2/4 Fetching D2 from Wikipedia (HTML)...");
  const d2Html = await fetchWikiHtml("List_of_NCAA_Division_II_institutions");
  const d2 = parseNcaaHtmlTables(d2Html, "D2", "Standard", 48);
  console.log(`   -> ${d2.length} D2 teams`);

  console.log("3/4 Fetching D3 from Wikipedia (HTML)...");
  const d3Html = await fetchWikiHtml("List_of_NCAA_Division_III_institutions");
  const d3 = parseNcaaHtmlTables(d3Html, "D3", "D3_Homegrown", 42);
  console.log(`   -> ${d3.length} D3 teams`);

  console.log("4/4 Fetching JuCo (NJCAA & CCCAA) from Wikipedia (HTML)...");
  const jucoPages = [
    ["List_of_NJCAA_Division_I_schools", "NJCAA"],
    ["List_of_NJCAA_Division_II_schools", "NJCAA"],
    ["List_of_NJCAA_Division_III_schools", "NJCAA"],
    ["California_Community_College_Athletic_Association", "CCCAA"],
  ];

  const jucoRaw = [];
  for (const [page, prefix] of jucoPages) {
    try {
      const html = await fetchWikiHtml(page);
      jucoRaw.push(...parseJucoHtmlLists(html, prefix));
    } catch (e) {
      console.warn(`   (Skipped ${page}: ${e.message})`);
    }
  }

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
    `\nDONE! Wrote ${allTeams.length} clean real-world teams to ${outPath}`,
  );
}

main().catch((err) => {
  console.error("Failed to build pack:", err);
  process.exit(1);
});
