# Platform Limitations & Equivalents

| Flutter capability | Android (RN) | iOS (RN) | Web (RN-Web) |
|---|---|---|---|
| Exact rest alarm (alarm stream, full-screen intent) | `@notifee/react-native` + exact-alarm permission; OS policies can still defer | Local notification (time-sensitive); no alarm-stream equivalent | 📵 in-page timer + Notifications API only when tab alive |
| Ongoing live-workout notification (`LiveNotifier`, Android-16 ProgressStyle, actions) | Custom native module (Kotlin) | ActivityKit **Live Activity** (custom Swift extension) | 📵 none |
| Home-screen widgets (5) | `react-native-android-widget`, rebuilt natively | WidgetKit extension | 📵 none |
| Save PNG to gallery (`gymmane/gallery`) | `expo-media-library` | `expo-media-library` | Download (`<a download>`) |
| Haptics / vibration pattern | `expo-haptics` / `Vibration` | `expo-haptics` | 📵 limited/none |
| Keep screen on / dim | `expo-keep-awake` (+ brightness native) | `expo-keep-awake` | Wake Lock API (best-effort) |
| Incoming share/open intents (JSON/text) | Native intent module (preserve the ~2 MB cap) | Share sheet / open-in | 📵 use file picker |
| GLSL shaders (medal, edge-fade) | Skia SkSL | Skia SkSL | Skia/CanvasKit (heavier bundle) |
| Backdrop blur / glass | `expo-blur` (Android weaker) or Skia backdrop | `expo-blur` | CSS backdrop-filter / Skia |
| Animated SVG-path exercise art | Skia `Path.MakeFromSVGString` or `react-native-svg` | same | same (CanvasKit) |
| Wear OS app | 📵 stays as the separate Flutter app | n/a | n/a |

## Wear OS
Out of scope by design. The Flutter Wear app (`lib/wear/`, rotary channel, standalone manifest) is **not** migrated, deleted or modified. It coexists as its own installable. The original has **no phone↔watch data sync**, and none is claimed.

## Web specifics
Feasible: logging, library/search, routines, progress/stats, measurements, calculators, journal/photos (within storage quota), import/export via download + file picker, offline app shell. Not feasible: alarms, persistent notifications, widgets, native gallery save, background execution, Wear. Browser storage can be evicted — recommend regular ZIP backups. No backend is added to compensate.

## Honesty constraints
No native feature is marked "tested" without device/simulator verification. Exact-alarm and background behaviour depend on OS policy and are described as best-effort, never "guaranteed".

## RemoteViews cannot size a grid (home-screen Heatmap widget)

Flutter's `HeatmapWidgetView` measures the widget and lays out 7 rows by
however many columns fit — 22 at its own 320×150 default. RemoteViews can
neither measure nor build views at runtime, so every cell must be a view
declared in the layout and one fixed grid has to serve every placement.

Three things this forces, all settled on a device rather than on paper:

- **A fixed column count.** 154 cells (22 × 7) inflate without complaint, so
  the cell *count* was never the limit. The limit is shape: an Android home
  grid hands out roughly a 4×2 tile, not Flutter's 2.1:1, and 22 columns in
  that box draws 3:1 bars instead of squares. 13 columns is what stays square.
- **Fixed cell sizes, not `layout_weight`.** A weighted cell is as tall as the
  host's box allows, so weights produce 1:2 cells at any column count. The
  cells are a fixed 15dp square and the grid is centred instead.
- **`setColorFilter`, not `setBackgroundColor`.** Setting a background colour
  replaces the cell's rounded shape with a square `ColorDrawable`. The cell is
  a white rounded shape tinted with `setColorFilter`; a cell Flutter draws
  transparent is hidden with `setViewVisibility`, because a zero-alpha colour
  filter leaves the white shape showing.

Adding to the earlier rule that RemoteViews inflates only a fixed set of view
types (`View` is not one of them — a bare `<View>` spacer gives "Can't load
widget").


## RemoteViews cannot paint (home-screen Body widget)

Flutter's `BodyPainter` fills every path of `body_svg.dart` onto one canvas,
asking a colour function per muscle. RemoteViews has no canvas and no custom
view: the only drawing it does is show a drawable in an `ImageView`.

The way round it is to split the one canvas into one vector drawable per
layer — the body outline, its highlights, and each of the 14 muscles —
stacked in a `FrameLayout` and tinted individually with `setColorFilter`.
All sixteen share the source viewport (535×462) and a `fitCenter` scale in
equally sized `ImageView`s, which is what makes them register.

The drawables are generated from `src/catalog/data/bodysvg.json`, the same
path data the in-app body map draws, so the two cannot drift; regenerate them
if that file changes. The provider's layer table is generated from the same
key order the app sends colours in, and a test pins that order, because a
silent reshuffle would mis-colour a muscle rather than fail.

This is the furthest the no-Skia decision was pushed, and it held: no part of
GymMane's widget set needs an off-screen renderer.


## React Native cannot rasterise a view (share card export)

Flutter captures the share card with `RenderRepaintBoundary.toImage`. React
Native has no equivalent in the framework: capturing a view needs
`react-native-view-shot`, and its current release requires RN >= 0.80 while
this project is on 0.76.5, so it would mean pinning an old 1.7 MB native
package.

The way round it is to make the thing being captured something that can
rasterise itself. `ShareCard` is therefore a single `<Svg>` tree rather than
React Native views, and the export is react-native-svg's own `toDataURL`. The
preview and the exported PNG are then the same drawing, which is a stronger
guarantee than capturing a view would give.

Two things this costs, both real:

- **No flexbox.** Every coordinate in the card is computed once from Dart's
  paddings and font sizes. Text is placed on its baseline, since
  react-native-svg does not honour `dominant-baseline` dependably on Android,
  and a value with a trailing unit or label is one `<Text>` with a
  `<TSpan dx>` so the second part follows the first without needing to know
  its width.
- **`toDataURL` options are a trap.** It accepts `{width, height}`, but the
  Android module reads them with `ReadableMap.getInt()` and a JS number
  arrives as a double, so `getInt` throws inside the UI-thread runnable, the
  exception is swallowed, and the callback never fires — the call simply never
  comes back. With no options it captures at the view's own pixel size and
  works.

**Unresolved:** after a successful capture, the first `expo-file-system` call
throws Hermes' native-stack-depth `RangeError`, so the PNG never reaches the
share intent. Getting off the capture's stack three different ways did not
help. The same file-and-share path works for the backup ZIP, so this is
specific to running after a capture, and it is untested on real hardware.


## An animated scrollTo on a paged ScrollView can swallow taps (onboarding)

Onboarding's pages live in a horizontal `pagingEnabled` ScrollView, and the
Next button moved it with `scrollTo({ x, animated: true })`. Every Pressable
inside the pages was then dead to the touch — including a TextInput — while
the buttons outside the pager worked. Reaching the same page by swiping made
everything work again. Changing the call to `animated: false` fixes it.

Worth knowing because the symptom points everywhere except the cause: the
views report `clickable="true"`, they sit inside all their ancestors' bounds,
nothing overlays them, and a slow real press fails exactly like a synthetic
tap. The only thing that distinguishes a working page from a dead one is how
you got there.

The mechanism is not established. A native scroller that never finishes, and
goes on claiming the gesture, fits what is observed, but that was not proved —
only that `animated: true` reproduces it and `animated: false` does not. The
trade is the page-slide animation, which Flutter has.

A related trap in `RulerPicker`: it scrolls itself to its opening value, and
on a long run that emits a momentum-end indistinguishable from a user
settling the wheel — which snapped the value to wherever the animation had
reached. Any snap-to-step scroller needs to accept a settle only after
`onScrollBeginDrag`.
