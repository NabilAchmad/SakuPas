export interface LocationExpenseEstimate {
  cityLabel: string;
  tierLabel: string;
  dailyEstimate: number;
  foodEstimate: number;
  transportEstimate: number;
  otherEstimate: number;
}

const TIER_1_KEYWORDS = ['jakarta', 'tangerang', 'bekasi', 'depok', 'bogor', 'jabodetabek'];
const TIER_2_KEYWORDS = [
  'surabaya',
  'bandung',
  'denpasar',
  'badung',
  'bali',
  'medan',
  'semarang',
  'makassar',
  'batam',
  'balikpapan',
];
const TIER_3_KEYWORDS = [
  'yogyakarta',
  'jogja',
  'sleman',
  'bantul',
  'malang',
  'solo',
  'surakarta',
  'palembang',
  'bandar lampung',
  'padang',
  'pekanbaru',
  'banjarmasin',
  'manado',
];

/**
 * Estimates typical daily personal living expenses (food, transport, small daily needs)
 * based on Indonesian city/region detected via live GPS reverse geocoding.
 */
export function estimateDailyExpenseByLocation(
  city?: string | null,
  subregion?: string | null,
  region?: string | null
): LocationExpenseEstimate {
  const combined = `${city ?? ''} ${subregion ?? ''} ${region ?? ''}`.toLowerCase();
  const displayCity = city || subregion || region || 'Lokasi Terdeteksi';

  if (TIER_1_KEYWORDS.some((k) => combined.includes(k))) {
    return {
      cityLabel: displayCity,
      tierLabel: 'Jabodetabek',
      dailyEstimate: 85000,
      foodEstimate: 50000,
      transportEstimate: 25000,
      otherEstimate: 10000,
    };
  }

  if (TIER_2_KEYWORDS.some((k) => combined.includes(k))) {
    return {
      cityLabel: displayCity,
      tierLabel: 'Kota Besar',
      dailyEstimate: 65000,
      foodEstimate: 40000,
      transportEstimate: 17000,
      otherEstimate: 8000,
    };
  }

  if (TIER_3_KEYWORDS.some((k) => combined.includes(k))) {
    return {
      cityLabel: displayCity,
      tierLabel: 'Kota Menengah',
      dailyEstimate: 50000,
      foodEstimate: 30000,
      transportEstimate: 12000,
      otherEstimate: 8000,
    };
  }

  return {
    cityLabel: displayCity,
    tierLabel: 'Wilayah Umum',
    dailyEstimate: 45000,
    foodEstimate: 28000,
    transportEstimate: 10000,
    otherEstimate: 7000,
  };
}
