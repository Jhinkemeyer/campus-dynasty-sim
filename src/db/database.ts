import Dexie from 'dexie';
import type { Table } from 'dexie';
import type { Team } from '../types/team';
import type { Player } from '../types/player';
import type { Coach } from '../types/coach';
import type { DynastyRulesConfig } from '../types/league';
import type { ScheduledGame, AdGoal } from '../types/schedule';

export interface DynastySave {
  id: string; // 'active-dynasty'
  seasonYear: number;
  rules: DynastyRulesConfig;
  coach: Coach;
  teams: Team[];
  players: Player[];
  schedule: ScheduledGame[];
  adGoals: AdGoal[];
  updatedAt: number;
}

class CampusDynastyDB extends Dexie {
  saves!: Table<DynastySave, string>;

  constructor() {
    super('CampusDynastyDB');
    this.version(1).stores({
      saves: 'id, updatedAt',
    });
  }
}

export const db = new CampusDynastyDB();