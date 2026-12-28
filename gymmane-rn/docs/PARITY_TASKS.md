# Flutter → React Native: full parity task list

Goal: the RN app matches the Flutter GymMane app top-to-bottom. Checked items are
done **and verified** (tests + browser, or noted otherwise). Items marked ⛔ need
hardware (device/emulator/Mac) that this environment does not have.

## 0b. The Flutter app now runs here

`flutter build web` works on this machine (Flutter 3.47.7; web/ was already in
the project and /build/ is gitignored, so the source is untouched). The real
app is served on :8732 beside the RN build on :8731, both drivable in the
same browser. This closes the biggest hole in how this port was checked:
until now I read Dart source and inferred, which is how two tasks got marked
done while half-built.

It paid for itself in the first few minutes. None of these could be caught by
the name-based audit, because they are UI, not state API:

- ONBOARDING is barely ported. Flutter has a multi-page flow: the running
  figure, a progress bar and Skip, "WELCOME TO / GymMane", and three feature
  rows with icons. RN has a title and one line of text. Both files exist, so
  nothing flagged it.
- THIS WEEK on Home shows the wrong things. Flutter: volume, sets, PRs, and a
  ring for days trained (0/4). RN: sessions, volume, sets, streak, no ring.
- The award celebration is missing its profile card — Flutter puts your
  avatar, name and @handle under the medal — and a "Save image" action.
- The week strip is a row of circles, filled when trained, outlined for today.

It also settled a schema question I had been guessing at: the document uses
long profile keys (name/sex/age/h/w/act/goal/badge/since) and
shared_preferences on web double-encodes the whole string. RN's serialisation
matches exactly — several of my own test seeds did not, which is why some
fixtures looked broken when the code was right.

## 0c. Screen-by-screen against the running Flutter app — Home done

Both apps served side by side at a phone viewport (Flutter :8732, RN :8731).
Home is now matched; the rest of the screens are not yet compared.

Fixed on Home this round, all of them invisible to the name-based audit:
- THIS WEEK showed the wrong things. Flutter: volume, sets, PRs, and a goal
  ring with days trained. RN had sessions, volume, sets, streak and no ring.
  prsThisWeek / daysDoneThisWeek / goalPct / isDayDone / todayIndex /
  dateForWeekday were all missing and are ported with tests.
- toggleCheckin did not exist. Dart lets you mark a day trained by hand from
  the week strip when there is no session; `checkins` was persisted in RN and
  never read or written.
- The week strip was seven bordered boxes with day numbers. Dart draws one
  rounded strip of weekday letters over 32px circles — ember when done with a
  check, ringed on today, half-faded in the future.
- Section headings were tiny uppercase tertiary labels. Dart's _heading is
  19px in the body colour and de-shouted ("This week", "Activity").
- The hero card ended in a small round play button; Dart ends it with a
  full-width 52px button reading "Start workout" / "Train again".
- The Home heatmap showed 35 days; Dart shows kHeatmapDays ÷ 7 = 12 weeks.

Not yet done on Home: the running-figure watermark and the soft circles
behind the hero card.

ONBOARDING is now ported in full (it was a title and one line). Six pages
behind a swipeable pager, matching onboarding_screen.dart: the welcome with
the runner, "WELCOME TO / GymMane" and the three promises; then name, units,
body, weekly goal and places, each with Dart's "STEP n OF 5" label, 30px
title and reason line. The top bar is six progress segments and Skip; the
bottom is a round back button and the primary action, reading GET STARTED on
the last page. The place rows compute their exercise count from the preset
gear exactly as Dart does (Gym 448, Home 269, Outdoors 168), and finishing
creates each chosen place with that gear and makes the first one active.
One bug caught only by running it: addPlace already seeds Bodyweight, so
toggling the preset's own Bodyweight switched it back off — Home came out
with four pieces of kit instead of five.

Still to compare: Train, Progress, Exercises, Profile, Settings and the
sheets.

### Profile — rebuilt

RN's Profile was a different page from Dart's. Against `profile_screen.dart`:

- **No banner header.** Dart opens with a 176px cover photo, the share and
  settings discs floating on it, and an identity block on its lower edge:
  avatar 76, an "Edit profile" pill, the name at 24/w800 with its verified
  seal in the badge colour, "@handle  ·  weight", then a level chip beside
  "n workouts to level n+1". RN had a plain "Profile" title, a gear, and a
  card holding a 56px avatar, the name and "Level 1".
- **The stat line was wrong.** Dart scrolls five all-time figures - workouts,
  trained (hours, or days past 48h), sets, lifted (switching to tonnes), and
  the streak in days. RN showed four boxed tiles of workouts, volume, streak
  and medals.
- **The nav list does not exist in Dart.** Journal and Tools are Home's
  folder row, Places and About live inside Settings, and Progress photos is
  the Photos heading's own chevron. RN listed all six here, so Journal and
  Tools had two entry points and the page read as a menu.
- **Photos and Your year were missing.** Dart fans four polaroid frames under
  a Photos heading, and closes with a year card: workouts, lifted and months
  trained over a twelve-month bar chart with the current month in ember and
  the best month named underneath.
- `sessionsToNextLevel`, `liftedSpanOf`, `sessionsByMonth`, `volumeThisYearKg`
  and `bestMonthThisYear` had no RN counterpart and are ported now.

Deliberate differences, both already-recorded limits rather than new ones:
the header scrolls away instead of pinning and collapsing into Dart's compact
name row, and every photo frame is the empty one, since the images need the
native media store (F6).

### The last unblocked queues — places, medals, the AI plan and RPE

- **The Places screen could not do most of what Dart's does.** The three
  presets (Gym / Home / Outdoors) only existed inside the onboarding screen,
  so a place made later started empty; `addPresetPlace` is now in the store
  and the empty state offers all three, as Dart's does. A place never said
  what it could reach - `placeExerciseCount` is ported and the card now reads
  "You're here · 269 exercises here", which the gear chips move live. Places
  could not be renamed at all, deleting one had no confirmation, and the gear
  chips printed raw catalog ids (`Bodyweight`) instead of the localised
  labels, with Bodyweight tappable when Dart locks it on. The plate row was
  always shown; Dart only offers it once the place has a barbell. The screen
  also had a hardcoded English "Add a place (e.g. Home, PureGym)" field where
  Dart has a ghost "+ New place" row and a prompt.
- **`askText` had no RN counterpart.** Dart uses one shared prompt in six
  places; RN re-rolled a Modal each time or simply had no way to rename.
  `AskTextSheet` is now in the kit, trimming the answer and treating an empty
  one as a cancel, as Dart does.
- **`alternativesHere` was missing entirely.** When an exercise needs kit the
  active place has not got, Dart shows a warn-bordered card - "No barbell at
  Garage" - and up to three same-muscle swaps you could actually load,
  favourites first, then bodyweight. RN showed nothing. Porting it also
  turned up two faults in the "similar" rail it shares: the subtitle printed
  the raw equipment id and a difficulty Dart does not show, and the row had
  no chevron.
- **`toggleGamification` was a plain flag flip.** Turning medals off left
  `awardsSeen` and the pending queue alone, so turning them back on replayed
  every old win. Dart sweeps both. A test caught this.
- **`unseenAwards` was never ported**, so the medal rail had no "not looked
  at yet" dot. The Medals screen itself was a flat grid under a hardcoded
  English "1 of 20 earned"; Dart splits it into Earned and Locked, each with
  its own count, and each card carries the day you won it.
- **"Routine with AI" sent a generic English prompt.** This is the one that
  mattered most: Dart's `planRequestText` carries who you are, how often you
  train, your five best recent sets, the exact JSON template the importer
  reads, and *every exercise your library can do at the place you are
  training* - 448 lines at a gym, 168 outdoors. RN copied twenty lines of
  hardcoded English with no exercise list at all, so nothing the assistant
  replied could be guaranteed to exist. `planSummaryText` was missing too.
  The screen also decided whether the import had worked by testing whether
  the result message started with the English word "Imported".
- **The RPE calculator never answered its own question.** Dart asks for a set
  you just did *and* what you want to do, and gives you the weight for it.
  RN stopped at the estimated 1RM; `rpeTargetLoad` was sitting in
  `calculators.ts` with nothing calling it.
- **`platePairs` was inlined** in the plate sheet; it is now a real helper
  beside the other place functions, with its 0.05 kg matching rule in one
  place.
- The progress-photo screen was listing the timeline's photo entries under
  the wrong title key, with the entry count, the weight fallback, the pose
  names and a platform note all in hardcoded English, and no confirmation on
  delete. Dart's row also carries a day number counting from your first
  entry, which RN did not show.

The parity budget in `tests/parity.test.ts` is now **0**: every one of the
143 Flutter state members a screen uses is either ported, mapped to its RN
name, or allowlisted in `scripts/parity-map.json` with the reason it is not.
What stays unported is honestly recorded there and is all one of three
things: the timeline's compare view, poses and intervals (C9, every part of
it hangs off photo capture, F6); the five home-screen widgets (F8); and the
Settings rows that read the OS - the alarm permission, the system
brightness, the profile banner and the background photo.

### Routines — the weekly plan could not be set

- **The weekly plan was read-only.** Dart's Routines screen is seven rows in
  a card, each tapped to pick what that day runs, with today's name in ember.
  RN drew seven small chips with no tap at all, so `assignRoutineToDay` had
  no counterpart and the plan could only be changed by editing a routine's
  own schedule strip.
- **`togglePlanDay` ignored multi-plan.** `planExtras` and `multiPlan` were
  in the blob and `planIdsOn` read them, but the toggle only ever replaced
  the day's main routine, so a day could never hold two. Dart promotes the
  first extra when the main one is dropped, and takes a routine back out of
  the extras when it is tapped again. A test caught this.
- **Folders could not be renamed, ungrouped or deleted** - `renameGroup` and
  `deleteGroup` were missing, and deleting a group has to take its routines
  off the week as well as out of the list.
- The screen's own order was wrong: Dart ends with the white "New routine"
  button over three ghost rows, where RN had the ghost rows above "Your
  routines" and only a "New" text link in the header, and the title shouted
  where Dart's ScreenHeader de-shouts it.

### The muscle map and the smart reminder

- **The muscle map said nothing in 7D or 30D.** Dart's line under the body
  is "Log a session and your body starts lighting up here", "Falling behind:
  …" or "Tap a muscle to see what it got", and tapping a muscle swaps it for
  that muscle's sets and share of target. RN drew the body with the taps
  disabled and no line at all; `neglectedMuscles` was never ported.
- **The smart reminder was dark.** `trainSmart` round-tripped in the blob
  with no way to turn it on and nothing to work the habit out, so the row
  read as a plain fixed time whatever the setting said. `usualWeekdays` (the
  days within 60% of your busiest, once that day has two workouts on it) and
  `usualStartMinute` (the median start, floored to a quarter hour, over the
  last 120 days) are ported, and the row now reads "M W · 18:00" the way
  Dart's does.
- `deleteBodyweight` was missing: a mistyped weigh-in was permanent, and
  dropping the newest one has to move the profile weight back.

Budget in `tests/parity.test.ts` is down from 99 to 44. What is left is
mostly photo work blocked on F6 (the Timeline's compare, poses and intervals,
recorded under C9), the five home-screen widgets (F8), and a handful of
Settings rows that read the OS - the alarm permission, the system brightness,
the profile banner and background photo.

### Manual entry, the level-up prompt and the rest of the session queue

- **Logging a workout for a day gone by did not exist.** `WorkoutSession`
  carried `manual` and `loggedAt` and the blob round-tripped them, but
  nothing set either. Dart opens the start sheet from the Progress day sheet
  with that day, stamps the session at noon, marks it manual, runs no clock
  and skips the countdown, and offers two chips - the start time and the
  duration - each on a ruler. `logDay`, `manualStart`, `manualMinutes`,
  `setManualStart` and `setManualMinutes` are ported, and filing one now
  banks the minutes you set rather than a clock that never ran. Checked end
  to end in the browser: a workout logged for 18 November with a 60-minute
  duration files as `d: 2026-11-18T13:00`, `dur: 3600`, on Dart's own keys.
- **The level-up prompt was dark.** `levelStay`, `levelSeen` and `levelShown`
  were in the blob and `releaseLevel` cleaned them up when a workout was
  deleted, but nothing ever made an offer. `offerLevelUp` and the card are
  in: the step up after two workouts clearing the same target, swapping it
  into the routine it came from, Not now (three weeks) and Keep this one
  (with the undo Dart's toast gives).
- **Saving a changed workout back into its routine** had no counterpart, so
  adding or dropping an exercise mid-workout was lost. `sessionEditedRoutine`
  and `saveSessionIntoRoutine` are ported, with Dart's swap rule - an
  exercise swapped in replaces the one it came from rather than joining it.
  Dart puts this on the finish screen, which means the finished workout has
  to outlive the filing; RN cleared it, so `finishedSession` and
  `finishedEntry` now hold it until the screen is dismissed.
- **Save as a routine had become unreachable** when the session header was
  rebuilt - its only entry point went with the old text-link row. It is on
  the finish screen now, where Dart has it.
- **`insertSet` and `renameSession`** were missing: deleting a set offered no
  undo, and `LoggedSession.name` round-tripped with nothing able to set it.
  Both are in, with Dart's name pill on the finish hero and the day sheet.
- **`nextRoutineToday` / `startNextRoutine` / `resumeLoggedSession`**: a day
  with two routines had no way to roll into the second, and a workout filed
  by mistake could not be picked back up.
- Two layout bugs fell out of checking this in the browser. The day sheet on
  Home and Progress was rendered inside the page's ScrollView, so it laid out
  in the page flow and opened a thousand pixels below the fold rather than
  over the page; both are siblings of the scroller now. And `dismissFinish`
  only cleared the summary, where Dart's `saveAndExit` clears the whole
  workout, its picks and the train step.

### Train — rebuilt

Both steps were missing most of Dart's screen.

- **Step 1 had no Warm-up or Cardio cards**, so `startKindWorkout` - a whole
  way into the app - had no counterpart. It also had no "STEP 1 OF 2"
  kicker, the body map was not in its card, Continue only appeared once a
  muscle was picked (Dart shows it muted), and the header was a Cancel link
  rather than Dart's round close with a centred "Train".
- **Step 2 was a flat list of names.** Dart searches with a reset-picks
  button and a create-exercise button beside the field, filters by the kit
  actually present, says how many it picked for you, and splits the list
  into "Suggested for you" and "More options", each row a card with the
  exercise art and what you did last time, long-pressed for a preview.
- **The picks lived in the screen's own React state**, so nothing outside it
  could seed them. They are in the store now, as Dart's are: `trainKind`,
  `selectedMuscles`, `sessionPicks`, `pickSeed`, with `toggleMuscle`,
  `trainContinue`, `trainBack`, `togglePick`, `toggleResetPicks`,
  `resetDefaultPicks`, `startKindWorkout` and `startFocusWorkout`.
- **Two screen titles were de-shouted that Dart leaves shouting.** Dart
  prints `chooseFocus` and `buildSession` straight from the ARB, in capitals,
  and applies `titleCase` inside `PrimaryButton` instead - which RN had no
  equivalent of, so every primary button printed the ARB's own capitals
  ("CONTINUE" for Dart's "Continue") at 54px instead of 56. `PrimaryButton`
  is in the kit now and the hand-rolled ones are converted.
- Writing that up found another: the note editor saved an empty note, where
  Dart guards on `_canSave` and mutes the button.

### The live session — rebuilt

The screen had the set rows and the timers but almost none of Dart's chrome.

- **No pause and no lock.** Dart's live bar is step-out, a status dot with
  IN PROGRESS / PAUSED, the clock, a fingerprint that locks the screen
  against stray taps, and a pause button that holds both the workout clock
  and the rest timer (putting the rest back where it was on resume). RN had
  Discard and Finish up there instead, and no way to pause at all.
- **No progress strip and no overview.** Dart shows "EXERCISE n OF m" over a
  bar per exercise, coloured by how far through each one is, and tapping it
  opens a sheet listing the workout to jump or reorder. Neither existed, and
  `reorderSessionExercise` was not ported.
- **No exercise art.** Dart shows the demo at the size Settings asks for
  (large 170, small 104, or off) and opens the preview from it. RN showed
  none, and `ExerciseArt` could only draw a square, so it gained Dart's
  fill-the-width shape.
- **The header was the wrong shape**: a centred name between two arrows with
  a row of text links under it, against Dart's left-aligned 26px name, a
  muscle pill and a swap pill.
- **No warm-up ramp.** Dart offers it beside ADD SET - four tenths for ten,
  six for five, eight for three, rounded to the plate step, or one half-rep
  set for bodyweight - and offers to take it away again, keeping any warm-up
  set already ticked. `hasWarmup` / `addWarmupSets` / `removeWarmupSets` and
  `warmupSetsFor` are ported.
- **The set numbers could only be stepped.** Dart taps one to open a wheel;
  RN had the RulerPicker already (Measures uses it) but the session never
  opened it, and `setSessionReps` / `setSessionWeightShown` did not exist.
- The footer's prev / main action / next row and the Drop-exercise |
  Finish-session links were missing too.

Still open in this area, and the largest piece left: manual entry (logging a
workout for a past day through `manualStart` / `manualMinutes`), the level-up
prompts, `saveSessionIntoRoutine`, `insertSet`, `renameSession` and the
`startRoutine` / `startNextRoutine` entry points.

### Three features that were built but unreachable

Working down the audit's queues turned up the same shape of bug three times:
the model, the persistence and even the maths were all ported, and nothing in
the app could get at them.

- **The secondary muscles of an exercise.** `secondaryOverride` loaded and
  saved and `allExercises` applied it, but no screen set it. Dart taps the
  SECONDARY line on an exercise to open a pill sheet, with a reset once the
  catalog's own list has been changed. That found a second bug: RN's
  `cleanSecondary` kept the order the muscles were tapped in, where Dart
  walks `kMuscles`, so the saved list and the chips came out in a different
  order from Flutter's for the same taps.
- **The plate stock and bar of a place.** `GymPlace` carried `plates` and
  `bar`, the blob round-tripped them as `p` and `b`, and the session's plate
  hint read them - but the Places screen only toggled gear, so they could
  never be anything but empty. `setPlaceBar` / `setPlatePairs` /
  `clearPlates` and Dart's sheet are in now.
- **Importing from another app** (above): every parser, no way in.

Two more things the same pass turned up:

- **Places had become unreachable.** Dart puts a link group of its own in
  Settings between Training and Alerts, and a PLACE row in the library's
  filter sheet (Anywhere, a chip per place, then a way through to Places).
  RN had neither; it reached Places from the Profile menu that Dart does not
  have, so taking that menu out cut the only route. Both of Dart's are in.
- The budget in `tests/parity.test.ts` is down from 183 to 129.

### Settings — compared against the source

`flutter build web` builds it, but opening Settings throws
`Unsupported operation: Platform._operatingSystem` and the app dies to a grey
screen: the screen asks `Platform` which OS it is on, which no web build can
answer. So Settings is the one screen the running-app comparison cannot
reach, and it was read against the source instead. The groups and their rows
matched except:

- **"Import from another app" did not exist**, and with it the whole
  third-party import feature. The parsers were all ported and under test -
  Hevy, Strong, Lyfta, Fitbod, FitNotes (a SQLite file), openGym and plain
  CSV - but nothing in the app called them, so a user could not reach any of
  it. The row, Dart's sheet listing the apps it reads, the SQLite / zip / text
  branch and the kg-or-lb prompt are in now.
- **`importParsedSessions` and `importParsedWeights` were never ported.**
  These are the merge itself: matching each name to the catalog (falling back
  to `imp:` ids and a guessed muscle), skipping workouts already in the
  history by date and set shape, keeping one weigh-in per day, and pulling
  the profile weight up to the newest reading. `tests/importApply.test.ts`
  covers them.
- **The Support group held only About GymMane.** Dart has four links out to
  the repo above it - report a bug, request a feature, star on GitHub, buy a
  coffee - with About in a group of its own below. These open in the OS
  browser; they do not make the app itself reach the network.

Still missing, and blocked rather than overlooked: the WIDGETS group, which
Dart shows only on Android and iOS and which pins the five home-screen
widgets (F8).

### Progress — rebuilt

The page had all the right pieces in the wrong order, and two of them were
inventions. Against Dart's `build()`:

- **The block order was wrong.** Dart goes hero row, consistency, totals,
  body map, radar, then the gated blocks. RN went hero row, totals,
  measurements, timeline, consistency.
- **The totals row was made up.** Dart's `_totals` is three all-time tiles -
  sessions, sets, time (hours, or minutes below an hour). RN showed five
  tiles of streak / this week / volume / sets / time, numbers that belong on
  Home.
- **The consistency card had no card.** Dart's `_consistency` holds the heat
  tone picker (the ramp's four swatches and a caret, opening a sheet) and a
  footer with the streak and "n of goal this week". RN had a bare section
  label over the map, and nothing anywhere set `heatTone`, so the setting
  loaded and saved but could not be changed. `setHeatTone` and the sheet are
  in now.
- **`_thisWeek` was missing** - the per-day bar chart of this week's sets.
- **MEASUREMENTS and TIMELINE were plain nav rows, always shown.** Dart shows
  a measurements card carrying the latest reading per tracked part, and only
  once something is tracked; with nothing tracked you reach the screen
  through the checklist. The timeline card stays unconditional here because
  RN's Timeline is the numeric stand-in recorded under C9, not the photo
  screen Dart gates on `shotCount`.
- **StrengthCard was unconditional**, against Dart's `trackedExercises`
  gate, and the weight tile showed only "Add yours" rather than Dart's em
  dash above it, and did nothing when tapped.
- **The title was 28px**, Dart's is 27, and the share circle was 36 with a
  border against Dart's plain 38.
- `volumeChangePct` was never ported, so the volume tile never showed the
  30-day swing badge.

### Home — second pass

A closer look at Home after Exercises, with both apps side by side:

- **The activity map was not in a card.** Dart wraps the Heatmap in
  `SoftCard(radius: 22, padding: fromLTRB(18, 18, 18, 16))`; RN drew the
  squares straight onto the page.
- **The map was not week-aligned.** Dart's `heatmapWeeksFor` fills twelve
  whole weeks and leaves the rest of this week blank (level -1, no square
  drawn), with cell 0 on the week start; RN counted back 84 days from today,
  so the rows started on a different weekday every day and the month labels
  sat in the wrong columns. `heatmapWeeksFor` / `heatmapWeekDate` are ported
  now, and the Heatmap skips negative cells.
- **The squares were a fixed 13px.** Dart's LayoutBuilder divides the width
  it is given between the columns, so the map reaches both edges of its card;
  RN's were hardcoded, leaving a wide gap on the right. The component now
  measures itself and the `cell` prop is only the value used before layout.
- **"This week" had a chevron.** Dart passes `onMore` to `_heading` for
  Routines, Activity and Recommended, but not for This week.
- **Every gutter was 18**, against Dart's `fromLTRB(20, 14, 20, 116)`, and the
  heading gaps were 26/10 rather than 30/14.

### Exercises — done

Checked at 420x880 against :8732. Found and fixed:

- **No quick-filter chips.** Dart's `_quickChips` puts Favourites (with the
  starred count), No kit and Cardio next to the Filters pill, plus Created by
  you once you have a custom exercise and Archived - n once something is
  archived, then a Clear chip. RN had the Filters pill alone.
- **The Filters badge counted the wrong things.** Dart's `_activeFilters`
  counts the active place, muscle, equipment, difficulty and a non-cardio kind.
  RN also counted favourites, no-kit, mine and archived, which now have chips
  of their own, and it never counted the place.
- **The chip row rendered 12px tall on web.** A horizontal ScrollView inside a
  flex column is squeezed flat; it needs its own `flexGrow: 0, flexShrink: 0`
  box, as MedalShelf already does with an explicit height.
- **Title was 24px with letter spacing**, against Dart's `ScreenTitle` at 22
  with none (its `spacing` field is never applied to the style), and the
  subtitle was the exercise count in textTertiary at 12 rather than
  `libraryCount` in textSecondary at 13.
- **Rows were 82px against Dart's 70.** Dart pads `fromLTRB(12, 9, 6, 9)`; RN
  padded 14 vertically with no horizontal inset, so the art sat flush against
  the card edge. The name was 15/w700 against 14.5/w600, and the row carried a
  hairline bottom border on top of the indented divider.
- **Screen padding was 18**, Dart's is 20.

## A. Native build
- [x] A1 Native Android build **works**: `:app:assembleRelease` BUILD SUCCESSFUL.
      Latest: 21 Nov 2026, 3m 31s, 72.1 MB, sha256 bebe4ad9…. Rebuilt after the
      places / medals / AI-plan / RPE round, and all ten new exports
      (`addPresetPlace`, `alternativesHere`, `placeExerciseCount`,
      `toggleGamification`, `unseenAwards`, `planRequestText`,
      `planSummaryText`, `rpeTargetLoad`, `platePairs`, `AskTextSheet`) are
      in the embedded `assets/index.android.bundle`.
      Verified from the APK itself: package `com.gymmane.app.rn` /
      versionCode 5 / versionName 1.4.0, minSdk 24, targetSdk 34, and
      **no INTERNET permission** (only POST_NOTIFICATIONS, READ/WRITE_EXTERNAL_STORAGE,
      RECEIVE_BOOT_COMPLETED, SCHEDULE_EXACT_ALARM, USE_EXACT_ALARM,
      USE_FULL_SCREEN_INTENT, VIBRATE, WAKE_LOCK).
      Build fixes from earlier rounds still stand: `sdk.dir` forward slashes,
      `ndkVersion 26.3.11579264`, Kotlin pinned to 1.9.24 to match the
      `@react-native/gradle-plugin` included build (→ Compose compiler 1.5.14),
      and 4 flaky Maven artifacts seeded into `~/.m2` + `mavenLocal()`.
- [x] A2 **Installs and runs on an emulator.** 21 Nov 2026, API 36
      `google_apis_playstore x86_64`, WHPX. There is no
      `cmdline-tools`/`avdmanager` on this machine, so the AVD was written by
      hand (`~/.android/avd/<name>.ini` + `<name>.avd/config.ini`) and the
      emulator picked it up. `adb install -r` → Success; the app launches in
      ~4.6 s, draws the onboarding screen, and Skip takes it through to Home
      with the week strip, the stats row, the activity heatmap, the nav bar
      and the "First step" award celebration all rendering, with zero fatal
      exceptions. First time this app has been seen running natively.
      Two things this turned up, which nothing on the web build could have:
      1. **`Shimmer` crashed the app on Android.** `src/components/Shimmer.tsx`
         interpolated `translateX` to `'-80%' → '80%'`. react-native-web takes
         a percentage translate; native RN does not, and threw
         `UnexpectedNativeTypeException: Value for translateX cannot be cast
         from String to double` out of `TransformHelper.processTransform` the
         moment a Shimmer was created — i.e. the instant you left onboarding
         for Home. Fixed by measuring the box with `onLayout` and
         interpolating in pixels, which is right on both platforms (`width`
         defaults to `'100%'`, so it cannot be computed from the prop).
      2. **An arm-targeted APK dies at startup on an x86_64 emulator.**
         `gradle.properties` sets `reactNativeArchitectures=arm64-v8a,armeabi-v7a`,
         so libraries compiled from source — `libexpo-modules-core.so` among
         them — exist for those two ABIs only, while prebuilt ones (Hermes,
         fbjni, Fresco) still ship for all four. The APK therefore *looks*
         complete for x86_64 and then throws
         `TypeError: Cannot read property 'EventEmitter' of undefined`,
         because `globalThis.expo` is installed by the library that is not
         there. Build with `-PreactNativeArchitectures=x86_64` to test on an
         emulator, and leave the shipped config alone. A testing trap, not an
         app bug — written up in `docs/RELEASE.md`.
      Also noted: `backdropFilter` (AwardCelebration, NavBar, ParkedPill,
      StartCountdown) is a web-only style. It does not crash — RN ignores
      unknown style props in release — but the blur silently does not happen
      on Android, where Dart uses a real `BackdropFilter`. Recorded under B.
      A caution for anyone repeating this: the emulator wants ~5 GB of live
      disk on top of its ~4.5 GB AVD. Run it out of space and you get
      spurious `Resources$NotFoundException` crashes that look like app bugs.
      Still untested: real hardware, and anything past the Home screen.
- [~] A3 Version matches Flutter exactly (1.4.0 / code 5). The **application
      id deliberately does not**: the RN build is `com.gymmane.app.rn` so it
      installs beside the Flutter app during the migration, where the Flutter
      app is `com.gymmane.app`. (An earlier note in this file claimed the two
      were identical — they are not, and shipping for real means changing it
      *and* signing with the same key as the existing Flutter release.)
      Release signing is now wired to an optional upload key: set
      `GYMMANE_UPLOAD_STORE_FILE` / `_STORE_PASSWORD` / `_KEY_ALIAS` /
      `_KEY_PASSWORD` in `~/.gradle/gradle.properties` and the release uses
      it; unset, it still falls back to the template **debug keystore**, which
      Play will not accept. No key has been generated — that is the owner's
      to make and keep. See `docs/RELEASE.md`.
- [ ] A4 iOS build ⛔ (needs macOS; bundle id placeholder)

## B. Visual identity & motion
- [ ] B-blur **The frosted-glass blur does not happen on Android.**
      `AwardCelebration`, `NavBar`, `ParkedPill` and `StartCountdown` set
      `backdropFilter: blur(...)`, which is a react-native-web style. RN
      ignores unknown style props in release, so nothing crashes — the panels
      simply render flat where Dart uses a real `BackdropFilter`. Found by
      running the APK on an emulator (A2). Fixing it needs a native blur view
      (`@react-native-community/blur` or an `expo-blur` dependency), which
      is a new native dependency and so a decision, not a tweak.
- [x] B1 App background pattern (dots/grid + dim)
- [x] B2 Liquid/glass nav bar (animated pill + blur)
- [x] B3 Rolling-number text
- [x] B4 Entrance/stagger animations + route transitions
- [x] B5 Shimmer loaders
- [x] B6 Start countdown (3-2-1)
- [x] B7 Ruler-wheel picker (weight + measurements)
- [x] B8 Icon set: the same Phosphor font Flutter uses (subset to the 172 glyphs the
      app references, 1.4 MB → 46 KB) plus the hand-drawn `Ic` paths from
      svg_icon.dart. Every ‹ › ✕ ✓ ★ ⚙ ✨ − ＋ ▶ placeholder is gone.
- [x] B19 Routines are folders again, ported from routine_folder.dart: a
      two-column grid where each routine is a manila folder in its own hue —
      the tab, two sheets of paper peeking out (the back one tilted 0.018
      rad), the front panel with the name, caret, overflow button and
      "group · N exercises", and a footer that starts the workout or, when
      the routine is empty, offers to fill it. RN had full-width list rows.
- [x] B20 Award confetti brought up to Dart's own model. RN already rained
      26 theme-coloured dots on a linear drift; Flutter seeds 84 pieces from
      the award's index — a third of them long strips, the rest near-square —
      in seven fixed brights, each with its own start delay, fall time,
      sinusoidal sway and spin, fading in over the first 5% of its life and
      out over the last 14%. All of that is in, driven off one Animated
      value so it still runs on the native driver; the sway sine is sampled
      at 11 points because interpolate() needs a monotonic input range.
      The medal also lands out of a full turn now, as Dart's spinIn does.
- [~] B21 Medal rendering: RN draws Flutter's own pre-rendered .webp art, so
      the medals look right. What is NOT ported is MedalSpin — Dart renders
      the medal live through a 248-line GLSL fragment shader
      (assets/shaders/medal.frag) with yaw/tilt physics, a drag to spin it,
      and a generated back face carrying your handle, the award name and the
      date it was won. That needs a shader runtime (react-native-skia); a 2D
      fake would look worse than the real artwork sitting still, so only the
      entrance spin is ported.
- [x] B16 Exercise preview, ported from showExercisePreview in
      exercise_preview.dart: a full-height card with the art, the name, the
      PRIMARY / SECONDARY / EQUIPMENT columns and the numbered steps, plus
      the optional suggest-in-workouts row at the foot. Reachable where Dart
      has it — the art on exercise detail, the exercise name in a live
      session (RN's session shows no art to tap), and a long press on a
      routine's pick row. Flutter also plays a video you recorded and lets
      you pin a step to a timestamp; that needs the native media store, so
      the drawn art stands in and the step pins are left out.
- [x] B17 Journal, both of Dart's views. The list view has the kind filter
      bar (All, then a chip per kind that has notes, with its count and
      Dart's info / warn / sage / danger tints). The calendar view is in
      too — NoteCalendar's month grid with the week-start lead-in, up to
      three kind dots per day, today in ember and the picked day outlined,
      month arrows, and the selected day's notes underneath with Dart's
      "Today / Yesterday / Nov 10" label. Holding a day opens the kind
      sheet, which starts a note already typed and dated to that day:
      openNoteEditor grew Dart's `date` and `kind` arguments, which RN had
      dropped, so a new note lands on the day you picked rather than today.
      The screen's controls also had no accessibility roles at all; they do
      now. Only the media strip and viewer are left, and they need the
      native gallery.
- [~] B18 Tools list: each tile now carries a glyph in a folder hue, where
      RN had bare text. These are NOT Dart's drawings: tool_art.dart hand-
      paints ten bespoke illustrations (a loaded barbell, scales, a gauge…)
      with gradients, blurred drop shadows and a gloss stroke. Those are
      portable to SVG in principle, but transcribing ten canvas drawings
      blind — with no Flutter runtime here to compare against — risks ten
      subtly wrong pictures, which is worse than clean icons. Left as a
      deliberate difference rather than a half-copy.
- [x] B15 Notch toasts, ported from showNotchToast in liquid_notch.dart: the
      dark pill that drops from the top with a tinted icon circle, title,
      optional subtitle and an action. Dart's own dwell time —
      max(2200, 900 + words × 330) — so longer messages stay up longer, and
      an Undo action that calls straight back into the store. Raised through
      a React-free bus (src/state/toast.ts) so the store can toast too.
      Flutter has 20 call sites; the ones whose RN counterparts exist are
      wired: merge, archive (with Undo), remove-from-routine (with Undo),
      superset linked, plan imported, template applied and copy-for-AI.
      It replaces an ad-hoc line of sage text that only Routines had. The
      sticker editor's are in too, now that C10 is built — its `shareFailed`
      toast, but not `stickerSaved`, since there is no Save button. Set
      deletion is no longer among them — `removeSet` and `SetSheet` have it,
      with Dart's put-it-back Undo.
- [x] B9 Muscle radar card, the whole of MuscleRadarCard: the 12-axis chart
      (four rings, spokes, the accent polygon) now sits inside Dart's own card
      with its title and hint, ringed by the twelve body figures — the shared
      body paths clipped to the front or back half and cropped to each
      muscle's box, that muscle lit in accent. Tapping one scales it to 1.14,
      grows its vertex dot, and swaps the caption to "Chest · 10 sets";
      untapped, the caption names the three muscles under half the busiest
      one (radarLaggards), or says the spread is fair. The 12 crop/content
      boxes are precomputed from the real paths (muscleFigures.json) rather
      than sampled at runtime as Dart does. It replaces the placeholder that
      was a bare SVG with a text legend.
- [x] B10 Body-map heatmap intensity shading
- [x] B11 Medals: the 40 badge .webp files ship as assets and are drawn in the
      Awards grid and on the profile MedalShelf. The celebration is in too —
      and the real gap turned out to be underneath it: awards were shown live
      but never recorded, so no earn date was stored and nothing could fire.
      refreshAwards is now ported and called at Dart's four sites (load,
      onboarding, createRoutine, logging a session), with the pendingAwards
      queue and gamification-off behaviour. The overlay is a blurred veil,
      the medal springing in, confetti seeded from the award id, and the
      Awesome! button. Saving the medal as an image needs the gallery (F6).
- [x] B12 Exercise art: all 387 frame files copied from assets/art and shipped
      as Metro assets (loaded on demand, nothing inlined), with each slug's
      bounding box precomputed into artBounds.json so the SVG viewBox matches
      Flutter's Path.getBounds() + 7% pad. Ping-pong frame animation, LRU cache
      of 32, shimmer while loading. Verified in the browser at 52px (library)
      and 210px (detail), 3 frames cycling. Native path uses expo-asset +
      expo-file-system and is written but unverified (needs a device).
- [x] B13 Icons + splash: the launcher art now comes from Flutter's own
      ic_1024.png / ic_fg_1024.png at the same densities (48–192 legacy,
      108–432 adaptive foreground) with the same 16% inset, and the splash and
      colours use #0C0B0A instead of Expo's white, so there is no white flash.
      app.json is set too, so a future prebuild keeps them. Needs a device to
      see on a home screen.
- [x] B14 **You can set your own profile photo and cover.** The shipped
      defaults were already in; picking your own is now wired, in the places
      Dart has it.
      **The storage is not where the earlier note assumed.** That note said
      picking was "native-only (media store)" — it is not. Dart base64s both
      straight onto the profile (`profile.photo` / `profile.banner` in
      settings_state.dart), *not* into the media store, which is why they
      survive a backup without the ZIP carrying a file for them and why they
      are capped hard before encoding: **512×512 at quality 80** for the
      photo, **1600×900 at 82** for the cover. The RN `Profile` model already
      had both fields and `updateProfile` already accepted them, so this was
      the picker, the renderers and the UI rather than any new state.
      In now: `AVATAR_*` sizes beside the existing `BANNER_*` ones;
      `readUriBase64` on the media-store seam (the picked file is read
      directly, bypassing `importMedia`, since these do not belong in the
      media store); `ProfileAvatar` and `ProfileBanner` drawing the stored
      base64 as a data URI and falling back to the shipped asset; and Dart's
      `_photoPicker` / `_coverPicker` on the edit-profile screen — the avatar
      with a camera badge on its lower-right, then a camera / gallery / text
      row whose label swaps between "Add a photo" and "Remove photo", and the
      same for the 96-tall cover preview.
      The share card picks the photo up too, since it draws the same avatar.
      Six tests cover the sizes and the fact that both round-trip base64 under
      Dart's own keys and are omitted from the document when empty.
      **One deliberate difference:** Dart opens a `pickPhotoSource` sheet to
      ask camera-or-gallery. Here both are buttons on the row, as the Photos
      screen already does it — a sheet would be a third way of asking the same
      question.
      Verified on an emulator: the edit screen renders with the avatar, its
      badge, both action rows and the cover preview, and nothing crashes.
      **Not verified:** actually choosing an image. The photo picker module
      cannot be provisioned on this system image and there is no camera app
      (see F6), so the pick silently does nothing here — which is also what
      Dart does when a pick is cancelled. Needs a real phone, along with the
      rest of the photo work.

## C. Missing screens & sheets
- [x] C1 Start sheet + the real FAB ladder. Tapping the FAB now resumes a
      parked workout, else starts today's scheduled routine, else opens the
      sheet; long-press always opens it. The sheet shows the TODAY'S ROUTINE
      card, your other routines (group-prefixed), then Pick exercises /
      Choose a focus. Needed routinesOn / pendingRoutinesOn / routineOn /
      routineGroups ports and `trainStep` lifted into the store.
- [x] C2 Finish-summary celebration screen
- [x] C3 **All three of Flutter's share cards are built.** Ported from
      share_cards.dart at Flutter's exact 340×425, with the gradient panel,
      GymMane header and date, and the handle footer (stored handle, else the
      name slugged, else gymmane). The bodies: CONSISTENCY (streak, sessions
      logged, 16-week heatmap, three stats), LAST 7 DAYS (the shaded body map)
      and, now that F6 exists, **BEFORE AND AFTER** — Dart's `_compare`: the
      days apart as the kicker, the two shots, their dates beneath them and
      the bodyweight change in accent.
      It reads the same compare state the screen does, so whichever pair and
      pose you are looking at is what the card shows.
      One difference from the Compare screen worth keeping: Dart's card `_shot`
      draws **no placeholder glyph**. A missing or unreadable photo leaves the
      empty rounded panel, where the screen shows an image icon — a shared card
      should never carry a broken-image symbol. That is Dart's own distinction,
      not a simplification.
      **The sheet's own rules came with it.** `share_sheet.dart` offers compare
      only when there is a pair (`if (fit.comparePair != null)`), and falls
      back to the first kind when the one it was opened at is not on offer —
      so opening at `compare` from the Compare screen after the timeline has
      lost an entry lands on Streak rather than an empty card. Both are in
      `src/services/shareKinds.ts` under six tests, rather than inline in the
      component, because getting the gating wrong shows as a blank card and
      not as an error.
      Two parity slips fixed in passing: the sheet labelled its first card with
      `consistency` ("CONSISTENCY", the card's own kicker) where Dart uses
      `shareStreak` ("Streak and consistency"); and `ShareSheet` took no
      `initial`, which Dart's `showShareSheet` has. **C9's share action is in
      too**, now that there is a compare card for it to open.
- [x] C4 **The share export works, seen running on a device.** Dart's sheet
      was always ported — the three kinds, `_available`, the labels,
      `showShareSheet`'s `initial`, the `_busy` guard, the Share button and
      the `shareFailed` toast. The export is what did not work.
      **What was broken.** `toDataURL` rasterised the card fine — a verified
      PNG, 125,620 base64 characters — and then the first `expo-file-system`
      call threw Hermes'
      `RangeError: Maximum call stack size exceeded (native stack depth)`,
      every time. `react-native-view-shot` needs React Native 0.80; this is
      on 0.76.5.
      **The fix: our own Kotlin.** `ViewShotModule.kt` draws the view into a
      bitmap, encodes the PNG and writes it to `cacheDir/share/`, then hands
      it to the chooser through this app's own FileProvider
      (`${applicationId}.shareprovider`, scoped to that one folder by
      `res/xml/share_paths.xml`). JS sends a view tag — one integer — and
      gets back a path, so the base64 string and the file-system call that
      threw are both off the path rather than worked around.
      **Two further bugs that only a device could show.** Both were found by
      building a release APK and driving it on a throwaway AVD; both would
      have shipped silently, because each fails as "the card could not be
      built" and nothing else:
      - **`findNodeHandle` on react-native-svg's `<Svg>` instance resolves to
        nothing.** The capture is now aimed at a plain
        `<View collapsable={false}>` wrapped round the card. Both halves
        matter: without `collapsable={false}` Android optimises the view out
        of the hierarchy and there is no node to find. The `<Svg>` ref is
        kept for the web seam, which rasterises through a canvas.
      - **The seam imported itself.** `shareImage.native.ts` imported the
        filename, the pixel ratio and the type from `./shareImage`, which on
        Android resolves back to `shareImage.native.ts` — the exact trap
        `platform/blob.ts` documents for the storage seam. The shared pieces
        moved to `shareImageShared.ts`, which has no platform variants.
        Before that change the native module was never called at all; after
        it, with nothing else different, the share worked.
      **Verified end to end on an Android 16 emulator**: the native log shows
      the capture called, the view resolved at 935x1169, the PNG written, the
      content:// uri granted and the chooser opened ("Sharing image", with
      Quick Share, Gmail and Drive). **The PNG itself was pulled back off the
      device and looked at** — 1019x1275, the whole card: heading, streak,
      flame, heatmap, the stats row, the avatar and the handle. The sticker
      editor (C10) shares this path, so its Share is fixed too, though it was
      not separately driven.
      Resolution matches Dart more closely now. Dart captures at a flat
      `pixelRatio: 3`; a React Native view is already in device pixels, so
      the multiplier left over is `3 / density`, floored at 1 — `captureScale`,
      pure and under 5 tests. On the test device that came out at 1.09.
      **One thing to know about this seam, for whoever touches it next:** the
      same self-import pattern is still in `buzzer`, `imagePicker` and
      `widgets` (`.native.ts` / `.web.ts` importing values from their own
      neutral name). Those are *type-only* in several places, which is
      harmless, but the value imports carry the same risk — and none of those
      three paths has been run on a device.
      The older `toDataURL` finding is kept in the file's header in case
      anyone goes back to it: it must be called with **no options**, because
      the Android module reads `{width, height}` with `ReadableMap.getInt()`
      while a JS number crosses as a double, so `getInt` throws inside the
      UI-thread runnable and the callback never fires.

- [x] C5 Plan-import sheet ported from plan_import_sheet.dart: paste or pick
      a file, see a live preview ("2 ROUTINES · 3 EXERCISES", the days each
      one lands on, and how many names were not in your library), then
      import. Reached from Routines. Clipboard and file picking work on web;
      native needs expo-clipboard / expo-document-picker, so those two
      buttons are inert there and typing still works.
- [x] C6 Ready-made plans: the templates sheet from routines_screen.dart, with
      all nine programmes and their real blurbs. applyTemplate is ported
      faithfully — identical days collapse into one routine, set counts carry
      over, routines get the programme's group, and the week is only scheduled
      when it was empty.
- [x] C7 Home rebuilt from home_screen.dart. It was a placeholder card grid
      (and its "this week" count was really every session ever). Now: the
      TODAY bar with the long date and a streak chip, the hero card for
      today's routine or the suggested focus, the week strip, THIS WEEK,
      the routine rail, the activity map, the Routines/Tools/Journal folder
      row and the recommended rail — each optional block honouring its
      Settings toggle. The folders carry Dart's peeks too: the _Fan geometry
      with your routines' own colours, the three tool glyphs and the paper
      slips. Needed suggestedFocus /
      muscleFamily / familyOnWeekday ported (push→pull→legs rotation plus
      the weekday-habit override). The photo nudge is in as well — Dart's
      nextPhotoDue / daysUntilPhoto / photoDue, counting from your newest
      entry that actually carries a photo rather than the newest entry of
      any kind, so a photo-less weigh-in cannot push the reminder back.
      It sits between the week strip and THIS WEEK, as Flutter has it, and
      taps through to Moments.
- [x] C8 Strava: the sheet from strava_sheet.dart lists your sessions newest
      first and exports one as a Garmin .fit, which is what Strava actually
      reads. The binary writer is a faithful port of fit_export.dart — same
      message definitions, field order and CRC table — and its output was
      checked against an independently written decoder: both CRCs verify and
      the record stream consumes exactly its declared length, with one set
      record per working set. Web downloads the file; handing it to the OS
      share sheet is F7.
      NOTE: fitExport.ts already existed and was already tested; this round
      only added the sheet, extra content tests and the `pounds` option.
- [x] C10 **The sticker editor is ported** — `src/features/session/StickerScreen.tsx`
      + `src/components/StickerCard.tsx` + `src/services/sticker.ts`, from
      `lib/screens/sticker_screen.dart` (731 lines). Reached from the finish
      screen by Dart's own gate (`sets > 0 && sessions.isNotEmpty`), on the
      last filed session with that workout's PR count, as
      `session_screen.dart:1336` does.
      The earlier note here said it was "blocked" and "last in line". Half of
      that was wrong: only the Save button depends on the two blockers, and
      the editor is useful without it. What is in:
      - **all twelve bodies** — six layouts for the workout and six for the
        streak. The earlier reading of this file counted three layout buttons;
        Dart draws six, one per entry in `_widths`, and all six are reachable.
      - the stage: Dart's 9:16 board, the checkerboard behind a sticker with
        no photo, drag to move, pinch to scale (0.45–2.6), twist to rotate,
        double-tap to straighten — from `PanResponder` and the raw touches,
        so no gesture dependency was added
      - the controls: gallery / camera / no-photo chips, the Workout|Streak
        toggle, the Date pill, the six layout buttons and the six swatches
      - the pure layer under 19 tests: the clock, the swatches, the
        light-or-dark rule, the clamps, Dart's `_best` top-set label and the
        trained-week flags (including a week that crosses a DST change)
      **The sticker is SVG, like the share card, and for the same reason**:
      `toDataURL` is the only thing here that can rasterise, so the stage you
      drag and the PNG you send are one drawing. It also makes the placement
      an SVG `transform`, which is exactly Dart's
      Positioned + FractionalTranslation + rotate + scale.
      **Three deliberate differences, all visible:**
      - **No Save button.** Dart writes to the device gallery through
        `services/gallery.dart`; that needs `expo-media-library`, the settled
        no-go (F6, the owner's decision on the permission and APK cost).
        `AwardCelebration` dropped its save button for the same reason. Share
        is there; Save is not, rather than offering a button that cannot work.
      - **Share goes through C4's path**, which is now the native
        `ViewShotModule` rather than `toDataURL` + expo-file-system. That
        fixed the handoff this inherited; it has not been seen running on a
        phone, and a failure still surfaces as Dart's `shareFailed` toast.
      - **SVG cannot measure text.** Flutter lays the sticker out by measuring
        it; this computes every coordinate from Dart's paddings and sizes, and
        the three places that need a width — the right-aligned top set, the
        FittedBox volume and the ellipsis in layout 4 — use an estimate
        (`estWidth`, 0.6 em). A long exercise name can therefore clip a
        character early or late. Dart's drop shadow behind a pale sticker is
        also not reproduced; SVG has no text shadow, and the panel layouts
        carry their own plate.
      **Verified in the running app, all twelve bodies**, at a phone viewport
      on the web build: each layout drawn for both bodies, the colour swatches,
      the Date toggle and a drag. Done through a temporary preview route with a
      stand-in session, since the signed-in account had no workouts and
      fabricating one would have pushed junk to the cloud; the temporary wiring
      was removed afterwards. Two bugs it caught, both invisible to a type
      check: the stage had no size (`aspectRatio` with nothing to derive from)
      and the checkerboard painted over the sticker (a positioned sibling
      paints above a static one on the web).
      **Not verified:** picking a photo and sharing the PNG, which need a
      device — the same gap as F6 and C4.

- [x] C9 **The photos render, and Compare is the photo screen Flutter has.**
      With F6's media store wired up, the two places that were explicitly
      waiting on it draw real images instead of placeholders:
      - the timeline's pose tiles, which were a label and a bullet, are now the
        shot itself in a 3:4 frame with the pose name under it (Dart's
        `_poseTile`), falling back to the empty frame when a pose has no photo
      - `ProfileScreen`'s four-frame polaroid fan, whose comment used to read
        "The images themselves need the native media store (F6)", now shows the
        newest photos across the shots and the moments list
      **Compare is now the photo screen Flutter actually has.** The earlier
      note here was wrong in a way worth recording: it said `CompareScreen`
      "ports compare_screen.dart's bodyweight and measurement deltas" and that
      photos were the missing half. Reading the Dart again, `compare_screen.dart`
      is *entirely* the photo comparison — two shots, a pose toggle, days apart,
      a bodyweight delta and two date-pill rows. It has no measurements table,
      and neither does any other Flutter screen. The RN table was a stand-in
      written while the media store did not exist, not a port.
      What is in now, against the Dart:
      - the two shots side by side in Dart's rounded frames, each falling back
        to the placeholder both when there is no photo and when the file fails
        to load (Dart's `errorBuilder` shows the same icon)
      - the pose toggle, which Dart only draws when more than one pose was shot
        on **both** days
      - `daysApart` with the bodyweight delta under it, hidden unless both
        entries carry a weight
      - the two date-pill rows, the "from" row tinted `textSecondary` and the
        "to" row `accent`, as Dart tints them
      The state behind it is ported as pure functions in `src/stats/compare.ts`
      — `timelineAsc`, `comparePair`, `compareDays`, `compareWeightDelta`,
      `posesWithBoth` and `goCompare`'s seeding rule — under 22 tests. Two
      details that only show up on a close read: an id that no longer resolves
      falls back to the ends of the timeline rather than erroring, which is how
      Dart recovers after the selected entry is deleted (so `deleteShot` now
      clears a selection pointing at it, as Dart does); and the pose only moves
      when the current one is not in the pair.
      **Dart's `_heroBand` is in too**, which is how Flutter reaches this
      screen: the Timeline had a plain "Compare" link row, where Dart has a
      card showing the two shots with an arrow between them, the days apart
      and the delta, and a Compare pill. It is tappable only when a pose was
      shot on both days — Dart passes a null `onTap` otherwise — and with a
      single entry it shows that shot beside the "shoot it twice" line.
      **The measurements table is kept, below Dart's content, marked as ours.**
      Flutter has no counterpart for it anywhere, so it is a deliberate
      addition rather than a port; it is easy to drop if strict parity is
      wanted.
      **Dart's share action is in**, opening the sheet at `ShareKind.compare`,
      now that C3 has built that card.
      **Rendering is not device-verified, and cannot be on this machine.** The
      picker cannot run here (see F6), and planting a file into the app's
      private media directory needs root, which a `google_apis_playstore`
      image does not allow — it is the only system image installed. What was
      checked: the app launches, Profile and the Photos screen render, and
      there are no crashes, so the no-photo fallback path is sound. Seeing an
      actual photo needs a real phone.
## D. Depth inside existing screens
- [x] D1 Session: warm-up/drop/cardio/time set kinds — and, as of this round,
      actually logging them. The set kinds were stored and badged, but every
      exercise was given reps-and-weight boxes, so a run or a plank could not
      be recorded at all. The columns now follow Dart's _cells/_headers:
      cardio logs DISTANCE + TIME, a hold logs TIME (plus weight only when it
      is loaded), everything else REPS + WEIGHT, and the reps-only setting
      drops the weight column as Flutter does. setSessionSeconds /
      bumpSessionSeconds / setSessionDistanceShown / bumpSessionDistance came
      with it, including Dart's snap-to-step (47s +15 lands on 60, not 62).
      Values also carry forward now (Dart _carry): typing a weight or rep
      count fills the sets after it while they are untouched — same kind, not
      ticked, still showing the old value — and stops at the first that is
      not. RN had no propagation at all.
      One duplicate removed on the way: there were two isRepsOnly, and the
      older one in stats/lastTime only read the explicit lists, skipping
      Dart's inference for unloaded bodyweight work. Its callers (the plan
      sheet and the session's next-target hint) were getting the wrong
      answer; both now use the full rule.
      The set badge opens Dart's own set sheet (askSetKind + SetKindOptions)
      instead of cycling
      blindly on tap: all five kinds with a coloured dot, the name and what
      it means, the current one outlined, a Done button and Delete set at the
      foot — RN had no way to remove a set at all, though the store action
      was already there. Verified live: switching set 1 to Warm-up took the
      tally from 3/4 to 2/3, since warm-ups count toward neither half.
- [x] D1c The hold clock, so a timed set is actually timed. startHold /
      stopHold / completeHold / toggleHoldPause with Dart's 5-second lead-in,
      a pause that freezes the remainder rather than the end time, and the
      rule that completing a cardio hold banks the seconds that ran. The
      TimerPanel's second call site is live: GET READY during the count-in,
      then HOLD (or Cardio), tapping it to pause. The main action under the
      sets becomes Start · 0:20 → Stop · 0:14 → Finish set now instead of a
      plain tick. Verified end to end in a web build: counted in, held,
      paused, finished, ticked the set, started the rest and advanced.
- [x] D12 Editing what you already logged — the largest hole the derived
      audit found, and one this file never mentioned. RN could not change or
      delete a past workout at all: a mistyped weight was permanent. Now the
      day sheet lists each workout and opens an editor (Dart's own day sheet
      in progress_screen.dart): fix reps or weight per set with the step and
      snap rules, add a set (repeating the last) or drop one, drop an
      exercise, stretch the duration, delete the workout. Emptying an
      exercise of sets removes the exercise, and emptying a workout of
      exercises removes the workout, as Dart does. _releaseLevel came with
      it, so deleting a workout rolls back any level-up prompt it triggered
      instead of leaving it marked as seen. Verified in a web build: a set
      edited from 8×80 to 9×85 and a third set added, all persisted, with
      the day's volume updating from 1.6 t to 2.3 t.
- [x] D13 Save the workout as a routine (Dart saveSessionAsRoutine): the
      exercises you actually did become a new routine, each one's logged sets
      becoming its plan — reps dropped for clocked work, where the seconds or
      distance carry it — superset links preserved, and the live session
      remembering which routine it became. Named through a prompt and
      confirmed with a toast. Only exercises still in the library are saved,
      per Dart's _savable.
- [x] D1d Changing the exercises mid-workout, which RN could not do at all:
      addExerciseToSession (lands after the current superset chain, not at
      the end), removeSessionExercise (discards the session when it empties),
      and swapSessionExercise with Dart's swapOptions ranking — same primary
      muscle, same cardio-or-not, not already in the session, not archived,
      ordered by gear-is-here / favourited / done-before / shared secondary
      muscles. Swapping a started exercise keeps the sets you ticked and
      inserts the replacement after it, as Dart does. Reachable from the
      Drop / Swap / Add row under the exercise header.
- [x] D1b Session rest clock rebuilt as Dart's TimerPanel: a −15 / +15 pill
      either side of the header tab, a 38-tick bar that drains and dims as
      the time runs down, and elapsed / big countdown with its hint / set
      tally across the body, with a tap to skip. It replaces a one-line
      progress bar. RollingText gained Dart's roll direction while I was
      there — countsDown forces the digits downward for a clock, and
      otherwise the direction comes from whether the number grew or shrank,
      which RN had never implemented (everything rolled one way).
- [x] D2 Session: RPE/RIR logging
- [x] D3 Supersets: a link toggle on every routine row but the last (persists
      as Flutter's `"c"` key), `chainAt`/`inSuperset` group navigation, and the
      `_advanceChain` rule — ticking a set jumps straight to the chained partner
      with no rest, and rest only starts once the round is done. The session
      header shows "Superset 1/2".
- [x] D4 Session: LAST row, NEXT target (+ "same weight until…" hold hint), plate
      hint (`Per side: 25 · 15`), and the PAUSED pill above the nav with step-out
      and resume. Set badge now matches `_setBadge` exactly (working count, `2·D`
      tags, effort tag when the RPE column is hidden).
- [x] D5 Routines: planned-set editor. Tapping an exercise opens the plan sheet
      (port of _planSheet/_planRow): per-set kind, reps and weight with Auto
      meaning "carry on from last time", ADD SET / WARM-UP, Clear plan, and a
      summary line on the row. Writes Flutter's exact compact schema
      (`{"r":10,"k":1}`) and drives the started session. Cardio/time modes are
      not carried over (the RN port has no mode overrides yet).
- [x] D9 **Onboarding audited against Dart, step by step.** Prompted by the
      owner spotting the missing 1 and 7 on the goal step: if that step was a
      bad port, the others were worth checking. Three more differences, all
      now fixed, plus two steps that were already right.
      - **Name step.** The placeholder was `t('displayNameLabel')` — a key
        that exists in **no** locale, so the field showed the string
        `displayNameLabel` to the user. Dart uses `onbNameHint` ("Your name").
        Also added Dart's `userCircle` beside the field, word capitalisation
        and Done-advances-the-step, none of which RN had.
      - **Units step.** RN had two small tiles reading KG and LB. Dart's are
        118 tall with a check in the corner when chosen, the unit at 30, and a
        sample of what numbers look like in it — "60 kg · 175 cm · 5 km"
        against "135 lb · 5′9″ · 3 mi". That sample is the point of the step,
        and it was missing.
      - **Places step.** RN let you pick gym / home / outdoors and stopped
        there. Dart then asks **what kit is there**, as a row of pills per
        place, and the heading names the place once more than one is picked.
        Without it the preset gear could not be corrected, and the exercise
        count was whatever the preset assumed.
      Already correct: the welcome page, and the step header (kicker, 30/w800
      title, 13.5 why) which matches Dart's measurements exactly.
      Verified in the running web build: the hint reads "Your name", the unit
      tiles carry their samples, and selecting Gym then removing Barbell drops
      its count from 448 to 384 — so the pills really do feed the number —
      while picking Home as well makes both headings name their place.

- [x] D8 **The ruler wheels are in and work, in edit profile and in
      onboarding.** (Verifying them turned up a bug that had made the whole
      onboarding body step inert; it is fixed, and written up below.)
      Dart opens a wheel for age, height and bodyweight
      (`lib/widgets/body_rulers.dart`) where RN had a `StepperRow`. Ported:
      - `src/services/bodyRulers.ts` — Dart's three specs, pure and under 13
        tests: age 10..90 by 1 (major every 5); height either 100..250 cm by 1
        (major every 10) or 40..96 inches by 1 (major every foot, labelled
        `5′11″`), both **vertical**; bodyweight 30..250 kg by 0.5 or 66..550 lb
        by 1, opening on the nearest half because that is the kilo step. Each
        spec carries its own `toStored`, so the wheel can show pounds or inches
        and the profile still keeps kilos and centimetres.
      - `RulerPicker` gained a **vertical** mode, which Dart uses for height —
        the ticks, the scroll axis and the indicator all turn, and the
        arithmetic is shared. A standing strip needs an explicit `length`,
        since otherwise it sizes to its content and the sheet grows unbounded.
      - `ValueSheet` moved to `src/components/RulerSheet.tsx`. It *was* Dart's
        `askRuler` already — title, big readout, wheel, Done — but it sat under
        `features/session` while Dart calls the same thing from eight places.
        It now takes `unit` and `vertical` as Dart's does.
      Verified on an emulator, in edit profile: tapping Height opens the
      vertical wheel reading "175 cm", major ticks at 170 and 180, the accent
      indicator across the middle, and Done writes back. The weekly goal keeps
      its stepper, as Dart does — it is 1..14.
      **Onboarding also gained the two rows it never had.** Dart's body step is
      sex, age, height and bodyweight; RN had sex and an age row that *cycled*
      `(age % 80) + 1`. All four are now there, on the wheel.
      **And the goal step was wrong too** — spotted by the owner, who noticed
      1 and 7 were missing. RN offered a hardcoded `[2, 3, 4, 5, 6]` as five
      tiles with one highlighted; Dart runs `for (var n = 1; n <= 7; n++)` as
      seven 36dp circles that **fill up to** the goal, inside a card with the
      label and the goal in words ("4 sessions a week"). So it was not only
      missing two options, it read as a radio group where Dart reads as a
      meter. Ported whole; the plural rule gives "1 session a week"
      correctly. The profile editor's stepper keeps Dart's wider 1..14.
      **Verifying those rows turned up a bug that had made the whole step
      inert, and it is now fixed.** Nothing in onboarding's body step could be
      tapped — not the new rows, and not the *existing* SEX row either, which
      had never toggled. Setup had therefore never been able to set sex, age,
      height or weight; everyone got the defaults.
      Finding it took ruling things out in order, because the obvious
      explanations were all wrong: `AppBackground` is `pointerEvents="none"`;
      the bottom bar is not absolute and covers nothing; the rows report
      `clickable="true"` to uiautomator and sit **inside** every ancestor's
      bounds, which kills the "Android does not hit-test children drawn
      outside a parent" theory; and a real 150ms press fails exactly as an
      `adb input tap` does, so it is not a test artefact.
      What separated it: reaching the page by **swiping** makes every row
      work, while reaching it with the **Next** button leaves them dead. The
      difference is `go()`, which moved the pager with
      `scrollTo({ animated: true })` on a `pagingEnabled` ScrollView. With
      `animated: false` every row responds. Why the animated scroll leaves the
      children untouchable is not established — the shape of it fits a native
      scroller that never settles and keeps swallowing the gesture, but that
      is the hypothesis that fits, not something proven.
      The cost is the slide between pages; Dart animates it. A step that
      cannot be used is the worse of the two, so the animation goes for now.
      **And a second bug, this one mine.** With the rows finally working, the
      height wheel opened on 102 cm instead of 175: `RulerPicker` scrolls to
      its opening value, and over a long run that emits a momentum-end of its
      own, which `settle` took for a user's choice and snapped the value to
      wherever the animation had got to. It now only accepts a settle that
      followed `onScrollBeginDrag`, so a programmatic scroll cannot move the
      value. Verified after the fix: the wheel opens on 175 cm, a drag takes
      it to 184, and Done writes 184 back to the row.

- [x] D10 **Session screen audited against Dart; the finish screen had three
      differences, now fixed and verified in the app.** Same exercise as the onboarding sweep, on the
      biggest screen in the app (session_screen.dart, 2428 lines).
      - **The vs-last card was missing entirely, data and all.** Dart shows,
        right under the three tiles, either "VS LAST TIME" with the change as
        a percentage, or "First time logged". `FinishSummary` had no field for
        it. Added `vsLastVolume`, ported from Dart's `summaryVsLast`: walk
        back from the newest session, skip this one, take the volume of the
        first that **shares an exercise** — comparing against a workout with
        nothing in common would say nothing. Five tests.
        Dart's gate is `vsLast == null || vsLast > 0`: null means first time;
        a previous volume of zero shows nothing at all, which is deliberate,
        since the card is a percentage and there is no percentage of nothing.
        A drop still shows, grey and without a plus.
      - **The tile row was in the wrong order with the wrong first label.**
        Dart reads DURATION, SETS, VOLUME; RN read ELAPSED, VOLUME, SETS —
        a different order *and* `elapsedCaps` where Dart uses `duration`.
      - **The level-up card came last.** Dart puts it between the vs-last card
        and the next-routine card.
      Checked and already right: the lock and hold-to-unlock, the plate row,
      drop-exercise with its confirm, add-set, the mini stepper, the ruler
      sheet, the set-kind sheet and the name pill.
      One deliberate difference found: Dart swipes a set away
      (`_swipeToDelete`, a `Dismissible`); RN deletes from the set sheet with
      Dart's own put-it-back Undo. Swipe would need gesture-handler, the
      dependency D6 already declined, for a capability RN has either way.
      **Verified in the running app**, by logging real workouts rather than
      reasoning about it. All three cases:
      - first workout → "First time logged" with its flame
      - 0.6 t then 0.8 t → "VS LAST TIME  +33%" in sage
      - 0.8 t then 0.4 t → "VS LAST TIME  −50%" in grey, no plus
      and the tiles reading DURATION / SETS / VOLUME in Dart's order, with the
      level-up card above save-as-a-routine.
      Two things that only came out of looking:
      - **The trend arrow was not drawing.** Dart uses
        `SvgPathIcon(Ic.trendUp)`; the port had reached for `Ph`. It is now
        Dart's own icon set, and the arrow draws. (The first diagnosis — that
        `Ph` has no `trendUp` — was wrong: it does, at 0xe4ae. The likelier
        cause was the stale bundle below, but matching Dart's icon set is the
        right end state either way.)
      - **Metro served a stale bundle for some time**, so an edit appeared to
        have no effect and the DOM kept showing the old tree. Worth knowing
        before concluding anything from a hot reload on this machine: check
        the served bundle, not just the screen. Restarting with `--clear` on a
        fresh port fixed it.

- [x] D11 **Progress screen audited against Dart.** The third of these
      sweeps, on the screen with the lowest coverage ratio (1941 Dart lines to
      546). It came out far better than that number suggested — most of the
      file is card classes that RN had already split into components.
      Checked and already right: the hero tiles with their delta, the
      consistency heatmap and its tone picker, the all-time totals (including
      Dart's switch from minutes to hours), this week, the muscle map *with*
      its recovery mode, the strength card, the personal-records list, the
      measures card, the day sheet behind a heatmap tap, and the setup card.
      **One real gap: the timeline card only ever drew its empty state.**
      Dart's `_timelineCard` has three, and RN had the first of them hard-wired
      — a leftover from when the port had no photos to show, with a comment
      still calling Timeline "the numeric stand-in". C9 made that false months
      of work ago. Ported:
      - one entry → the shot, a **dashed** rail with a single dot, and an empty
        framed slot with a plus
      - two or more → the pair either side of a rail carrying a dot for every
        entry between them, labelled with the days apart
      - under both, Dart's caption row: each shot's date, and between them the
        photo count or the nudge to shoot a second
      `PhotoTrack` ports `_TrackPainter` faithfully, including the detail that
      makes it readable: the two ends are filled circles at r=5 while the
      entries between are hollow at r=3.5, so the pair you are comparing stands
      out from the ones in between. The rail runs under a 0.25→1 accent
      gradient. `trackSpots` is the spot maths, pure and under four tests —
      entries outside the pair are dropped, and a same-day pair collapses to
      one spot rather than dividing by a zero span.
      Verified in the running app by seeding progress entries: all three
      states, the dashed single-entry rail, the end-vs-middle dots, the dates
      and the count. The thumbs show the placeholder because the seeded files
      do not exist, which is the fallback working.

- [x] D14 **Routines and Library audited against Dart.** The fourth and fifth
      sweeps. Both screens were close, and both were missing a whole sheet.
      **Routines — the ⋮ on a folder opened the editor.** Dart's `onMenu`
      opens `showRoutineMenu`, of which editing is one of five options, so
      Duplicate was unreachable from anywhere (`duplicateRoutine` sat in the
      store with no caller) and Share and Start could only be had from inside
      the editor. `RoutineMenuSheet` ports it, Dart's rules included: Start is
      hidden for an empty routine, and Delete asks first.
      **Routines — the header's share action was missing entirely**, and with
      it Dart's `_shareMenu`: send the whole week, or any one routine.
      `ShareRoutinesSheet` ports it, with Dart's ordering for the week (the
      routines actually on a day first, the rest after, and every routine when
      the week is empty, so "share my week" is never an empty file).
      `sharePlan` is now one helper behind all three share call sites, with
      the filename rule pure in `planExport.ts` under five tests. One
      platform difference: Dart also sends `planSummaryText` + `shareMessage`
      as the share *text*; `expo-sharing` takes a URI and a dialog title and
      nothing else, so only the file travels.
      Smaller: the template cards were missing Dart's `dayCount` line and its
      plus affordance, and the folder header its `dotsThree`. Both in.
      Checked and already right: the seven-day plan card with today in ember,
      the day sheet (multi-plan hint, rest option, group detail, Dart's
      tap-to-toggle-or-close rule), the group menu, the import sheet and its
      toasts, the folder grid, the empty line and the four bottom actions.
      **Library — the subtitle counted the whole catalogue.** Dart passes
      `list.length`, so searching "incline" should read "20 exercises in your
      library"; RN said 448 whatever you filtered. Fixed and seen.
      **Library — the empty state was one grey line.** Dart's `_empty` has a
      glyph, a headline, a hint and a Clear-filters tap, and says something
      different when favourites-only has nothing starred ("No favourites yet",
      with the star rather than the magnifier). Ported.
      **Library — a favourited star was tinted, not filled.** Dart stacks a
      filled star under the outline; `Ic.starFill` is now that path.
      Checked and already right: the filter pill and its count rule, all five
      quick chips with their own visibility rules, the muscle-grouped rounded
      runs, the row art, the divider inset, back-to-top at 900px, and the
      create sheet.
      Verified in the running app: the filtered count, the empty state, the
      filled star, Clear filters, the template day counts, the routine menu
      (Start correctly absent for an empty routine) and the share menu.

- [x] D15 **Timeline, Notes, Tools and Moments audited against Dart.** The
      sixth sweep, and the one that found a whole screen in the wrong place.
      **Timeline was not Dart's timeline screen.** It drew a bodyweight spark
      and a measurements card -- neither of which `timeline_screen.dart` has,
      and both of which the Measures screen already covers -- plus the hero
      band. Dart's dated photo rows had been put on the Moments screen
      instead. Missing entirely: the **Photos | Muscle map** toggle, the whole
      muscle-map half, the reminder-interval picker, and **any way to add a
      progress photo by pose at all** -- `attachShot` had no counterpart, so
      entries could only ever arrive through an import or a backup.
      Ported, from the Dart:
      - the mode toggle and the header's own subtitle (photo count, or
        sessions logged on the body side)
      - `_entryRow`: the dashed rail with the days written into its gap, the
        date and day number, the entry's bodyweight, delete, and the three
        pose tiles -- tap an empty one to shoot it, long-press a filled one to
        remove just that pose
      - `_bodyRow`: each window's dates and session count over the body shaded
        by `muscleHeatBetween`, with Dart's heat legend above
      - `_intervalPicker`: Never / 15 / 30 / 60 / 90 / Custom, the "next in N
        days" line, and Dart's rule that the body side has no Never
      - `_poseSheet` and `pickPhotoSource`, then the picker at Dart's sizes
      - the empty states for both halves, and the "Add today's photos" button
      State that did not exist: `attachShot`, `removeShot`, `setPhotoInterval`
      and `setBodyTimeline` in the store (Dart's `timeline_state.dart`), and
      `bodyWindows` / `bodyWindowDays` / `muscleHeatBetween` / `kPhotoIntervals`
      in the stats layer, under 9 tests -- including the two rules that are
      easy to miss: an empty window is dropped *except* the newest one, and the
      walk stops at twelve.
      **Moments was doing two jobs.** It carried Dart's timeline entry cards as
      well as the photo grid. The entry cards are gone (they are the timeline's
      now) and the rest is Dart's screen: the grouped-by-date toggle with its
      Today / This week / month buckets, the selection header ("N selected",
      with delete and cancel), tap-to-open rather than tap-to-select, the
      full-screen photo view with its date, the check overlay, and the empty
      state's camera and "Take one" button.
      **Notes** was close. Fixed: the all-notes list had no day grouping (Dart
      heads each day with TODAY over the full date and a rule, and drops the
      date from the cards under it); the card's badge was accent-coloured
      whatever the kind, where Dart tints badge *and* a left rail by kind
      (info / warn / sage / danger) -- `noteKindColor` was already in the file,
      used only by the filter chips; the header was missing Dart's filled add
      action; and the empty state its notebook glyph.
      **Tools was English in all 18 languages.** The ARB carries `toolNameXx`,
      `toolDescXx` and `toolTitleXx` for all ten calculators and the screen
      used the catalogue's English fields instead, with a hand-written
      "10 calculators" where Dart has `calculatorsCount`. Both screens now read
      the ARB, falling back to the catalogue only for an id it has never heard
      of. (The bespoke tool drawings remain B18's deliberate difference.)
      Two bugs the browser caught that no type check would: the note rail's
      SVG had no explicit size, so the gradient stroke spilled out past the
      card; and `useStore((s) => s.momentsNewest())` builds a new array per
      call, so the Photos screen looped until React gave up -- it selects the
      collection and sorts in a memo now.
      Verified in the running app: the timeline's two modes and their empty
      states, the interval row, the journal's day header, kind-coloured card
      and rail (with a throwaway note, since deleted), the tools grid's
      localized names and count, and the photos screen's header and empty
      state. Not seen: populated body windows, pose tiles with real photos and
      the add-photo flow, which all need a device.

- [x] D16 **The last screens audited: measures, places, awards, AI plan,
      exercise detail, note editor, routine editor.** The seventh sweep, and
      the end of the screen-by-screen pass. Four of the seven had something
      real missing; two of those were features with no way in at all.
      **The AI-plan screen could not copy anything on a phone.** The whole
      screen is "copy this request, paste the answer back", and it reached for
      `navigator.clipboard` directly -- a web API that does not exist in React
      Native, so step 1 silently did nothing on the device the app ships to.
      The platform seam it should have used was already there and already used
      by the import sheet; it gained a `writeClipboardText` (expo-clipboard on
      native) and the screen now goes through it for both read and write.
      Dart's **Choose file** chip and **Share as a file** button were missing
      too, and are in.
      **The exercise detail screen was missing two of Dart's rows**, each the
      only way to reach something: `_notesRow`, which opens the journal scoped
      to that exercise with its note count, and `_addToRoutineRow` with
      `_pickRoutine` behind it -- so an exercise could only join a routine
      from inside that routine, never from the exercise itself. Dart's
      `addToRoutineAndEdit` is now in the store, and the sheet marks a routine
      that already has it rather than hiding it, as Dart does.
      **A routine could not be put in a folder.** Dart's routine editor has a
      group row with `_pickGroup` / `_newGroup` behind it; RN had neither, and
      `setRoutineGroup` sat in the store with no caller -- the second dead
      action this sweep has turned up. So the folder headers on the Routines
      screen could only ever come from a template or an import. The row and
      its sheet (No group, each existing folder, and New group) are in.
      **Tapping a medal did nothing.** Dart's award card opens `showMedalSheet`
      -- the medal big, its name, the line that says what it asks of you, and
      either the day you earned it or a progress bar. That line lives nowhere
      else, so it could not be read at all. The sheet is ported, without
      Dart's "drag to spin" hint since the live shader medal is B21's parked
      difference. `medalShort` came with it (1,200 → "1.2k"), under 4 tests;
      the grid had been printing the raw number.
      **Measures was English in all 18 languages**, like Tools before it: the
      ARB carries `measureNeck`, `measureChest` and the rest, and three
      screens used a hand-written English map instead. All three read the ARB
      now, with that map as the fallback. Also: the history list showed twelve
      entries where Dart takes six, dated them without the year, and drew a
      text "+" where Dart has plusCircle.
      Checked and already right: **Places** in full (the active radio, the gear
      chips with Bodyweight locked on, the plates sheet, the presets, rename
      and delete), the awards grid and its sections, the measure ruler and its
      ranges, and the routine editor's name, colours, schedule, supersets,
      plan sheet and share.
      Two differences left as they are, both noted rather than fixed: the
      measure editor is a full screen where Dart uses a bottom sheet with a
      54px rolling value, and the note editor has neither Dart's date row (the
      day a note belongs to) nor its media grid.
      Verified in the running app: the medal sheet (artwork, name, line and
      progress), both new exercise-detail rows and the add-to-routine sheet
      against real routines, the routine editor's group row and picker, the AI
      screen's new buttons and chips, and the measurements list. The clipboard
      write could not be confirmed -- the embedded browser refused it, and the
      native path needs a device.

- [~] D6 Routines: group headers with counts, per-exercise rest, superset
      chaining, the six-hue colour picker (with Dart's id-derived default) and
      up/down reorder using Dart's insert-before index convention, and
      Share routine — exportPlanJson produces the same document the importer
      reads, verified by round-tripping one back in.
      One deliberate difference remains: Flutter reorders with a drag handle
      (ReorderableListView + ReorderableDragStartListener), RN with up/down
      arrows. Same capability and the same index convention; true drag would
      mean adding react-native-reanimated and react-native-gesture-handler,
      two native dependencies this project does not have, and rebuilding the
      Android toolchain that currently works. Not worth it for the handle.
- [x] D7 Exercise detail: the NEXT target card, the settings group and the
      SIMILAR list with art thumbnails. The group now carries Flutter's whole
      set in its order: "Log by" (reps & weight / time / distance & time),
      reps-only, rest, bar-or-sled weight, suggest-in-quick-workouts,
      auto-progression and auto-warm-up — with Dart's gating, so the mode row
      hides reps-only for cardio and reps-only hides progression and warm-up.
      Per-exercise goals are in too. All persist under Flutter's own compact
      keys (exRest / progress / archived / exMode / repsOnly / repsOnlyOff /
      noSuggest / warmup / barKg / goals), and setExerciseMode drops the
      override when it matches the base, so no stale keys reach the blob.
      The stopwatch card is in too, under the settings group where Dart has
      it — start/pause with a Reset that only appears once it has run, timed
      off the wall clock rather than a tick counter so a backgrounded tab
      does not lose seconds.
      Your own exercises get Flutter's header actions: delete, edit, and
      merge once there is history to move. Merge offers only targets logged
      the same way (mergeTargets), confirms with Dart's own wording, moves
      every set across — appending when the session already holds the target,
      renaming the entry when it does not — and leaves the custom exercise
      itself in your library. Verified in a web build end to end: 3+2 sets
      became 5 in the shared session, the lone set carried over in the other,
      and the merge button then disappeared with the history gone.
- [x] D8 Library: muscle grouping headers and the grouped rounded cards now
      match exercises_screen.dart, with 52px art thumbnails, the
      "Equipment · Difficulty" subtitle and 77px-inset dividers. The + button
      and the create/edit sheet are in too — name, primary, secondaries,
      equipment, level, how it is logged and steps, with Dart's cleanSteps /
      cleanAliases / cleanSecondary rules and the same compact schema.
      The filter sheet is in as well: the Filters pill carries the active count
      and opens favourites / no-kit / mine / archived plus muscle, equipment,
      level and type, with Dart's rule that picking equipment clears no-kit.
      The place-gear filter (fitsHere) is wired through the predicate too.
      The back-to-top button is in: it fades and scales in past Dart's own
      900px threshold, sits at right 20 / bottom 112, and animates the list
      home again.
- [x] D9 Progress: the hero row now carries the 30-day volume tile and the
      latest-bodyweight tile, each with its own sparkline, and the MUSCLE MAP
      card is in with the 7D / 30D / Recovery toggle (set-volume heat against
      the 12-sets-a-week target, or the danger-warn-fresh recovery shading,
      plus the overall % and the most-fatigued muscles). The e1RM strength
      card is in too — STRENGTH · EST. 1RM with the Epley curve, the latest
      estimate, the gain since the first session, and a tap to cycle through
      every exercise logged with weight on two or more days. The heatmap is
      now the shared Heatmap port: it honours the heatmapLabels setting (which
      previously toggled nothing), draws month and weekday labels from the
      first day, and opens a day sheet with that day's sets, volume, time and
      exercises. The setup checklist is in too — Dart's four steps (workout,
      bodyweight, measurements, photo) with their tick / dashed circles,
      sitting at the top while the page is empty and dropping to the foot
      once you have logged something, staying while any step is open. The
      TIMELINE row carries Dart's photo countdown ("Next photo in 24 days",
      or "Photo due" in accent once it is up).
      An earlier note here claimed line-chart tooltips were outstanding.
      They are not: Flutter's trend painter has no touch handling at all —
      the only gesture in charts.dart belongs to the heatmap, which is
      already ported. Nothing to do, and the note was wrong.
- [x] D11 Tools: the ten calculators now open on your own numbers, the way
      Dart's _seedCalculatorsFromProfile does — BMI, Calories, Body fat and
      FFMI start from your height, weight, age, sex and activity instead of
      generic constants. DOTS and Wilks were rebuilt to Flutter's own shape:
      bodyweight, then a "your best lifts" group of squat / bench / deadlift
      seeded from your best estimated 1RM on each (bestLift over the whole
      history, not the chart's last-24 window), a running "Total: {value}"
      line and the explain blurb. The strength and FFMI ladders were wrong —
      RN had invented "Novice" and "Superior", which Flutter never shows —
      and now come from the ARB's own dotsLevel / ffmiLevel names, rendered
      as the result's hint line rather than a labelled row, as Dart does.
- [x] D10 Settings rebuilt to Flutter's structure: GENERAL / TRAINING /
      REMINDERS & ALARM / HOME / DATA & BACKUP / SUPPORT, 29 rows with the same
      icons, hints and sheet-based choices (PrefRow, ChoiceRow, TinySwitch,
      SegToggle, LinkGroup ports). Adds background pattern, multi-plan, demo
      size/loop, alarm style, CSV export and the delete-everything dialog.
      Every label now comes from the ARB rather than hardcoded English.

## E. i18n leftovers
- [x] E1 Inline leftovers: every screen is on ARB keys now. Settings,
      Routines, Progress, Measures, Moments, Timeline and Compare went first;
      this round finished Profile, Journal, Places, Tools, Session, About,
      Train and the plan screens. Dart's two de-shouters came with them —
      titleCase (ScreenTitle, section headings) and sentenceCase (ToolRow,
      onboarding chips) — so "MY PLACES" reads "My places" and "AGE" reads
      "Age", as Flutter renders them. Every newly wired key is pinned in
      tests/i18n.test.ts against its exact English value.
      What is left is genuinely untranslatable: brand names (GymMane, InlitX,
      Strava) and the few RN-only controls that Flutter has no counterpart
      for — the Places add-row, and the tool result-row labels, since Flutter
      shows one big value plus a hint rather than a labelled table. Those
      would need ARB keys Flutter does not have, and en.json mirrors the ARB
      key for key (a test asserts all 17 locales carry the same 1011).
- [x] E2 Numbers and dates now follow the active language, the way Dart's
      global intlLocale does: fmt() uses the locale decimal separator (62,5 in
      de/es) and a full DateFormat-equivalent set is in — weekday/short/initial,
      month short/name/initial, monthYear, shortDate (MMMd, no year),
      shortDateYear, longDate, fullDate, each capitalised as Flutter does.
      Fixes a real bug: shortDate used to be hardcoded English AND carried a
      year Flutter's MMMd never shows. Verified in German: 0,5 t / 79,2 kg /
      10. Nov.
- [x] E3 RTL: picking Arabic or Farsi now mirrors the app. setLocale drives
      the direction (document dir on web, I18nManager on native — native
      needs a relaunch, which RN cannot avoid). The nav bar is pinned LTR
      exactly as app_shell.dart wraps it in Directionality(ltr), back
      chevrons flip, and RollingText is forced LTR the way
      rolling_text.dart is, so "0d" and "1 t" are not reordered by bidi.
      Verified in Arabic: dir=rtl, mirrored layout, nav untouched.

## F. Native modules
An emulator is enough to verify most of these — an API 36 x86_64 AVD written
by hand, since this machine has no `avdmanager` (see A2). Only F2's feel
(haptics, sound) really wants hardware. Adding the first Expo native module
did **not** disturb the Gradle setup, so the rest should be mechanical; add
one package at a time and rebuild between each, so a breakage has one cause.
- [!] **expo-notifications ships Firebase, and this app is not allowed to.**
      Adding the package took the APK from 9 permissions to 27: FCM
      (`com.google.android.c2dm.permission.RECEIVE`), the Play install
      referrer, and ~16 launcher-badge permissions, plus the whole
      `FirebaseMessagingService` / `FirebaseInitProvider` / Google datatransport
      component set. None of it is usable here — every notification this app
      schedules is local, and there is no INTERNET permission — and an app
      whose first screen reads "No account, no servers" must not declare push.
      All of it is stripped with `tools:node="remove"` in
      `android/app/src/main/AndroidManifest.xml`, the same way INTERNET already
      was, keeping only
      `expo.modules.notifications.service.NotificationsService`, which is what
      actually delivers a local notification. Back to 10 permissions (the
      original 9 plus androidx's self-scoped receiver permission) and zero
      Firebase components. Verified on-device afterwards: the app launches with
      no Firebase complaint in the log, and notifications still fire.
      **Re-check this after any expo-notifications upgrade** — a new transitive
      dependency would walk straight back in.
- [x] F1 **Keep-screen-awake. Done and verified on an emulator.**
      Ports `lib/services/screen_awake.dart` + the call in `main.dart`:
      `ScreenAwake.keepOn(fit.keepScreenOn && isSessionActive && session.manual
      == false)`, where Dart's `isSessionActive` is
      `route == 'session' && session != null && !session.complete`
      (`workout_state.dart`). Dart's `_last` guard — only poke the platform
      when the answer changes, and clear it on failure so a later call retries
      — is kept.
      Layout follows the repo's existing platform split:
      `src/services/screenAwake.ts` holds the pure predicate (no native
      import, so it runs under the Node test env), and
      `src/platform/keepAwake{,.native,.web}.ts` hold the implementation, with
      web a no-op exactly as Dart returns early on `kIsWeb`. Wired in
      `AppShell` as an effect over primitive selectors, so it re-runs when the
      session's own flags change and not only when the session is swapped.
      `expo-keep-awake@14.0.3`, autolinked; six tests in
      `tests/screenAwake.test.ts` cover every branch of the condition.
      Verified on the emulator, both directions: with a live warm-up session
      on screen, `dumpsys window` showed `fl=KEEP_SCREEN_ON` on GymMane's
      window — the only such window in the system — and leaving the session
      dropped the count straight back to 0. No new permission: `WAKE_LOCK` was
      already declared, and **no INTERNET permission** appeared. (The build
      does add androidx's own
      `com.gymmane.app.rn.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`, a
      self-scoped signature permission for dynamically-registered receivers,
      not an outward capability.)
      Not device-verified: the settings toggle's *off* branch. It is covered
      by unit tests, and the store path is the same one the working Settings
      row reads, but nobody has watched the screen dim with the switch off.
      Dart's `ScreenAwake.dim()` is Wear-only and is not ported; there is no
      Wear surface in RN.
- [x] F2 **Haptics, the rest-over sound and the custom-sound picker are all done.**
      Ports Dart's `RestAlarm.fireNow()`, which the rest tick calls when a rest
      runs out with the app awake. Dart's ordering is kept, including the
      detail that the LOUD style gets the single `HapticFeedback.heavyImpact()`
      — its alarm-stream sound is doing the work — while quiet and vibrate get
      the full waveform, and `vibrate` returns before any sound.
      `fireNow` starts by cancelling the scheduled alarm, so you never get the
      in-app chime *and* the notification; verified on-device (0 pending alarms
      afterwards). When the app is backgrounded JS is suspended, so the F3
      notification covers that case instead — the two cannot double up.
      **expo-haptics cannot do Dart's buzz.** `MainActivity.buzz()` is
      `VibrationEffect.createWaveform([0,350,180,350,180,600], -1)`; expo-haptics
      only offers preset impact styles. React Native's own `Vibration` API takes
      exactly that pattern, so the waveform uses it (VIBRATE was already
      declared) and expo-haptics is used only for the single heavy impact.
      `assets/rest_over.wav` is copied over from the Flutter app and ships in
      the APK; `expo-av` plays it, with Dart's `_applyAudioContext` mapped to
      `setAudioModeAsync` so the loud style can be heard over a silent profile.
      Dart's `stopSound()` on startRest and skipRest is wired too.
      `expo-haptics@14.0.1` + `expo-av@15.0.2` added **no new permissions and no
      new manifest components** — checked, after what expo-notifications did.
      Verified as far as an emulator allows: a rest ran out in the foreground
      with zero fatals and AudioFlinger mixing at that moment. **Not verifiable
      here: whether the chime is actually audible and whether the buzz feels
      right.** Both want a real phone.
      **The custom-sound picker is done too**, ported from `alarm_store.dart`
      and `settings_screen.dart`'s `_AlarmSoundSheet` / `_pickAlarmSound`:
      `<documents>/alarm` holds one sound at a time, cleared before each
      import, named `alarm-<millis>.<ext>` with Dart's `mp3` fallback, and the
      settings store keeps the basename and the display name.
      Dart's checks run in its order: an unsupported extension, an unreadable
      file and one longer than `AlarmStore.maxDuration` (15s) each get their
      own message, with `probeAudioSeconds` polling the way
      `RestAlarm.probeDuration` does because a just-opened source reports no
      length at first. `playRestOver` now takes the imported sound when there
      is one, as Dart's `_source` getter does, and the sheet's Reset row only
      appears when one is set — Dart's `onReset: alarmSound == null ? null`.
      Six tests cover the naming, the extension list and the cap.
      Verified end to end on an emulator: the row opened the sheet, **the
      system document picker opened** (it uses DocumentsUI, not the photo
      picker that F6 cannot reach on this image), picking a `.wav` imported it,
      the row changed from "Default" to "chime.wav", and reopening the sheet
      showed the Reset row that had not been there before.
      Still untestable here: whether the imported sound is actually *audible*
      when a rest ends — same emulator limit as the rest of F2.
- [x] F3 **Rest-timer alarm. Done and verified on an emulator.**
      Ports `lib/services/rest_alarm.dart`'s scheduled half: one notification
      armed when a rest starts, cancelled on pause / skip / finish, re-armed on
      resume and on nudge. Dart's style switch is kept as three channels —
      `rest_timer` (loud), `rest_timer_quiet`, `rest_timer_vibrate` — all at max
      importance, with Dart's `[0, 350, 180, 350, 180, 600]` vibration pattern
      on the two styles that declare one, and its `_generation` guard so a
      superseded schedule cannot arm a stale alarm.
      Verified end to end: rest armed, app sent to the background, and the
      "Rest over / Back to it — next set is waiting." notification posted on
      time, from the strings already in the RN locales.
      **A bug the device found that no unit test could.** The first wiring
      cancelled the alarm whenever `restEndsAt` went null — but the in-app tick
      nulls it at the exact moment the rest ends, so every completed rest
      silently cancelled its own notification. Dart only cancels on pause, skip
      and finish, never on completion. The effect now remembers the deadline it
      armed and leaves the alarm alone when the rest simply ran out.
      Not ported here: Dart's `fireNow()` in-app sound and haptics
      (audioplayers + the `gymmane/haptics` channel), which are F2, and the
      custom-sound picker, which is F2 plus `alarm_store.dart`.
      Boot reschedule is **not** done: `RECEIVE_BOOT_COMPLETED` is declared and
      expo-notifications restores its own scheduled notifications across a
      reboot, but that has not been tested here.
- [~] F4 **Live workout notification: our own Kotlin module, working and
      verified. The custom layout and action buttons are not ported.**
      The earlier note was right that expo-notifications cannot do this, so
      this is the first piece of hand-written native code in the port:
      - `android/.../LiveNotifier.kt` — the ongoing notification, keeping
        Flutter's channel (`live_workout`, IMPORTANCE_LOW so it never buzzes),
        `setOngoing`, `setOnlyAlertOnce`, `CATEGORY_WORKOUT`,
        `VISIBILITY_PUBLIC`, the accent tint and the tap-to-open PendingIntent.
      - `LiveWorkoutModule.kt` + `LiveWorkoutPackage.kt` — a classic bridge
        module (the app is on `newArchEnabled=false`), registered by hand in
        `MainApplication.getPackages()`, standing in for Dart's
        `MethodChannel("gymmane/live")`.
      - `src/services/liveWorkout.ts` ports `_push()`'s text: the exercise
        name, "Set n of m · load", "All sets done", "Paused", and the n/total
        subtext, with Dart's reps-only and timed/distance branches. Eight tests.
      - `res/values/live.xml` and `ic_stat_gymmane` are copied from the Flutter
        app so the tint and status-bar icon are identical.
      Verified on an emulator, all three states: it appears when a session
      starts ("GymMane RN · 1/6 / Jumping Jack / Set 1 of 3 · 10 reps"),
      updates silently to "Set 2 of 3" as a set is ticked, and clears when the
      session is finished.
      **The action buttons are done too.** `LiveActionReceiver.kt` takes the
      tap, `LiveWorkoutModule` forwards the id to JS over
      `RCTDeviceEventEmitter`, and `AppShell` runs the same store actions Dart's
      `_act` calls — `toggleSet`, `toggleSessionPause`, `nudgeRest(15)`,
      `skipRest`, `goNextPending`. `liveActions()` ports `_push`'s list in
      Dart's exact order and with its exact glyphs, under six tests:
      paused → `▶  Resume` alone; resting → `+15 s`, `Skip rest  ›`, `Pause`;
      a set still to do → `✓  Set done`, `Pause`; otherwise `Next  ›`, `Pause`.
      Verified on an emulator: tapping **Set done** in the shade ticked the
      set, started the rest and swapped the buttons to the resting trio;
      tapping **Pause** changed the line to "Paused", collapsed the buttons to
      `▶  Resume`, and re-tinted the icon from `live_accent` to `live_pause`.
      One difference from Dart worth knowing: Flutter can hand a tap straight
      to its engine because the Dart isolate outlives the UI. React Native's JS
      context does not, so if the process has been killed the tap is dropped
      rather than queued. The notification only exists while a session is
      running, so the window is small, but it is not the same guarantee.
      **Still not ported:** Flutter's `RemoteViews` custom layouts
      (`R.layout.live_small`), its Android 16 `ProgressStyle` segment bar and
      the flash-on-change effect. Those need layout XML and are what is left of
      `LiveNotifier.kt`. The notification now does what Flutter's does; it does
      not yet look like it.
      One trap worth recording: `dumpsys notification_manager` on this emulator
      image reports nothing for any app, so it cannot be used to check whether
      a notification posted — expand the shade and look.
- [x] F5 **Training and progress reminders. Code done; scheduling path shares
      F3's, which is device-verified.**
      Ports `train_reminder.dart` and `progress_reminder.dart`. Dart does not
      use a repeating trigger: it enumerates the next matching days and
      schedules one notification each, ids 1010..1023 (14 slots) across a
      28-day horizon, re-planned whenever the inputs change. That is reproduced
      exactly, including `reminderMinute`
      (`smart ? usualStartMinute : null` → `trainReminderMin` → 19:00),
      `reminderWeekdays` (habit days when smart finds any, else the weekly
      plan), `skipToday` from `trainedToday`, and the progress-photo reminder
      at 10:00 on `nextPhotoDue` (id 1002, channel `progress_photo`).
      Twelve tests cover the slot maths, the weekday mapping (JS Sun=0 vs
      Dart Mon=1..Sun=7) and the getter fallbacks.
      Not device-verified: no reminder was actually watched firing, since that
      needs a reminder time set and a wait. It goes through the same
      `scheduleAt` path that F3 proved.
- [~] F6 **The native photo foundation is built, tested and wired. Only
      gallery save is left out, and that is a decision, not a gap.**
      (This headline said "not wired to any screen yet" long after it was
      wired — the body below has said "Now wired up" since. A stale headline
      here cost real time twice, on C9 and B14, so it is worth keeping true.)
      Done, ported from `lib/services/media_store.dart`:
      `src/platform/mediaStore.{ts,native,web}.ts` keeps images in
      `<documents>/exercise_media` and references them by basename, as Dart
      does — the picker's cache URI is copied in before anything is recorded,
      because Android can reclaim it and because a basename is what belongs in
      the backup. `importMedia`, `mediaPathFor`, `deleteMedia`, `clearAllMedia`
      all mirror Dart, including its naming scheme `id-micros-seq.ext`.
      `src/platform/imagePicker.{ts,native,web}.ts` is Dart's
      `ImagePicker().pickImage/pickMultiImage` with the sizes Dart asks for
      (1440x1920 q88 for photos, 1600x900 q82 for banners). expo-image-picker
      has no maxWidth/maxHeight, so the downscale is applied afterwards with
      `expo-image-manipulator`; that is not a nicety, since these photos go
      into the backup ZIP and Dart caps them for that reason.
      Eleven tests cover the naming, the extension and video-type helpers, and
      the fit-inside-box maths.
      **On permissions, the first attempt was wrong and was undone.**
      Installing `expo-media-library` alongside the picker took the APK from 10
      permissions to 15, adding `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`,
      `READ_MEDIA_AUDIO` and `READ_MEDIA_VISUAL_USER_SELECTED`. A progress-photo
      feature has no business declaring access to the user's video and audio
      libraries. Flutter declares **none** of these, not even CAMERA, because
      `image_picker` delegates to the system camera and photo picker which need
      no permission from the caller — and declaring CAMERA actually *forces* a
      runtime grant that would otherwise never be asked for. `expo-media-library`
      was removed; the APK now sits at **11 permissions**, the original 10 plus
      CAMERA, which expo-image-picker declares and which is honest for a camera
      feature. Matching Flutter exactly (zero new permissions) would mean
      driving the system intents natively.
      **Therefore gallery save (Dart's `gymmane/gallery` →
      `MainActivity.savePng`, used by the sticker and share-card screens) is
      NOT implemented, and that is now a settled decision, not an omission.**
      The Expo route to it is `expo-media-library`, costing
      `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_MEDIA_AUDIO` and
      `READ_MEDIA_VISUAL_USER_SELECTED`. Asked directly, the owner chose to
      keep the permission set minimal and go without it (21 Nov 2026).
      So: **do not add `expo-media-library`.** If saving a share card to the
      gallery is wanted later, do it the way Flutter does — native Kotlin
      writing to MediaStore, which needs no permission on API 29+ — rather
      than by taking the package and its four permissions.
      The same rule applies generally here: this app went to the trouble of
      stripping INTERNET and the whole Firebase stack, so **check the
      permission count after every native dependency** and treat any growth as
      a decision, not a side effect.
      **Now wired up.** The missing half was the data model: the RN port had no
      `Moment` and no `moments` collection, so there was nowhere to put a
      photo. Both exist now — `src/models/moment.ts` with Dart's compact keys
      (`d`/`f`/`n`, the note omitted when empty), `moments` in `Collections`
      under Dart's own `moments` document key, and store actions ported from
      `moments_state.dart`: `addMoment` (which copies the picked file into the
      media store and records only the basename), `deleteMoment`,
      `deleteMoments`, `toggleMomentPick`, `clearMomentPicks` and
      `momentsNewest`. `MediaStore.init()` is called at startup from `App.tsx`,
      as Dart does in `main()` — without it `mediaPathFor` has no directory.
      `MomentGrid` gives the Photos screen a camera and a gallery button and a
      grid of thumbnails, with tap-to-select and a confirmed bulk delete.
      Seven model/collection tests, and the round-trip fixture now covers
      `moments` so the document format stays exact.
      **Capture still cannot be verified on this emulator, and that is the
      emulator's fault, not the app's.** Logcat shows Play Services failing to
      provision Android's photo picker — `ItemStore: Not cached:
      com.google.android.photopicker`, `getItems RPC failed`,
      `photopicker_activity:0` — so `ACTION_PICK_IMAGES` returns cancelled
      immediately. Rebuilding the AVD with `hw.camera.back=emulated` did not
      help either: the image has no usable camera app, so `launchCameraAsync`
      also returns cancelled. **Photos need testing on a real phone**, which is
      also where the resize, the EXIF orientation and the thumbnail quality
      want checking.
      One deliberate change while debugging this: `imagePicker.native.ts` no
      longer swallows its errors silently — it records the reason and the grid
      shows it, because a mute failure here is impossible to diagnose.
- [x] F7 **Share out and share in are both done and verified.**
      Out: Dart's `SharePlus.instance.share(ShareParams(files: [XFile(...)]))`
      becomes a cache file written with `expo-file-system` and handed to
      `expo-sharing`. This was not cosmetic — `backupFiles.ts` said it plainly
      ("on native these return false/null"), so **Export backup, Export CSV,
      Export to Strava and Share routine all showed "Available in the web
      build." on a phone.** They work now; verified on-device, with the Android
      share sheet showing a real `gymmane-backup-2026-11-21.zip`.
      The seam had to become async (`downloadBytes` returns a Promise), since
      sharing on device is; its four call sites were updated.
      Also un-stubbed, since the picker was now available:
      `pickFileBytes` (Import backup) via `expo-document-picker`, and
      `clipboard.native.ts`'s `readClipboardText` / `pickTextFile`, which are
      the plan import sheet's Paste and Choose-file buttons — both previously
      returned null on native.
      **In: now done, in our own Kotlin.** The earlier conclusion was right —
      expo-linking surfaces deep links, not arbitrary share intents, and there
      is no Expo API for `EXTRA_TEXT` — so `IncomingShare.kt` ports
      `MainActivity.takeIncoming` directly: ACTION_VIEW reads the data URI's
      contents, ACTION_SEND reads `EXTRA_STREAM`'s contents and falls back to
      `EXTRA_TEXT`, with Dart's 2 MB cap. Dart blanks the intent afterwards so
      a share is offered once; that is kept, and `MainActivity.onNewIntent`
      calls `setIntent` so a share arriving while the app is already open is
      seen too. `AppShell` re-checks on every return to the foreground, and
      offers the plan import sheet under Dart's own conditions — onboarded, and
      not mid-session.
      The manifest filters Flutter declares are back, and this time they are
      backed by a working handler.
      Verified end to end on an emulator with a real `ACTION_SEND` carrying a
      routine as `EXTRA_TEXT`: the sheet opened with the JSON, parsed it to
      "1 routine · 2 exercises", resolved `days: [1,4]` to "Mon, Thu", and
      importing made it Today's Routine on the home screen.
      `expo-sharing@13.0.1`, `expo-document-picker@13.0.3`,
      `expo-file-system@18.0.12`, `expo-clipboard@7.0.1`, `expo-linking@7.0.5`
      added **no new permissions** — still 10.
- [x] F8 **All five of Flutter's widgets are built, in native RemoteViews
      rather than Flutter's rendered-PNG approach. That architectural choice
      is the important part of this entry.**
      **How Flutter does it:** `home_widget_views.dart` (505 lines) defines the
      widgets as Flutter views, `home_widget_bridge.dart` (237 lines) renders
      each to a PNG through the `home_widget` plugin and saves the file path,
      and the Kotlin providers are near-empty — `widget_today.xml` is literally
      two `ImageView`s, one for day and one for night. All the design lives in
      the picture.
      **Why this port does not:** React Native has no equivalent of
      `renderFlutterWidget`. Rendering a view off-screen to a bitmap would mean
      adding a graphics engine (`@shopify/react-native-skia`, tens of MB) to an
      app that strips Firebase to stay lean. The owner chose to stay lean and
      match the look as closely as RemoteViews allows (22 Nov 2026), so the
      widget is drawn natively against `TodayWidgetView`'s own numbers, taken
      against a 110dp side (a 2×2 cell):
      - card `gc.bgRaised` with a 1dp `gc.border` and radius `side*0.30`
        → `#1C1C1C`, 1dp `#3E3E3E`, 33dp
      - circle `side*0.62` → 68dp, its border `side*0.035` → 4dp
      - done: filled `gc.accent` `#D9A184`, check at `side*0.34` → 37dp in
        `gc.bgRaised`
      - rest: filled `gc.sageSoft` `#298FA377`, cup at `side*0.24` → 26dp in
        `gc.sage`
      - otherwise: bordered in brass when planned else `gc.border`, dumbbell at
        `side*0.22` → 24dp in brass or `gc.textTertiary`
      The three Material icons Dart uses (`check_rounded`,
      `local_cafe_rounded`, `fitness_center_rounded`) are authored as vector
      drawables. RemoteViews cannot resize a view at runtime, so each icon is
      its own fixed-size `ImageView` and the provider shows exactly one.
      **What still differs:** the launcher's picker renders the raw layout
      without the provider ever running, so the preview shows the layout
      defaults rather than the live state; and a RemoteViews `TextView` cannot
      take a custom typeface, which will matter for the four widgets that carry
      text. Those are the limits of the lean approach, not oversights.
      Built: `TodayWidgetProvider.kt`, `WidgetStore.kt` (its own
      SharedPreferences file), `res/layout/widget_today.xml`,
      `res/xml/today_widget_info.xml`, two drawables and
      `res/values/widget.xml`. `updateWidgets` on the existing bridge module
      pushes the numbers; `src/services/widgets.ts` computes
      done/planned/rest the way `home_widget_bridge.dart` does, under six
      tests. (An earlier pass put a streak number in the widget — Dart's Today
      widget has no text at all, only the circle and its icon.)
      Verified on an emulator: the provider registers with the system
      (`dumpsys appwidget` lists it), it appears in the launcher's widget
      picker as "GymMane RN", and the 2×2 preview renders the card, the ring
      and the label correctly.
      **Not verified:** a *placed* instance updating from the app. Dragging a
      widget onto the home screen needs a long-press-then-drag that `adb input
      swipe` cannot produce, so this wants a human with a phone. The data path
      itself is unit-tested.
      **Week is built too**, to `WeekWidgetView`'s numbers: card radius 24 with
      18dp padding, "THIS WEEK" at 10.5sp w700 letterspaced in `gc.textTertiary`,
      the count at 30sp w800 in `gc.text` against `/goal` at 16sp w700 in
      `gc.textSecondary`, a 30dp goal ring (stroke 4, track `gc.bgRaised2`,
      sweep `gc.accent`) driven by a `ProgressBar` with a ring
      `progressDrawable`, and seven 32dp day dots — `gc.ember` with a 17dp
      check in `gc.onEmber` when done, else `gc.bgRaised2` — under their
      weekday initials. `weekWidget()` packs Dart's `week_done` run of 1s and
      0s and the initials in the user's own week order, under five tests.
      Two things the device caught: the initials are sent joined with "|" so a
      locale needing more than one character still works, and `minHeight` had
      to go from 110dp to 150dp (Dart's own size is 320×150) because the day
      dots were being cropped off the bottom.
      **Stats is built too**, to `StatsWidgetView`'s numbers: a 16dp flame in
      `gc.accent` beside the title-cased "Streak" at 14sp, the streak itself at
      46sp w800 in `gc.text` with its plural unit at 14sp in
      `gc.textSecondary`, then two 44dp `gc.bgRaised2` chips at radius 12 for
      this week's sessions and the goal percentage. `statsWidget()` title-cases
      Dart's upper-case labels and clamps the percentage, under three tests;
      the labels are passed from the app so the widget follows the app's
      language rather than the system's.
      **A RemoteViews rule learned the hard way:** the first Stats layout used
      a bare `<View>` as a 10dp spacer between the chips, and the launcher
      showed "Can't load widget". RemoteViews only inflates a fixed set of view
      types and `View` is not one of them — a `layout_marginStart` does the
      same job. Worth remembering for the remaining two.
      **Heatmap is built too** — the one that was expected to break this
      approach, and did not. Flutter's grid is 7 rows by however many columns
      fit, which it computes from the widget's size; RemoteViews can neither
      measure nor build views, so one fixed grid has to serve every placement.
      It is declared as 7 × 13 = 91 `ImageView`s in `widget_heatmap.xml`.
      Two things the device decided, neither of which was obvious:
      - **Column count.** Flutter computes 22 columns at its own 320×150
        default (`cell = (86 − 18)/7 = 9.7`, `cols = floor(289/12.7)`), and 22
        was tried first: 154 cells inflate fine, so RemoteViews' practical
        limit was never the problem. The problem is shape. An Android home
        grid does not hand out a 2.1:1 tile; it hands out roughly 4×2, and in
        that box 22 columns turns Flutter's squares into 3:1 bars. 13 columns
        (about three months, which is what the app's own Activity heatmap
        shows) is what stays square there.
      - **Fixed cells, not weights.** The first two passes weighted each cell
        so the grid filled the widget, and the cells came out 1:2 whatever the
        column count — a weighted cell is exactly as tall as the host's box
        allows. The cells are now a fixed 15dp square with the grid centred.
        A grid that does not quite reach the edges is a much smaller deviation
        from Flutter than non-square cells.
      A third RemoteViews rule, after the `View` one above: a cell is tinted
      with `setColorFilter` over a rounded white shape (`heat_cell.xml`), not
      with `setBackgroundColor`, which would replace the shape with a square
      `ColorDrawable` and lose Flutter's 2.5 radius. Cells Dart draws as
      transparent (`level < 0`, this week's future days) are hidden with
      `setViewVisibility` instead, since a transparent colour filter would
      leave the white shape showing.
      The colours are **resolved in JS and passed through**, not duplicated in
      Kotlin: `heatmapWidget()` sends one character per cell (column-major,
      `'-'` for a cell Dart draws nothing in) plus `heatEmpty` followed by
      `heatRamp(colors, tone)`, so the widget follows the active theme and the
      user's chosen heat tone with the ramp living only in `src/theme/heat.ts`.
      The windowing is Dart's own: the last `cols × rows` of
      `heatmapWeeksFor(26)`, padding with level 0 (not −1) when the series is
      short, which is what Dart's `levelAt` returns outside its window. Six
      tests cover that; `AppShell` re-pushes when the theme or the tone
      changes, not only when the numbers do.
      Verified on an emulator: the provider registers (`dumpsys appwidget`
      lists all four), and the 13 × 7 grid renders in the launcher's picker as
      square rounded cells inside the card with the streak in the header.
      **Not verified** (same limit as the other three): a *placed* instance
      updating from the app — dragging a widget onto the home screen needs a
      long-press-then-drag that `adb input` cannot produce. The picker renders
      the layout without the provider running, so the preview shows untinted
      white cells; the tinting path itself is only unit-tested.
      **Body is built too, and that completes F8's five.** This was the one
      expected to force the rendered-PNG route, because Flutter paints it:
      `BodyPainter` fills every path in `body_svg.dart` onto a single canvas,
      three groups deep (outline, highlights, then a colour per muscle).
      RemoteViews cannot paint at all. What it *can* do is show a vector
      drawable in an `ImageView` and tint it, so the one canvas became
      **sixteen stacked layers**: `body_base_main`, `body_base_lite` and one
      per muscle, each generated from the very same `bodysvg.json` the app
      draws with, filled white, and tinted by the provider. They share the
      535×462 viewport and a `fitCenter` scale in equal-sized `ImageView`s, so
      they register exactly as the single canvas does.
      Two things keep this honest rather than a lookalike:
      - **The art is generated, not redrawn.** Nothing was traced or
        approximated — the drawables come out of the catalogue the in-app body
        map reads, so the widget and the app cannot drift apart. Regenerate
        them if that JSON ever changes.
      - **The layer order is pinned by a test.** The provider's layer table is
        generated from the catalogue's key order and the app sends colours in
        that same order, which is fast but silent if either side is reordered.
        A test asserts the 14 ids explicitly, so a reshuffle fails in CI rather
        than mis-colouring a muscle on someone's home screen.
      Colours follow Dart exactly: a muscle is `heatColor(gc, intensity ?? 0)`,
      which falls back to `idleMuscle` at level 0 — *not* `heatEmpty`, which is
      what the heatmap uses — and the chrome is `bgRaised2`, then
      `lerp(bgRaised2, textTertiary, 0.14)`, then the four legend swatches
      `heatLevelColor(gc, 1..4)`. Six tests.
      Verified on an emulator: all five providers register, and the widget
      renders in the picker at 4×3 with both figures whole, the title, the four
      legend swatches and the window label. **Not verified**, as with the other
      four: a placed instance updating, so the tinting path itself is only
      unit-tested — the picker renders the layout without running the provider,
      which is why the preview is a white silhouette.
      **A parity bug this work turned up, now fixed:** `statsWidget()` was
      title-casing all three of Dart's upper-case labels. Dart title-cases only
      the STREAK heading (`Text(titleCase(t.streakCaps))`) and hands
      `t.thisWeek` and `t.goal` to `_chip` untouched, so those chips read
      "THIS WEEK" and "GOAL", not "This week" and "Goal". It also now uses the
      shared `titleCase` from `utils/format.ts` rather than a local lowercasing
      helper, which matters for languages where Dart's short-acronym and digit
      exemptions bite.

## G. Data/platform
- [~] G1 In-place migration written but DORMANT by choice. The reader finds
      the Flutter document in shared_prefs/FlutterSharedPreferences.xml under
      `flutter.gymmane_v1` (both confirmed from the plugin source), adopts it
      on a first launch with an empty store, and never writes to that file.
      It only works when both builds share a package id, though — Android
      sandboxes data directories. The RN build now installs as
      `com.gymmane.app.rn` so it can run beside the Flutter app, so this path
      finds nothing until the ids match again. Moving data across today means
      Export backup (ZIP) → Import backup. Parsing and the adoption rule are
      tested; the device half is unverified.
- [x] G2 **The backup now carries the photo files.**
      This became urgent the moment photos started working: the archive held
      only `gymmane.json`, so a restore kept the file *names* and lost every
      image. Dart's layout is now matched — `timeline/<yyyy-MM-dd>/<pose>.<ext>`
      and `moments/<yyyy-MM-dd>-<n>.<ext>`, numbered from 1 across the moments
      in Dart's own walk order, stored uncompressed beside the JSON.
      `backupMediaPaths()` is the pure layout function (a file shared by two
      entries is written once; an empty filename is skipped);
      `readMediaBytes`/`writeMediaBytes` were added to the media store, and
      `importBackup` puts each file back under the basename the document
      references, so the JSON's links still resolve.
      `exportBackup()` had to become async, since it reads files now; its two
      callers were updated.
      Five tests cover the path layout and a real byte round-trip through the
      archive. On web there is no media store, so a web backup is the document
      alone — which still restores cleanly, and is what the old behaviour was
      for every platform.
      Not device-verified end to end, for the same reason as F6 and C9: no
      photo can be captured on this emulator, so there is nothing to export.
      The archive layout and the byte round-trip are covered by tests.