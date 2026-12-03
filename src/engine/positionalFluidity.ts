import type {
  Player,
  Position,
  PlayerArchetype,
  PlayerRatings,
} from "../types/player";
import type { OffensiveScheme } from "../types/team";

/**
 * Role weight matrix: determines what skills actually matter at each court slot (1-5).
 * Instead of an arbitrary flat penalty for playing "out of position", a player's
 * effective OVR is calculated dynamically from their actual attributes & height!
 */
const SLOT_WEIGHTS: Record<
  Position,
  Record<
    keyof Omit<PlayerRatings, "ovr" | "pot" | "off" | "def" | "sht">,
    number
  >
> = {
  PG: {
    hdl: 0.22,
    pass: 0.22,
    threePt: 0.12,
    mid: 0.08,
    ins: 0.05,
    perD: 0.12,
    stl: 0.06,
    iq: 0.07,
    ath: 0.04,
    reb: 0.01,
    intD: 0.01,
    blk: 0.0,
    ft: 0.0,
    con: 0.0,
  },
  SG: {
    threePt: 0.22,
    mid: 0.15,
    hdl: 0.14,
    ins: 0.1,
    perD: 0.14,
    ath: 0.08,
    pass: 0.06,
    stl: 0.05,
    iq: 0.04,
    reb: 0.01,
    intD: 0.01,
    blk: 0.0,
    ft: 0.0,
    con: 0.0,
  },
  SF: {
    threePt: 0.15,
    mid: 0.12,
    ins: 0.15,
    perD: 0.14,
    reb: 0.1,
    ath: 0.1,
    hdl: 0.08,
    pass: 0.06,
    intD: 0.05,
    stl: 0.03,
    blk: 0.02,
    iq: 0.0,
    ft: 0.0,
    con: 0.0,
  },
  PF: {
    ins: 0.22,
    reb: 0.2,
    intD: 0.16,
    mid: 0.08,
    threePt: 0.08,
    blk: 0.08,
    ath: 0.07,
    perD: 0.05,
    pass: 0.03,
    hdl: 0.03,
    stl: 0.0,
    iq: 0.0,
    ft: 0.0,
    con: 0.0,
  },
  C: {
    ins: 0.26,
    reb: 0.24,
    intD: 0.22,
    blk: 0.14,
    ath: 0.05,
    mid: 0.04,
    pass: 0.03,
    threePt: 0.02,
    hdl: 0.0,
    perD: 0.0,
    stl: 0.0,
    iq: 0.0,
    ft: 0.0,
    con: 0.0,
  },
};

const IDEAL_HEIGHT_INCHES: Record<Position, { min: number; max: number }> = {
  PG: { min: 70, max: 77 }, // 5'10" - 6'5"
  SG: { min: 73, max: 79 }, // 6'1" - 6'7"
  SF: { min: 76, max: 81 }, // 6'4" - 6'9"
  PF: { min: 78, max: 83 }, // 6'6" - 6'11"
  C: { min: 80, max: 86 }, // 6'8" - 7'2"
};

export function calculateEffectiveRating(
  player: Player,
  targetSlot: Position,
  scheme: OffensiveScheme = "Balanced",
  hasPositionalGuruBadge: boolean = false,
): {
  effectiveOvr: number;
  delta: number;
  fitLabel: "Natural" | "Seamless" | "Playable" | "Mismatch";
} {
  const weights = SLOT_WEIGHTS[targetSlot];
  let weightedSum = 0;

  (Object.keys(weights) as Array<keyof typeof weights>).forEach((statKey) => {
    weightedSum += player.ratings[statKey] * weights[statKey];
  });

  // Archetype Flex Bonuses (e.g., Point Forward playing PG, Combo Scorer at PG/SG, Stretch Big at SF/PF)
  let archetypeBonus = 0;
  if (player.archetype === "Point Forward" && targetSlot === "PG") {
    archetypeBonus += 4; // Point Forwards thrive running the offense
  }
  if (
    player.archetype === "Combo Scorer" &&
    (targetSlot === "PG" || targetSlot === "SG")
  ) {
    archetypeBonus += 2;
  }
  if (
    player.archetype === "High-Post Hub" &&
    scheme === "Slow Motion / Princeton"
  ) {
    archetypeBonus += 3;
  }

  // Height mismatch check (e.g., putting a 6'0" PG at Center)
  const heightBounds = IDEAL_HEIGHT_INCHES[targetSlot];
  let heightPenalty = 0;
  if (player.heightInches < heightBounds.min) {
    const inchesShort = heightBounds.min - player.heightInches;
    // Moving a short guard to PF/C hurts severely inside
    const multiplier = targetSlot === "C" || targetSlot === "PF" ? 2.5 : 1.0;
    heightPenalty = Math.round(inchesShort * multiplier);
  }

  if (hasPositionalGuruBadge) {
    heightPenalty = Math.floor(heightPenalty * 0.5);
  }

  const effectiveOvr = Math.max(
    25,
    Math.min(99, Math.round(weightedSum + archetypeBonus - heightPenalty)),
  );
  const delta = effectiveOvr - player.ratings.ovr;

  let fitLabel: "Natural" | "Seamless" | "Playable" | "Mismatch" = "Playable";
  if (player.naturalPos === targetSlot) fitLabel = "Natural";
  else if (delta >= -2) fitLabel = "Seamless";
  else if (delta <= -7) fitLabel = "Mismatch";

  return { effectiveOvr, delta, fitLabel };
}

export interface ArchetypeTendencies {
  driveWeight: number;
  midWeight: number;
  threePtWeight: number;
  passWeight: number;
  stealAggression: number;
  crashGlassBonus: number;
}

export const ARCHETYPE_TENDENCIES: Record<
  PlayerArchetype,
  ArchetypeTendencies
> = {
  "Floor General": {
    driveWeight: 0.25,
    midWeight: 0.2,
    threePtWeight: 0.25,
    passWeight: 0.5,
    stealAggression: 1.0,
    crashGlassBonus: 0.8,
  },
  "Drive PG": {
    driveWeight: 0.55,
    midWeight: 0.2,
    threePtWeight: 0.15,
    passWeight: 0.25,
    stealAggression: 1.1,
    crashGlassBonus: 1.0,
  },
  "3&D Guard": {
    driveWeight: 0.15,
    midWeight: 0.15,
    threePtWeight: 0.55,
    passWeight: 0.2,
    stealAggression: 1.35,
    crashGlassBonus: 0.9,
  },
  "Combo Scorer": {
    driveWeight: 0.35,
    midWeight: 0.3,
    threePtWeight: 0.35,
    passWeight: 0.2,
    stealAggression: 1.0,
    crashGlassBonus: 0.9,
  },
  "Perimeter Sniper": {
    driveWeight: 0.1,
    midWeight: 0.2,
    threePtWeight: 0.65,
    passWeight: 0.15,
    stealAggression: 0.9,
    crashGlassBonus: 0.8,
  },
  "Mid-Range Threat": {
    driveWeight: 0.25,
    midWeight: 0.5,
    threePtWeight: 0.25,
    passWeight: 0.2,
    stealAggression: 1.0,
    crashGlassBonus: 1.0,
  },
  "Point Forward": {
    driveWeight: 0.35,
    midWeight: 0.25,
    threePtWeight: 0.25,
    passWeight: 0.45,
    stealAggression: 1.05,
    crashGlassBonus: 1.1,
  },
  "3&D Wing": {
    driveWeight: 0.2,
    midWeight: 0.15,
    threePtWeight: 0.55,
    passWeight: 0.18,
    stealAggression: 1.3,
    crashGlassBonus: 1.05,
  },
  "Up-Tempo Slasher": {
    driveWeight: 0.6,
    midWeight: 0.2,
    threePtWeight: 0.15,
    passWeight: 0.2,
    stealAggression: 1.15,
    crashGlassBonus: 1.15,
  },
  "Lockdown Defender": {
    driveWeight: 0.3,
    midWeight: 0.2,
    threePtWeight: 0.3,
    passWeight: 0.25,
    stealAggression: 1.45,
    crashGlassBonus: 1.2,
  },
  "High-Post Hub": {
    driveWeight: 0.35,
    midWeight: 0.35,
    threePtWeight: 0.15,
    passWeight: 0.45,
    stealAggression: 0.95,
    crashGlassBonus: 1.2,
  },
  "Stretch Big": {
    driveWeight: 0.2,
    midWeight: 0.2,
    threePtWeight: 0.5,
    passWeight: 0.2,
    stealAggression: 0.85,
    crashGlassBonus: 1.1,
  },
  "Rim Runner": {
    driveWeight: 0.75,
    midWeight: 0.1,
    threePtWeight: 0.02,
    passWeight: 0.15,
    stealAggression: 0.9,
    crashGlassBonus: 1.4,
  },
  "Back-to-Basket Post": {
    driveWeight: 0.7,
    midWeight: 0.25,
    threePtWeight: 0.02,
    passWeight: 0.22,
    stealAggression: 0.8,
    crashGlassBonus: 1.35,
  },
};

export interface PositionalModifiers {
  insDelta: number;
  threePtDelta: number;
  hdlDelta: number;
  rebDelta: number;
  perDDelta: number;
  intDDelta: number;
  warning?: string;
}

const SLOT_INDEX: Record<Position, number> = {
  PG: 1,
  SG: 2,
  SF: 3,
  PF: 4,
  C: 5,
};
const IDEAL_HEIGHT: Record<Position, number> = {
  PG: 73, // 6'1"
  SG: 76, // 6'4"
  SF: 79, // 6'7"
  PF: 81, // 6'9"
  C: 83, // 6'11"
};

export function getPositionalModifiers(
  player: Player,
  slot: Position,
): PositionalModifiers {
  const mods: PositionalModifiers = {
    insDelta: 0,
    threePtDelta: 0,
    hdlDelta: 0,
    rebDelta: 0,
    perDDelta: 0,
    intDDelta: 0,
  };

  const diff = Math.abs(SLOT_INDEX[player.naturalPos] - SLOT_INDEX[slot]);
  if (diff === 0) return mods;

  const heightGap = IDEAL_HEIGHT[slot] - player.heightInches; // Positive = undersized

  // Playing UP in size (e.g., PG at SG, or PG at C)
  if (SLOT_INDEX[slot] > SLOT_INDEX[player.naturalPos]) {
    // PG sliding to SG: almost no penalty if they can shoot
    if (player.naturalPos === "PG" && slot === "SG") {
      if (player.ratings.threePt < 70) {
        mods.threePtDelta = -4;
        mods.perDDelta = -3;
        mods.warning = "Slight SG fit hit (low 3PT)";
      }
      return mods;
    }

    // Undersized frontcourt penalty (e.g., 5'10" PG at PF/C)
    if (slot === "PF" || slot === "C") {
      const sizePenalty = Math.max(0, heightGap) * 3.5;
      mods.intDDelta = -Math.round(sizePenalty + diff * 4);
      mods.rebDelta = -Math.round(sizePenalty + diff * 3.5);
      mods.insDelta = -Math.round(sizePenalty * 0.7 + diff * 2);
      if (heightGap >= 6) {
        mods.warning = `Severely undersized at ${slot} (${Math.floor(player.heightInches / 12)}'${player.heightInches % 12}")`;
      } else {
        mods.warning = `Undersized at ${slot}`;
      }
    } else {
      mods.perDDelta = -diff * 3;
      mods.rebDelta = -diff * 2;
      mods.warning = `Out of position (${player.naturalPos} at ${slot})`;
    }
  } else {
    // Playing DOWN in size (e.g., C at PG/SG)
    if (slot === "PG" || slot === "SG") {
      const hdlGap = Math.max(0, 72 - player.ratings.hdl);
      mods.hdlDelta = -Math.round(diff * 5 + hdlGap * 0.4);
      mods.perDDelta = -Math.round(diff * 6);
      mods.warning = `Slow feet / ball-handling risk at ${slot}`;
    } else {
      mods.perDDelta = -diff * 3;
      mods.hdlDelta = -diff * 2;
    }
  }

  return mods;
}
