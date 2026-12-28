import { LOCALES, LOCALE_CODES, LOCALE_NAMES, RTL_LOCALES, isRtl, translate } from '../src/i18n/i18n';

describe('locale data', () => {
  test('all 17 locales are bundled with the same key count', () => {
    expect(LOCALE_CODES).toHaveLength(17);
    const enKeys = Object.keys(LOCALES['en']!).length;
    expect(enKeys).toBeGreaterThan(1000);
    for (const code of LOCALE_CODES) {
      expect(Object.keys(LOCALES[code]!).length).toBe(enKeys);
    }
  });

  test('every locale has a display name; ar/fa are RTL', () => {
    for (const code of LOCALE_CODES) expect(LOCALE_NAMES[code]).toBeTruthy();
    expect(RTL_LOCALES.has('ar')).toBe(true);
    expect(isRtl('fa')).toBe(true);
    expect(isRtl('en')).toBe(false);
  });
});

describe('translate', () => {
  test('returns the locale string, with per-locale differences', () => {
    expect(translate('en', 'theme')).toBe('Theme');
    expect(translate('es', 'theme')).toBe('Tema');
    expect(translate('es', 'languageLabel')).toBe('Idioma');
  });

  test('falls back to English for an unknown locale, and to the key for an unknown key', () => {
    expect(translate('xx', 'theme')).toBe('Theme');
    expect(translate('en', 'no_such_key_12345')).toBe('no_such_key_12345');
  });

  test('interpolates {placeholders}', () => {
    expect(translate('en', 'version', { v: '2.0.0' })).toBe('Version 2.0.0');
  });

  test('handles ICU plural (=1 vs other) with nested placeholders', () => {
    // daysUnit: {n, plural, =1{day} other{days}}
    expect(translate('en', 'daysUnit', { n: 1 })).toBe('day');
    expect(translate('en', 'daysUnit', { n: 3 })).toBe('days');
    // noteCount: {n, plural, =0{No notes} =1{1 note} other{{n} notes}}
    expect(translate('en', 'noteCount', { n: 0 })).toBe('No notes');
    expect(translate('en', 'noteCount', { n: 1 })).toBe('1 note');
    expect(translate('en', 'noteCount', { n: 5 })).toBe('5 notes');
  });
});

describe('wired-key English values (output must not drift)', () => {
  // Every key wired into a screen must keep returning the exact English string it
  // replaced, so switching nothing / staying in English changes no visible output.
  const WIRED: Record<string, string> = {
    // Tool screen (ToolDetailScreen), wired this round.
    weightLifted: 'WEIGHT LIFTED',
    repsPerformed: 'REPS PERFORMED',
    rmPercent: 'PERCENTAGE',
    heightLabel: 'HEIGHT',
    weightLabel: 'WEIGHT',
    ageLabel: 'AGE',
    activityLabel: 'ACTIVITY',
    neck: 'NECK',
    waist: 'WAIST',
    hip: 'HIP (for women)',
    ffmiBodyFat: 'BODY FAT',
    targetWeight: 'TARGET WEIGHT',
    barWeight: 'BAR WEIGHT',
    workingWeight: 'WORKING WEIGHT',
    rpeEffortLabel: 'Effort (RPE)',
    bodyweight: 'BODYWEIGHT',
    dotsSquat: 'SQUAT',
    dotsBench: 'BENCH PRESS',
    dotsDeadlift: 'DEADLIFT',
    dotsBestLifts: 'Your best lifts',
    // The level names Dart shows as the result hint. RN used to hardcode a
    // different ladder ("Novice", "Superior"); these are Flutter's own.
    dotsLevel0: 'Beginner',
    dotsLevel1: 'Intermediate',
    dotsLevel2: 'Advanced',
    dotsLevel3: 'Very advanced',
    dotsLevel4: 'Elite',
    ffmiLevel0: 'Below average',
    ffmiLevel4: 'Exceptional',
    // Smaller screens, wired this round.
    places: 'MY PLACES',
    placesHint: 'Say what you have in each place and the library only shows what you can actually do there.',
    placeAll: 'Anywhere',
    journal: 'JOURNAL',
    tools: 'TOOLS',
    about: 'ABOUT',
    timeline: 'TIMELINE',
    settings: 'SETTINGS',
    done: 'DONE',
    weeklyGoal: 'WEEKLY GOAL',
    finishSession: 'FINISH SESSION',
    sourceCode: 'SOURCE CODE',
    pasteAction: 'Paste',
    noteKindNote: 'Note',
    noteKindPlan: 'Plan',
    noteKindDone: 'Win',
    noteKindPain: 'Niggle',
    today: 'TODAY',
    levelFilter: 'LEVEL',
    streakCaps: 'STREAK',
    volume: 'VOLUME',
    goal: 'GOAL',
    routines: 'ROUTINES',
    exercisesCaps: 'EXERCISES',
    searchExercises: 'Search exercises',
    noExercisesMatch: 'No exercises match',
    thisWeek: 'THIS WEEK',
    setsCaps: 'SETS',
    progressTitle: 'Progress',
    personalRecords: 'PERSONAL RECORDS',
    weeklyPlan: 'WEEKLY PLAN',
    yourRoutines: 'YOUR ROUTINES',
    buildSession: 'BUILD YOUR SESSION',
    chooseFocus: 'CHOOSE YOUR FOCUS',
    continueBtn: 'CONTINUE',
    cancel: 'Cancel',
    discard: 'Discard',
    elapsedCaps: 'ELAPSED',
    repsCol: 'REPS',
    skip2: 'Skip',
    save: 'SAVE',
    history: 'HISTORY',
    measureNoneYet: 'Not logged yet',
    profile: 'Profile',
    awardsTitle: 'Medals',
    awardsEarned: 'Earned',
    editEntry: 'Edit',
    notifPhotoChannel: 'Progress photos',
    aboutGymmane: 'About GymMane',
    addNote: 'ADD NOTE',
    noteEmptyTitle: 'Nothing written down yet',
    theme: 'Theme',
    themeAuto: 'Auto',
    darkTheme: 'Dark',
    lightTheme: 'Light',
    amoledTheme: 'AMOLED black',
    weekStartSetting: 'Week starts on',
    languageLabel: 'Language',
    home: 'HOME',
    progress: 'PROGRESS',
    exercises: 'EXERCISES',
    // detail screens (second wiring pass)
    howTo: 'HOW TO',
    personalRecord: 'PERSONAL RECORD',
    delete: 'Delete',
    schedule: 'SCHEDULE',
    startWorkout: 'START WORKOUT',
    routineName: 'Routine name',
    editNote: 'Edit note',
    newNote: 'New note',
    noteGeneral: 'No exercise',
    noteExerciseLabel: 'EXERCISE',
    noteTextLabel: 'NOTE',
    noteKindLabel: 'TYPE',
    notePlaceholder: 'Cues, setup, how it felt…',
    actActive: 'Active',
    male: 'Male',
    female: 'Female',
    equipOther: 'Other',
    equipBodyweight: 'Bodyweight',
    measures: 'MEASUREMENTS',
    copyForAi: 'Copy for the AI',
    showFormat: 'See the format',
    importAction: 'Import',
    aiRoutine: 'Routine with AI',
    aiPasteHint: "Paste the AI's answer here",
    freeForever: 'Free forever',
    fullyOffline: 'Cloud sync & private photos',
    yoursToTake: 'Your data is yours',
    mathInside: 'Honest maths',
    calculatorsInside: '10 calculators',
    aboutBlurb: 'Built by lifters, for lifters.',
    welcomeStart: 'GET STARTED',
    editProfile: 'Edit profile',
    restTimer: 'Rest timer',
    weightStepSetting: 'Weight step',
  };

  for (const [key, expected] of Object.entries(WIRED)) {
    test(`${key} === ${JSON.stringify(expected)}`, () => {
      expect(translate('en', key)).toBe(expected);
    });
  }

  test('placeholder-bearing wired keys render their English form', () => {
    expect(translate('en', 'version', { v: '1.4.0' })).toBe('Version 1.4.0');
    expect(translate('en', 'exercisesInside', { n: 448 })).toBe('448 exercises');
  });
});
