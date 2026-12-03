import Dexie, { type Table } from "dexie";
import type { DynastyRulesConfig } from "../types/league";
import type { Coach } from "../types/coach";
import type { Team } from "../types/team";
import type { Player } from "../types/player";
import type { ScheduledGame, AdGoal } from "../types/schedule";
import type { NewsArticle } from "../engine/newspaper";

export const SAVE_SLOT_IDS = [
  "slot-1",
  "slot-2",
  "slot-3",
  "slot-4",
  "slot-5",
] as const;
export type SaveSlotId = (typeof SAVE_SLOT_IDS)[number];

export interface DynastySaveData {
  slotId: SaveSlotId;
  updatedAt: number;
  seasonYear: number;
  rules: DynastyRulesConfig;
  coach: Coach;
  teams: Team[];
  players: Player[];
  schedule: ScheduledGame[];
  adGoals: AdGoal[];
  articles?: NewsArticle[];
}

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  updatedAt: number;
  seasonYear: number;
  coachName: string;
  teamName: string;
  teamAbbr: string;
  teamColor: string;
  tier: string;
  wins: number;
  losses: number;
  careerWins: number;
  careerLosses: number;
}

class CampusDynastySlotsDB extends Dexie {
  slots!: Table<DynastySaveData, SaveSlotId>;

  constructor() {
    super("CampusDynastySlotsDB");
    this.version(1).stores({
      slots: "slotId, updatedAt",
    });
  }
}

const slotsDb = new CampusDynastySlotsDB();

export async function listSaveSlots(): Promise<
  Record<SaveSlotId, SaveSlotSummary | null>
> {
  const all = await slotsDb.slots.toArray();
  const map: Record<SaveSlotId, SaveSlotSummary | null> = {
    "slot-1": null,
    "slot-2": null,
    "slot-3": null,
    "slot-4": null,
    "slot-5": null,
  };

  all.forEach((save) => {
    const team =
      save.teams.find((t) => t.id === save.coach.currentTeamId) ||
      save.teams[0];
    map[save.slotId] = {
      slotId: save.slotId,
      updatedAt: save.updatedAt,
      seasonYear: save.seasonYear,
      coachName: `${save.coach.firstName} ${save.coach.lastName}`,
      teamName: team?.name || "Unknown Program",
      teamAbbr: team?.abbreviation || "???",
      teamColor: team?.primaryColor || "#6d28d9",
      tier: team?.tier || "D1",
      wins: team?.wins ?? 0,
      losses: team?.losses ?? 0,
      careerWins: save.coach.careerWins ?? 0,
      careerLosses: save.coach.careerLosses ?? 0,
    };
  });

  return map;
}

export async function loadSaveSlot(
  slotId: SaveSlotId,
): Promise<DynastySaveData | undefined> {
  return slotsDb.slots.get(slotId);
}

export async function writeSaveSlot(
  data: Omit<DynastySaveData, "updatedAt">,
): Promise<void> {
  await slotsDb.slots.put({
    ...data,
    updatedAt: Date.now(),
  });
}

export async function deleteSaveSlot(slotId: SaveSlotId): Promise<void> {
  await slotsDb.slots.delete(slotId);
}

export async function exportSlotToJson(slotId: SaveSlotId): Promise<void> {
  const data = await slotsDb.slots.get(slotId);
  if (!data) return;

  const team = data.teams.find((t) => t.id === data.coach.currentTeamId);
  const safeName = (team?.name || slotId)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `campus-dynasty-${safeName}-${data.seasonYear}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importJsonToSlot(
  slotId: SaveSlotId,
  file: File,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);

    if (
      !parsed ||
      !parsed.coach ||
      !Array.isArray(parsed.teams) ||
      !Array.isArray(parsed.players)
    ) {
      return { ok: false, error: "Invalid dynasty save file." };
    }

    await slotsDb.slots.put({
      ...parsed,
      slotId,
      updatedAt: Date.now(),
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not read JSON file." };
  }
}
