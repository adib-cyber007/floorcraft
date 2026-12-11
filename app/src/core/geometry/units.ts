import type { UnitSystem } from '../schema/types';

const METERS_TO_FEET = 3.280839895;
const SQM_TO_SQFT = 10.7639104167;

export function formatLength(meters: number, units: UnitSystem, compact = false): string {
  if (!Number.isFinite(meters)) return '0';
  if (units === 'metric') {
    if (Math.abs(meters) < 1 && !compact) {
      return `${Math.round(meters * 100)} cm`;
    }
    return `${meters.toFixed(2)} m`;
  }
  const totalInches = Math.round(Math.abs(meters) * METERS_TO_FEET * 12);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  const sign = meters < 0 ? '-' : '';
  if (feet === 0) return `${sign}${inches}"`;
  return inches === 0 ? `${sign}${feet}'` : `${sign}${feet}' ${inches}"`;
}

export function formatArea(sqMeters: number, units: UnitSystem): string {
  if (!Number.isFinite(sqMeters) || sqMeters < 0.01) {
    return units === 'metric' ? '0.0 m²' : '0 sq ft';
  }
  if (units === 'metric') {
    return `${sqMeters.toFixed(1)} m²`;
  }
  return `${Math.round(sqMeters * SQM_TO_SQFT)} sq ft`;
}

export function metersToDisplayNumber(meters: number, units: UnitSystem): number {
  return units === 'metric'
    ? Number(meters.toFixed(3))
    : Number((meters * METERS_TO_FEET).toFixed(3));
}

export function displayNumberToMeters(val: number, units: UnitSystem): number {
  if (!Number.isFinite(val)) return 0;
  return units === 'metric' ? val : val / METERS_TO_FEET;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function unitSuffix(units: UnitSystem): string {
  return units === 'metric' ? 'm' : 'ft';
}
