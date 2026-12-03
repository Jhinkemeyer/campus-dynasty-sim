import type { LeagueTier } from "../types/team";

export type ConferenceClass =
  | "D1 Power"
  | "D1 High-Mid"
  | "D1 Mid-Major"
  | "D1 Low-Major"
  | "D2"
  | "D3"
  | "JUCO";

// Higher number = stronger conference tier
export const CONF_CLASS_RANK: Record<ConferenceClass, number> = {
  "D1 Power": 7,
  "D1 High-Mid": 6,
  "D1 Mid-Major": 5,
  "D1 Low-Major": 4,
  D2: 3,
  D3: 2,
  JUCO: 1,
};

const D1_POWER = new Set([
  "ACC",
  "Big Ten",
  "Big 12",
  "SEC",
  "Big East",
  "Pac-12",
]);
const D1_HIGH_MID = new Set([
  "A-10",
  "Atlantic 10",
  "MWC",
  "Mountain West",
  "WCC",
  "AAC",
  "American",
]);
const D1_MID = new Set([
  "MVC",
  "Missouri Valley",
  "SoCon",
  "Ivy",
  "Ivy League",
  "MAC",
  "Sun Belt",
  "C-USA",
  "CAA",
  "WAC",
  "Big West",
]);

export function getConferenceClass(
  tier: LeagueTier,
  conferenceId: string,
): ConferenceClass {
  if (tier === "JUCO") return "JUCO";
  if (tier === "D3") return "D3";
  if (tier === "D2") return "D2";

  if (D1_POWER.has(conferenceId)) return "D1 Power";
  if (D1_HIGH_MID.has(conferenceId)) return "D1 High-Mid";
  if (D1_MID.has(conferenceId)) return "D1 Mid-Major";
  return "D1 Low-Major";
}

export function getConferenceRank(
  tier: LeagueTier,
  conferenceId: string,
): number {
  return CONF_CLASS_RANK[getConferenceClass(tier, conferenceId)];
}
