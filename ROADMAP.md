# Campus Dynasty Sim — Cycle 4 Roadmap

## Phase 13A: Core Bug Fixes & Cleanup

- [x ] Fix Coach Prestige progression (`offseason.ts`)
- [x ] Fix Streak tracking for user & AI teams (`App.tsx`, `leagueSim.ts`)
- [x ] Remove duplicated Standings & Local Paper views (`App.tsx`)
- [x ] Enforce 200-minute Rotation cap (`RotationManager.tsx`)
- [x ] Relax hard per-position signing cap in Recruiting
- [x ] Clean JuCo pack names (`scripts/buildRealWorldPack.mjs`)
- [x ] Sortable Roster Details table (`Program > Roster Details`)

## Phase 13B: Ratings Impact, Walk-Ons & QoL

- [x ] Wire Coach Ratings (`Off`/`Def`/`Dev`) into `gameSim.ts` & add UI tooltips
- [x ] Preferred Walk-On (PWO) offers in Recruiting
- [x ] Custom Team Color picker (persisted in save slot)
- [x ] Async "Sim Regular Season" & "Sim 5 Games" buttons

## Phase 14A: NET/SOS Rankings, 4-Region Brackets & D1 NIT

- [x ] Upgrade AP/Tournament selection math (SOS, Conf Strength, Prestige, Quads)
- [x ] Global `#Top 25` rank badges (Header, Schedule, GameModal)
- [x ] 4-Region 64-team brackets (four #1–#16 seeds) & dynamic round labels
- [x ] Division 1 NIT postseason bracket

## Phase 14B: Postseason Payoff, Early Draft & Carousel

- [x ] Fix early NBA draftees leaving rosters before Senior year
- [x ] All-4-tier NBA Draft with division badges (`D1`/`D2`/`D3`/`JUCO`)
- [x ] National & Conference Championship banners in Offseason Report
- [x ] Special Championship editions in Local Newspaper
- [x ] Expanded pro tiers & silly graduation outcomes (tracked for HOF)
- [x ] Rebalance Coaching Carousel offers after COTY / deep runs

## Phase 15: Stakes, Buy Games & Rivalries

- [x ] Dynamic AD Goals, Admin Patience & Hot Seat / Firing
- [x ] Offseason Buy Game (Guarantee Game) invites
- [x ] Offseason Rivalry declarations & rivalry bonuses

## Phase 16: Campus Builder, Boosters & Secret Milestones

- [x ] 3 upgradeable 1–5★ facility ratings (Arena, Practice, Campus/NIL)
- [x ] Booster/Alumni funding from wins, Buy Games, and pro alumni
- [x ] Court/Arena naming rights & Secret Awards

## Phase 17: Hall of Fame & Multi-Generational Legacy Mode

- [x ] Advanced Career Stats & division-agnostic Hall of Fame Index
- [x ] Manual Retirement + Age-75 prompt
- [x ] Legacy Coach succession (Family Heir or Former Player)

---

# Version 2.0 Roadmap

## v2.0 — Phase 1: Sim Balance, Postseason Records & Recruiting Targets

- [x] Compressed `tanh` Coach O/D edge, CPU coach ratings, arena-weighted Home Court & shooting-night variance
- [x] Align CPU vs. CPU simulation (`leagueSim.ts`) with coach ratings & FT rating fix
- [x] Postseason W/L & streak tracking (and separate Conf/NIT from National Championships)
- [x] Recruiting **Targets** tab & 1-pt PWO offers

## v2.0 — Phase 2: Deep Coaching & Advanced Stats

- [ ] Expanded offensive/defensive schemes with matchup counters
- [ ] Critical Moment play-calling with clear consequences
- [ ] Timeout/foul strategy & team/player shooting splits (`OffRtg`/`DefRtg`)

## v2.0 — Phase 3: Program Economy & Conference Climbing

- [ ] 1–10★ Facilities with division caps & 10/10/10 synergy bonus
- [ ] Tier-scaled Buy Game payouts & D1 Marquee Invites (Host Buy Game / Classics)
- [ ] Interactive User Conference Upgrade Invites

## v2.0 — Phase 4: Endgame Sinks & Legacy Prestige

- [ ] Purchasable Coach Mastery Badges (XP sink)
- [ ] Offseason Focus Camps & Assistant Staff / NIL Retention (Booster sinks)
- [ ] Prestige-weighted Court & Arena Naming Rights

## v2.0 — Phase 5: HOF 2.0 & Narrative Newspaper

- [ ] Granular HOF Index (Conf vs. NIT vs. Natl titles + tiered Pro Alumni weights)
- [ ] Full Season-by-Season Career Log
- [ ] Newspaper 2.0 (box-score recaps, Bubble Watch, Streak/Rivalry/Draft columns)

## v2.0 — Phase 6: Visual & UI Polish Pass

- [ ] Layout, typography/color hierarchy, court/arena visual polish & responsiveness
