/**
 * Central world constants, landmark coordinates, Kaal (time-of-day) phases,
 * and Sanskrit mantra syllable definitions for Tapovan.
 */

export const WORLD_RADIUS = 175;
export const TERRAIN_SIZE = 380;
export const TERRAIN_SEGMENTS = 192;

export const TEMPLE_GROUND_Y = 2.0;
export const JAGATI_TOP_Y = 2.6;
export const WATER_LEVEL = 0.45;

export const LANDMARKS = {
  templeCenter: { x: 0, z: 0 },
  garbhagriha: { x: 0, z: -6.8 },
  lingam: { x: 0, y: JAGATI_TOP_Y, z: -6.8 },
  ghanta: { x: 0, y: JAGATI_TOP_Y + 3.45, z: 2.6 },
  nandi: { x: 0, y: JAGATI_TOP_Y, z: 7.2 },
  playerSpawn: { x: 0, z: 22.0 },
  kundCenter: { x: 34, z: -18, radius: 13.5 },
  ghatSpot: { x: 21.4, z: -17.0 },
  waterfall: { x: 45.5, z: -27.5, topY: 11.2 },
  banyanGrove: { x: -28, z: 18 },
  hilltopShrine: { x: -40, z: -34 }
};

export const KAAL_PHASES = [
  { name: 'Brahma Muhurta', sanskrit: 'ब्राह्ममुहूर्त', start: 4.2, end: 6.0, skyMood: 'dawn' },
  { name: 'Pratah (Morning)', sanskrit: 'प्रातःकाल', start: 6.0, end: 10.5, skyMood: 'morning' },
  { name: 'Madhyahna (Midday)', sanskrit: 'मध्याह्न', start: 10.5, end: 16.0, skyMood: 'day' },
  { name: 'Pradosha (Sacred Dusk)', sanskrit: 'प्रदोषकाल', start: 16.0, end: 19.2, skyMood: 'dusk' },
  { name: 'Shivaratri (Night)', sanskrit: 'निशीथ रात्रि', start: 19.2, end: 24.0, skyMood: 'night' },
  { name: 'Shivaratri (Night)', sanskrit: 'निशीथ रात्रि', start: 0.0, end: 4.2, skyMood: 'night' }
];

export const MANTRAS = {
  panchakshari: {
    id: 'panchakshari',
    title: 'Shiva Panchakshari',
    devanagari: ['ॐ', 'न', 'मः', 'शि', 'वा', 'य'],
    iast: ['Oṃ', 'Na', 'maḥ', 'Śi', 'vā', 'ya'],
    meaning: 'I bow with reverence to Shiva, the auspicious inner Self.',
    chantDuration: 2.4
  },
  pranava: {
    id: 'pranava',
    title: 'Pranava (Om)',
    devanagari: ['ॐ'],
    iast: ['Oṃ'],
    meaning: 'The primordial sacred vibration uniting breath and cosmos.',
    chantDuration: 3.2
  },
  mahamrityunjaya: {
    id: 'mahamrityunjaya',
    title: 'Mahamrityunjaya Mantra',
    devanagari: [
      'ॐ', 'त्र्यम्बकं', 'यजामहे', 'सुगन्धिं', 'पुष्टिवर्धनम्',
      'उर्वारुकमिव', 'बन्धनान्', 'मृत्योर्मुक्षीय', 'मामृतात्'
    ],
    iast: [
      'Oṃ', 'Tryambakaṃ', 'Yajāmahe', 'Sugandhiṃ', 'Puṣṭivardhanam',
      'Urvārukamiva', 'Bandhanān', 'Mṛtyormukṣīya', 'Māmṛtāt'
    ],
    meaning: 'We meditate on the Three-Eyed One who nourishes all beings and grants liberation.',
    chantDuration: 5.5
  }
};

export const PUJA_STEPS = [
  { id: 'snana', title: 'Snana & Fill Kamandalu', detail: 'Purify at the Kund Ghat (east forest pond)' },
  { id: 'gather', title: 'Gather Bilva & Pushpa', detail: 'Collect Bilva leaves and forest flowers' },
  { id: 'ghanta', title: 'Ring Ghanta & Nandi Darshan', detail: 'Sound the brass bell & bow to Nandi' },
  { id: 'abhishekam', title: 'Jalabhishekam', detail: 'Pour sacred water gently over the Shiva Lingam' },
  { id: 'archana', title: 'Panchopachara & Aarti', detail: 'Offer Bilva, Vibhuti, Dhoop, Diya & circular Aarti' },
  { id: 'japa', title: 'Rudraksha Japa', detail: 'Chant Om Namah Shivaya at the sanctum' },
  { id: 'dhyana', title: 'Pranayama Dhyana', detail: 'Meditate in Padmasana (press M anywhere serene)' }
];

/**
 * Resolves the current Vedic Kaal (time-of-day phase) for an hour in [0, 24).
 * @param {number} hour
 * @returns {{ name: string, sanskrit: string, skyMood: string }}
 */
export function getKaalForHour(hour) {
  const h = ((hour % 24) + 24) % 24;
  for (const phase of KAAL_PHASES) {
    if (h >= phase.start && h < phase.end) {
      return phase;
    }
  }
  return KAAL_PHASES[0];
}

