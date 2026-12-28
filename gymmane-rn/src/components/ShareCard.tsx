import React from 'react';
import Svg, {
  ClipPath,
  Defs,
  G,
  Image as SvgImage,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
  TSpan,
} from 'react-native-svg';
import { useStore } from '../state/useStore';
import { useTheme } from '../theme/ThemeProvider';
import { type GymColors } from '../theme/tokens';
import { useT, useLocale, type TFunction } from '../i18n/useT';
import { shortDateYear } from '../utils/dates';
import { fmt } from '../utils/num';
import { Units } from '../utils/units';
import { streak } from '../state/selectors';
import {
  heatmapLevelsFor,
  profileHandle,
  sessionsThisWeek,
  trainedSpan,
  volume30dKg,
} from '../stats/stats';
import { muscleHeatOver } from '../stats/muscleSets';
import {
  comparePair,
  compareDays,
  compareWeightDelta,
  posesWithBoth,
  shotFileFor,
} from '../stats/compare';
import { heatColor } from '../theme/heat';
import { mediaPathFor } from '../platform/mediaStore';
import { type ProgressEntry } from '../models/progressShot';
import { BODY_VIEW, BodyPaths } from './BodyMap';
import { photoSource } from './ProfileAvatar';
import { Ic, type IconPath } from '../icons/Ic';
import { SHARE_CARD } from '../services/shareKinds';

export { SHARE_CARD } from '../services/shareKinds';

export type ShareKind = 'streak' | 'body' | 'compare';

/**
 * The card is one SVG tree rather than React Native views, because that is
 * what makes it exportable: react-native-svg can rasterise an <Svg> with
 * `toDataURL`, and nothing in React Native can rasterise a view without a new
 * native dependency. The preview and the shared PNG are therefore the very
 * same drawing, which is a stronger guarantee than capturing a view would
 * give — if it looks right on screen it is right in the export.
 *
 * The cost is that SVG has no flexbox: every coordinate below is computed
 * once, from the Dart paddings and font sizes, and named. `L` is that layout.
 */
const L = (() => {
  const padX = 24;
  const padTop = 22;
  const padBottom = 20;
  const x0 = padX;
  const x1 = SHARE_CARD.width - padX;

  // Header: the row is as tall as the brand line; the dot centres on it.
  const headH = 16;
  const headTop = padTop;
  const headMid = headTop + headH / 2;

  // Footer, measured up from the bottom: the avatar sets the row height.
  const footH = 22;
  const footTop = SHARE_CARD.height - padBottom - footH;
  const ruleY = footTop - 10; // Dart foot marginTop
  const bodyBottom = ruleY - 14; // Dart rule marginTop
  const bodyTop = headTop + headH + 20; // Dart body marginTop

  return {
    padX,
    x0,
    x1,
    width: x1 - x0,
    headTop,
    headMid,
    footTop,
    footH,
    ruleY,
    bodyTop,
    bodyBottom,
  };
})();

/**
 * SVG places text on its baseline, and react-native-svg does not honour
 * `dominant-baseline` dependably on Android. Every label here therefore gives
 * the top of its line box and converts, using the usual ascent fraction.
 */
const baseline = (top: number, fontSize: number): number => top + fontSize * 0.78;

/** The height a line of this size occupies, for stacking the next one under it. */
const lineH = (fontSize: number): number => fontSize * 1.2;

function withAlpha(hex: string, a: number): string {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (m == null) return hex;
  return `rgba(${parseInt(m[1] as string, 16)}, ${parseInt(m[2] as string, 16)}, ${parseInt(m[3] as string, 16)}, ${a})`;
}

/**
 * The shareable summary card, ported from lib/widgets/share_cards.dart:
 * a 340x425 panel with the GymMane header, a body that depends on the kind,
 * and the handle footer. All three of Dart's kinds are here.
 *
 * `svgRef` is how the share path reaches `toDataURL`; nothing else needs it.
 */
export function ShareCard({
  kind,
  svgRef,
}: {
  kind: ShareKind;
  svgRef?: React.Ref<Svg>;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const c = useTheme();
  const t = useT();
  const locale = useLocale();
  if (data == null) return null;

  return (
    <Svg ref={svgRef} width={SHARE_CARD.width} height={SHARE_CARD.height}>
      <Defs>
        {/* Dart: a bgRaised → bg diagonal gradient behind everything. */}
        <LinearGradient id="gm-share" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={c.bgRaised} />
          <Stop offset="1" stopColor={c.bg} />
        </LinearGradient>
        <ClipPath id="gm-avatar">
          <Rect x={L.x0} y={L.footTop} width={L.footH} height={L.footH} rx={L.footH / 2} />
        </ClipPath>
      </Defs>

      <Rect
        x={0}
        y={0}
        width={SHARE_CARD.width}
        height={SHARE_CARD.height}
        rx={28}
        fill="url(#gm-share)"
        stroke={c.border}
        strokeWidth={1}
      />

      {/* Header: accent dot, wordmark, today's date on the right. */}
      <Rect x={L.x0} y={L.headMid - 4} width={8} height={8} rx={4} fill={c.accent} />
      <SvgText
        x={L.x0 + 16}
        y={L.headMid + 13 * 0.36}
        fill={c.text}
        fontSize={13}
        fontWeight="800"
        letterSpacing={0.4}
      >
        GymMane
      </SvgText>
      <SvgText
        x={L.x1}
        y={L.headMid + 11 * 0.36}
        textAnchor="end"
        fill={c.textTertiary}
        fontSize={11}
        fontWeight="500"
      >
        {shortDateYear(new Date(), locale)}
      </SvgText>

      {kind === 'streak' ? (
        <StreakBody c={c} t={t} />
      ) : kind === 'body' ? (
        <BodyBody c={c} t={t} />
      ) : (
        <CompareBody c={c} t={t} locale={locale} />
      )}

      {/* Footer: the hairline rule, the avatar and the handle. */}
      <Rect x={L.x0} y={L.ruleY} width={L.width} height={1} fill={c.border} />
      <SvgImage
        x={L.x0}
        y={L.footTop}
        width={L.footH}
        height={L.footH}
        href={photoSource(data.collections.profile.photo)}
        preserveAspectRatio="xMidYMid slice"
        clipPath="url(#gm-avatar)"
      />
      <SvgText
        x={L.x0 + L.footH + 8}
        y={L.footTop + L.footH / 2 + 11 * 0.36}
        fill={c.textTertiary}
        fontSize={11}
        fontWeight="600"
      >
        @{profileHandle(data)}
      </SvgText>
    </Svg>
  );
}

/** Dart _kicker: the small brass caps line each body opens with. */
function Kicker({ c, children }: { c: GymColors; children: string }): React.JSX.Element {
  return (
    <SvgText
      x={L.x0}
      y={baseline(L.bodyTop, 11)}
      fill={c.brass}
      fontSize={11}
      fontWeight="600"
      letterSpacing={1.5}
    >
      {children.toUpperCase()}
    </SvgText>
  );
}

const KICKER_BOTTOM = L.bodyTop + lineH(11);

function StreakBody({ c, t }: { c: GymColors; t: TFunction }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  if (data == null) return null;
  const sessions = data.collections.sessions;
  const units = new Units(data.settings);
  const heat = heatmapLevelsFor(112, sessions, []);
  const [span, spanUnit] = trainedSpan(sessions);

  // Dart bigRow: the flame is the tallest thing in it, so it sets the height.
  const rowTop = KICKER_BOTTOM + 8;
  const flame = 66;
  const rowBottom = rowTop + flame;
  // The number and its label are bottom-aligned, so they share a baseline to
  // within a pixel -- which is why they can be one <Text> with two spans and
  // the label can simply follow the number instead of needing its width.
  const bigBaseline = rowBottom - 64 * 0.22;

  const lineTop = rowBottom + 8;
  const heatTop = lineTop + lineH(12) + 12;
  const cell = 14;
  const gap = 3;
  const statsTop = heatTop + 7 * (cell + gap) + 14;
  const col = L.width / 3;

  const stats: Array<{ label: string; value: string; unit?: string; color?: string }> = [
    { label: t('shareSessionsLabel'), value: String(sessions.length) },
    { label: t('statTrained'), value: span, unit: spanUnit },
    { label: t('shareVolumeLabel'), value: units.volumeLabel(volume30dKg(sessions)), color: c.accent },
  ];

  return (
    <G>
      <Kicker c={c}>{t('consistency')}</Kicker>

      <SvgText x={L.x0} y={bigBaseline} fill={c.text} fontSize={62} fontWeight="700">
        {String(streak(data))}
        <TSpan dx={8} fontSize={12} fontWeight="600" fill={c.textSecondary}>
          {t('shareStreakLabel').toLowerCase()}
        </TSpan>
      </SvgText>

      {/* Dart's flame, right-aligned on the same row. */}
      <G transform={`translate(${L.x1 - flame}, ${rowTop}) scale(${flame / 24})`}>
        {(Ic.flame as readonly IconPath[]).map((p, i) =>
          p.fill === true ? (
            <Path key={i} d={p.d} fill={c.accent} />
          ) : (
            <Path
              key={i}
              d={p.d}
              fill="none"
              stroke={c.accent}
              strokeWidth={p.strokeWidth ?? 2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ),
        )}
      </G>

      <SvgText x={L.x0} y={baseline(lineTop, 12)} fill={c.textSecondary} fontSize={12} fontWeight="500">
        {t('sessionsLogged', { n: sessionsThisWeek(sessions, data.settings.weekStartDay) })}
      </SvgText>

      <MiniHeat heat={heat} c={c} x={L.x0} y={heatTop} cell={cell} gap={gap} />

      {stats.map((s, i) => (
        <G key={s.label}>
          <SvgText
            x={L.x0 + i * col}
            y={baseline(statsTop, 9.5)}
            fill={c.textTertiary}
            fontSize={9.5}
            fontWeight="600"
            letterSpacing={1}
          >
            {s.label}
          </SvgText>
          <SvgText
            x={L.x0 + i * col}
            y={baseline(statsTop + lineH(9.5) + 3, 20)}
            fill={s.color ?? c.text}
            fontSize={20}
            fontWeight="800"
          >
            {s.value}
            {s.unit != null ? (
              <TSpan dx={3} fontSize={11} fontWeight="700" fill={c.textSecondary}>
                {s.unit}
              </TSpan>
            ) : null}
          </SvgText>
        </G>
      ))}
    </G>
  );
}

function BodyBody({ c, t }: { c: GymColors; t: TFunction }): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  if (data == null) return null;
  const heat = muscleHeatOver(data.collections.sessions, 7);
  const tone = data.settings.heatTone;

  const titleTop = KICKER_BOTTOM + 8;
  const artTop = titleTop + lineH(22) + 6;
  const artH = L.bodyBottom - artTop;
  // Dart centres the art and keeps its aspect; the height is the binding side.
  const scale = Math.min(L.width / BODY_VIEW.width, artH / BODY_VIEW.height);
  const artW = BODY_VIEW.width * scale;

  return (
    <G>
      <Kicker c={c}>{t('shareWeekOf')}</Kicker>
      <SvgText x={L.x0} y={baseline(titleTop, 22)} fill={c.text} fontSize={22} fontWeight="700">
        {t('shareBody')}
      </SvgText>
      <G transform={`translate(${L.x0 + (L.width - artW) / 2}, ${artTop}) scale(${scale})`}>
        <BodyPaths
          baseFill={c.bgRaised}
          fillFor={(id) => heatColor(c, heat[id] ?? 0, tone)}
        />
      </G>
    </G>
  );
}

/**
 * Dart _compare: the kicker is the days apart, shouted, then the two shots,
 * their dates under them, and the bodyweight change.
 *
 * It reads the same compare state the screen does, so whatever pair and pose
 * you are looking at is what the card shows.
 */
function CompareBody({
  c,
  t,
  locale,
}: {
  c: GymColors;
  t: TFunction;
  locale: string;
}): React.JSX.Element | null {
  const data = useStore((s) => s.data);
  const fromId = useStore((s) => s.compareFromId);
  const toId = useStore((s) => s.compareToId);
  const posePick = useStore((s) => s.comparePose);
  if (data == null) return null;

  const units = new Units(data.settings);
  const pair = comparePair(data.collections.shots, fromId, toId);
  if (pair == null) {
    // Dart centres the "shoot it twice" line and draws nothing else.
    return (
      <SvgText
        x={SHARE_CARD.width / 2}
        y={(L.bodyTop + L.bodyBottom) / 2}
        textAnchor="middle"
        fill={c.textSecondary}
        fontSize={13}
        fontWeight="500"
      >
        {t('compareNeedTwo')}
      </SvgText>
    );
  }

  const poses = posesWithBoth(pair);
  const pose = poses.includes(posePick) ? posePick : (poses[0] ?? null);
  const delta = compareWeightDelta(pair, (kg) => units.toDisplayWeight(kg));

  // Measured up from the bottom of the body region, as Dart's column does:
  // the delta, then the dates, then whatever is left is the shots'.
  const deltaH = delta == null ? 0 : 8 + lineH(20);
  const datesTop = L.bodyBottom - deltaH - lineH(11);
  const shotsTop = KICKER_BOTTOM + 10;
  const shotsBottom = datesTop - 12;
  const shotW = (L.width - 10) / 2;
  const rightX = L.x0 + shotW + 10;

  return (
    <G>
      <Kicker c={c}>{t('daysApart', { n: compareDays(pair) })}</Kicker>

      <CardShot entry={pair.from} pose={pose} c={c} id="a" x={L.x0} y={shotsTop} w={shotW} h={shotsBottom - shotsTop} />
      <CardShot entry={pair.to} pose={pose} c={c} id="b" x={rightX} y={shotsTop} w={shotW} h={shotsBottom - shotsTop} />

      <SvgText x={L.x0} y={baseline(datesTop, 11)} fill={c.textTertiary} fontSize={11} fontWeight="600">
        {shortDateYear(pair.from.date, locale)}
      </SvgText>
      <SvgText
        x={L.x1}
        y={baseline(datesTop, 11)}
        textAnchor="end"
        fill={c.textTertiary}
        fontSize={11}
        fontWeight="600"
      >
        {shortDateYear(pair.to.date, locale)}
      </SvgText>

      {delta != null ? (
        <SvgText
          x={L.x0}
          y={baseline(datesTop + lineH(11) + 8, 20)}
          fill={c.accent}
          fontSize={20}
          fontWeight="700"
        >
          {`${delta > 0 ? '+' : ''}${fmt(delta)} ${units.units}`}
        </SvgText>
      ) : null}
    </G>
  );
}

/**
 * Dart _shot: no placeholder glyph on the card, unlike the screen -- a missing
 * or unreadable photo leaves the empty rounded panel, so a shared card never
 * carries a broken-image icon.
 */
function CardShot({
  entry,
  pose,
  c,
  id,
  x,
  y,
  w,
  h,
}: {
  entry: ProgressEntry;
  pose: string | null;
  c: GymColors;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}): React.JSX.Element {
  const file = shotFileFor(entry, pose);
  const uri = file == null ? null : mediaPathFor(file);
  const clip = `gm-shot-${id}`;
  return (
    <G>
      <Defs>
        <ClipPath id={clip}>
          <Rect x={x} y={y} width={w} height={h} rx={16} />
        </ClipPath>
      </Defs>
      <Rect x={x} y={y} width={w} height={h} rx={16} fill={c.bgRaised2} />
      {uri == null ? null : (
        <SvgImage
          x={x}
          y={y}
          width={w}
          height={h}
          href={{ uri }}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${clip})`}
        />
      )}
    </G>
  );
}

function MiniHeat({
  heat,
  c,
  x,
  y,
  cell,
  gap,
}: {
  heat: number[];
  c: GymColors;
  x: number;
  y: number;
  cell: number;
  gap: number;
}): React.JSX.Element {
  const color = (lvl: number): string =>
    lvl <= 0 ? c.heatEmpty : withAlpha(c.accent, [0.3, 0.5, 0.75, 1][lvl - 1] ?? 1);
  return (
    <G>
      {heat.map((lvl, i) => (
        <Rect
          key={i}
          x={x + Math.floor(i / 7) * (cell + gap)}
          y={y + (i % 7) * (cell + gap)}
          width={cell}
          height={cell}
          rx={3}
          fill={color(lvl)}
        />
      ))}
    </G>
  );
}
