import { MAX_LENGTH_CM, MAX_LENGTH_PLUS_GIRTH_CM, MAX_WEIGHT_KG, WEIGHT_TIERS, WeightTier } from '../config/shippingRules';

export interface ParcelItem {
  name: string;
  weightKg: number;
}

export interface PackedParcel {
  parcelNumber: number;
  items: ParcelItem[];
  totalWeight: number;
  tier: string;
}

export interface ValidationResult {
  lengthValid: boolean;
  lengthPlusGirthValid: boolean;
  weightValid: boolean;
  isValid: boolean;
  notes: string[];
}

export function calcGirth(widthCm: number, heightCm: number): number {
  return 2 * (widthCm + heightCm);
}

export function calcLengthPlusGirth(lengthCm: number, widthCm: number, heightCm: number): number {
  const girth = calcGirth(widthCm, heightCm);
  return lengthCm + girth;
}

export function validateDims(
  lengthCm: number,
  widthCm: number,
  heightCm: number
): ValidationResult {
  const lengthValid = lengthCm <= MAX_LENGTH_CM;
  const lpg = calcLengthPlusGirth(lengthCm, widthCm, heightCm);
  const lengthPlusGirthValid = lpg <= MAX_LENGTH_PLUS_GIRTH_CM;

  const notes: string[] = [];

  if (!lengthValid) {
    notes.push(`Length exceeds maximum of ${MAX_LENGTH_CM} cm`);
  }

  if (!lengthPlusGirthValid) {
    notes.push(`Length + Girth (${lpg.toFixed(1)} cm) exceeds maximum of ${MAX_LENGTH_PLUS_GIRTH_CM} cm`);
  }

  if (lengthValid && lengthPlusGirthValid) {
    if (lengthCm > 61 || widthCm > 46 || heightCm > 46) {
      notes.push('Routes as Large Parcel via Parcelforce under RM48 umbrella (exceeds Royal Mail Medium limits but within Whatnot limits)');
    }
  }

  return {
    lengthValid,
    lengthPlusGirthValid,
    weightValid: true,
    isValid: lengthValid && lengthPlusGirthValid,
    notes
  };
}

export function validateWeight(weightKg: number): { valid: boolean; notes: string[] } {
  const valid = weightKg <= MAX_WEIGHT_KG;
  const notes: string[] = [];

  if (!valid) {
    notes.push(`Weight exceeds maximum of ${MAX_WEIGHT_KG} kg`);
  }

  return { valid, notes };
}

export function getWeightTier(weightKg: number): WeightTier | null {
  for (const tier of WEIGHT_TIERS) {
    if (weightKg > tier.min && weightKg <= tier.max) {
      return tier;
    }
  }
  if (weightKg === 0) {
    return WEIGHT_TIERS[0];
  }
  return null;
}

export function packIntoParcels(items: ParcelItem[], maxPerParcelKg: number = MAX_WEIGHT_KG): PackedParcel[] {
  const parcels: PackedParcel[] = [];
  let currentParcel: ParcelItem[] = [];
  let currentWeight = 0;

  const sortedItems = [...items].sort((a, b) => b.weightKg - a.weightKg);

  for (const item of sortedItems) {
    if (item.weightKg > maxPerParcelKg) {
      parcels.push({
        parcelNumber: parcels.length + 1,
        items: [item],
        totalWeight: item.weightKg,
        tier: 'OVERWEIGHT'
      });
      continue;
    }

    if (currentWeight + item.weightKg <= maxPerParcelKg) {
      currentParcel.push(item);
      currentWeight += item.weightKg;
    } else {
      if (currentParcel.length > 0) {
        const tier = getWeightTier(currentWeight);
        parcels.push({
          parcelNumber: parcels.length + 1,
          items: [...currentParcel],
          totalWeight: currentWeight,
          tier: tier?.id || 'UNKNOWN'
        });
      }
      currentParcel = [item];
      currentWeight = item.weightKg;
    }
  }

  if (currentParcel.length > 0) {
    const tier = getWeightTier(currentWeight);
    parcels.push({
      parcelNumber: parcels.length + 1,
      items: [...currentParcel],
      totalWeight: currentWeight,
      tier: tier?.id || 'UNKNOWN'
    });
  }

  return parcels;
}

export function cmToInches(cm: number): number {
  return cm / 2.54;
}

export function inchesToCm(inches: number): number {
  return inches * 2.54;
}

export function kgToLbs(kg: number): number {
  return kg * 2.20462;
}

export function lbsToKg(lbs: number): number {
  return lbs / 2.20462;
}
