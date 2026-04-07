export const MAX_LENGTH_CM = 120;
export const MAX_LENGTH_PLUS_GIRTH_CM = 245;
export const MAX_WEIGHT_KG = 15;

export interface WeightTier {
  id: string;
  min: number;
  max: number;
  description: string;
}

export const WEIGHT_TIERS: WeightTier[] = [
  { id: 'A', min: 0, max: 2, description: '0-2 kg (LL/Small/Medium pricing zone)' },
  { id: 'B', min: 2, max: 5, description: '2-5 kg (Large Parcel Tier 1)' },
  { id: 'C', min: 5, max: 10, description: '5-10 kg (Large Parcel Tier 2)' },
  { id: 'D', min: 10, max: 15, description: '10-15 kg (Large Parcel Tier 3)' }
];

export interface ParcelPreset {
  name: string;
  length: number;
  width: number;
  height: number;
  weight: number;
}

export const PRESETS: ParcelPreset[] = [
  { name: 'Large Letter', length: 35.3, width: 25, height: 2.5, weight: 0.25 },
  { name: 'Small Parcel', length: 45, width: 35, height: 16, weight: 1.5 },
  { name: 'Medium Parcel', length: 61, width: 46, height: 46, weight: 4.0 },
  { name: 'Long Box Example', length: 89, width: 40, height: 15, weight: 5.0 }
];
