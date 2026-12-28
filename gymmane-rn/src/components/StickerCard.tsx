import React from 'react';
import { Circle, G, Image as SvgImage, Path, Rect, Text as SvgText } from 'react-native-svg';
import { type TFunction } from '../i18n/useT';
import { Ic, type IconPath } from '../icons/Ic';
import { STICKER_WIDTHS, isLightSwatch } from '../services/sticker';

const RUNNER = require('../../assets/img/runner.png');

/**
 * What the sticker draws. The screen gathers it so this file stays a drawing
 * and nothing else — it reads no store and no units.
 */
export interface StickerData {
  /** `durationClock`, `volumeLabel`, `setCount`. */
  duration: string;
  volume: string;
  sets: string;
  exerciseCount: number;
  prs: number;
  /** Dart `_dateLine`: long date · time. Layout 5's streak body wants the date alone. */
  dateLine: string;
  dateOnly: string;
  /** Dart layout 4: name and top set per exercise, in session order. */
  exercises: readonly { name: string; best: string }[];
  /** Streak body. */
  streakDays: number;
  weekTrained: readonly boolean[];
  weekTrainedCount: number;
  todayIndex: number;
  weekInitials: readonly string[];
}

/**
 * The sticker, ported from `_Sticker` in lib/screens/sticker_screen.dart —
 * all six layouts of both bodies, which is every one the controls can reach.
 *
 * It is SVG rather than views for the reason ShareCard is: react-native-svg
 * can rasterise an `<Svg>` with `toDataURL`, and nothing in React Native can
 * rasterise a view without a new native dependency. The stage the user drags
 * the sticker around and the PNG that leaves the app are then the same
 * drawing, and `transform` on a `<G>` is exactly Dart's
 * Transform.rotate(Transform.scale(...)).
 *
 * The cost is that SVG has no flexbox: Flutter measures text and this cannot,
 * so every coordinate below is computed from Dart's paddings and font sizes,
 * and the few places Dart relies on measurement — a right-aligned top set, a
 * FittedBox, an ellipsis — use `estWidth` below. That is an estimate, and it
 * is the one thing in this file that can be visibly off.
 */

/** Text baselines. Flutter positions a line by its top; SVG by its baseline. */
const base = (top: number, size: number): number => top + size * 0.78;
const lineH = (size: number): number => size * 1.2;

/**
 * Rough advance width for the app's font at a given size. The heavy weights
 * the sticker uses run near 0.6 em; this is only ever used to decide where
 * something ends, never where the drawing starts, so erring wide costs a few
 * pixels of gap and erring narrow runs two things together.
 */
function estWidth(s: string, size: number, spacing = 0): number {
  return s.length * size * 0.6 + spacing * Math.max(0, s.length - 1);
}

/** Dart's `maxLines: 1, overflow: ellipsis`, done by estimate. */
function clip(s: string, size: number, maxW: number): string {
  if (estWidth(s, size) <= maxW) return s;
  let out = s;
  while (out.length > 1 && estWidth(`${out}…`, size) > maxW) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

export function StickerCard({
  data,
  layout,
  streak,
  showDate,
  color,
  t,
  x = 0,
  y: cy = 0,
  scale = 1,
  turn = 0,
}: {
  data: StickerData;
  layout: number;
  streak: boolean;
  showDate: boolean;
  color: string;
  t: TFunction;
  /**
   * Where its centre sits on the stage, and how it is turned — Dart's
   * Positioned + FractionalTranslation(-0.5,-0.5) + Transform.rotate +
   * Transform.scale, which together scale and rotate about that point.
   * `turn` is in degrees here; Dart's gesture gives radians.
   */
  x?: number;
  y?: number;
  scale?: number;
  turn?: number;
}): React.JSX.Element {
  const n = Math.min(Math.max(Math.round(layout), 0), 5);
  const w = STICKER_WIDTHS[n] as number;
  const light = isLightSwatch(color);
  /** Dart `_panel` wraps layout 3 of both bodies. */
  const panel = n === 3;
  const pad = panel ? 18 : 0;
  /** Content width inside the panel; Dart's SizedBox width is the outer one. */
  const cw = w - pad * 2;

  const out: React.JSX.Element[] = [];
  let y = panel ? 16 : 0;
  let k = 0;
  const key = (): string => `s${k++}`;

  const text = (
    s: string,
    x: number,
    top: number,
    size: number,
    weight: string,
    opacity = 1,
    spacing = 0,
    anchor: 'start' | 'middle' | 'end' = 'start',
  ): void => {
    out.push(
      <SvgText
        key={key()}
        x={pad + x}
        y={base(top, size)}
        fontSize={size}
        fontWeight={weight}
        fill={color}
        fillOpacity={opacity}
        letterSpacing={spacing}
        textAnchor={anchor}
      >
        {s}
      </SvgText>,
    );
  };

  /** A line on its own, advancing the cursor. Centred lines use the midline. */
  const line = (
    s: string,
    size: number,
    weight: string,
    opacity: number,
    centred: boolean,
    spacing = 0,
  ): void => {
    text(s, centred ? cw / 2 : 0, y, size, weight, opacity, spacing, centred ? 'middle' : 'start');
    y += lineH(size);
  };

  /** Dart `_kicker`. */
  const kicker = (s: string, centred = false): void =>
    line(s.toUpperCase(), 10.5, '800', 0.75, centred, 2.2);

  /** Dart `_date`, drawn only when the Date pill is on. `gap` is Dart's. */
  const date = (centred = false, gap = 3): void => {
    if (!showDate) return;
    y += gap;
    line(data.dateLine, 12, '600', 0.75, centred);
  };

  /** Dart `_stat`: a 9.5 label, 2 of gap, then the value. */
  const stat = (label: string, value: string, size: number, x = 0, top = y): void => {
    text(label.toUpperCase(), x, top, 9.5, '700', 0.7, 1.5);
    text(value, x, top + lineH(9.5) + 2, size, '900');
  };
  const statH = (size: number): number => lineH(9.5) + 2 + lineH(size);

  /** Dart `_mark`: the runner glyph tinted to the swatch, then the wordmark. */
  const mark = (size = 12, x = 0, top = y): number => {
    const glyph = size + 5;
    out.push(
      <SvgImage
        key={key()}
        x={pad + x}
        y={top}
        width={glyph}
        height={glyph}
        href={RUNNER}
        preserveAspectRatio="xMidYMid meet"
        opacity={0.9}
      />,
    );
    text('GymMane', x + glyph + 5, top + (glyph - size) / 2, size, '900', 0.9, 0.2);
    return glyph;
  };
  const markW = (size = 12): number => size + 5 + 5 + estWidth('GymMane', size, 0.2);
  /** The same row, centred as a whole, which is what Dart's centred Columns do. */
  const markCentred = (size = 12): void => {
    y += mark(size, (cw - markW(size)) / 2);
  };
  const markLeft = (size = 12): void => {
    y += mark(size, 0);
  };

  /** Dart `_prs`. */
  const prs = (centred = false): void => {
    if (data.prs <= 0) return;
    line(t('prCount', { n: data.prs }), 12, '800', 0.9, centred);
  };

  /** Dart's flame, as the app's own path rather than the icon font. */
  const flame = (size: number, x: number, top: number): void => {
    out.push(
      <G key={key()} transform={`translate(${pad + x}, ${top}) scale(${size / 24})`}>
        {(Ic.flame as readonly IconPath[]).map((p, i) => (
          <Path key={i} d={p.d} fill={color} />
        ))}
      </G>,
    );
  };

  /** Dart `big(size)`: the flame at 0.7x beside the streak count. */
  const bigW = (size: number): number =>
    size * 0.7 + 6 + estWidth(String(data.streakDays), size);
  const big = (size: number, x = 0, top = y): number => {
    const f = size * 0.7;
    const h = Math.max(size, f);
    flame(f, x, top + (h - f) / 2);
    text(String(data.streakDays), x + f + 6, top + (h - size) / 2, size, '900');
    return h;
  };

  /**
   * Dart's week row: seven dots with their weekday initial under them, filled
   * when that day was trained, and a brighter ring on today.
   */
  const weekW = (dot: number, gap: number): number => (dot + gap * 2) * 7;
  const week = (dot = 20, gap = 4, x = 0, top = y): number => {
    const step = dot + gap * 2;
    for (let i = 0; i < 7; i++) {
      const cx = pad + x + step * i + step / 2;
      out.push(
        <Circle
          key={key()}
          cx={cx}
          cy={top + dot / 2}
          r={dot / 2 - 0.8}
          fill={data.weekTrained[i] === true ? color : 'none'}
          stroke={color}
          strokeOpacity={i === data.todayIndex ? 0.95 : 0.4}
          strokeWidth={1.6}
        />,
        <SvgText
          key={key()}
          x={cx}
          y={base(top + dot + 5, 9.5)}
          fontSize={9.5}
          fontWeight="700"
          fill={color}
          fillOpacity={0.7}
          textAnchor="middle"
        >
          {(data.weekInitials[i] ?? '').toUpperCase()}
        </SvgText>,
      );
    }
    return dot + 5 + lineH(9.5);
  };

  /** A rule: Dart's 1px Containers at alpha 0.3 / 0.35. */
  const rule = (x: number, top: number, width: number, height: number, alpha: number): void => {
    out.push(
      <Rect
        key={key()}
        x={pad + x}
        y={top}
        width={width}
        height={height}
        fill={color}
        fillOpacity={alpha}
      />,
    );
  };

  // ------------------------------------------------------------- the bodies
  if (!streak) {
    switch (n) {
      case 1: {
        kicker(t('stickerWorkout'));
        date();
        y += 14;
        const col = cw / 3;
        stat(t('duration'), data.duration, 24, 0);
        stat(t('volume'), data.volume, 24, col);
        stat(t('setsCaps'), data.sets, 24, col * 2);
        y += statH(24);
        if (data.prs > 0) {
          y += 10;
          prs();
        }
        y += 14;
        markLeft();
        break;
      }
      case 2: {
        kicker(t('stickerWorkout'), true);
        date(true);
        y += 6;
        // Dart wraps the volume in a FittedBox, which shrinks it to the
        // sticker's width rather than letting it overflow.
        const big64 = Math.min(64, (64 * cw) / Math.max(1, estWidth(data.volume, 64)));
        line(data.volume, big64, '900', 1, true);
        y += 6;
        line(
          `${data.duration}  ·  ${data.sets} ${t('setsCaps').toLowerCase()}`,
          15,
          '700',
          0.85,
          true,
        );
        if (data.prs > 0) {
          y += 6;
          prs(true);
        }
        y += 14;
        markCentred();
        break;
      }
      case 3: {
        // Dart: the kicker takes the row and the mark sits at its right.
        const mw = markW(11);
        text(t('stickerWorkout').toUpperCase(), 0, y, 10.5, '800', 0.75, 2.2);
        mark(11, cw - mw, y - 2);
        y += Math.max(lineH(10.5), 16);
        date(false, 4);
        y += 16;
        const half = cw / 2;
        stat(t('duration'), data.duration, 26, 0);
        stat(t('volume'), data.volume, 26, half);
        y += statH(26) + 14;
        stat(t('setsCaps'), data.sets, 26, 0);
        stat(t('exercises'), String(data.exerciseCount), 26, half);
        y += statH(26);
        if (data.prs > 0) {
          y += 12;
          prs();
        }
        break;
      }
      case 4: {
        kicker(t('stickerWorkout'));
        date();
        y += 12;
        const shown = data.exercises.slice(0, 5);
        const more = data.exercises.length - shown.length;
        for (const e of shown) {
          const bw = estWidth(e.best, 12.5);
          text(clip(e.name, 14, cw - bw - 10), 0, y, 14, '800');
          // Dart aligns the two on their baseline, so the smaller one is
          // placed against the bigger one's baseline rather than its top.
          text(e.best, cw, y + (14 - 12.5) * 0.78, 12.5, '700', 0.8, 0, 'end');
          y += lineH(14) + 7;
        }
        if (more > 0) {
          line(`+${more}`, 12, '700', 0.7, false);
          y += 7;
        }
        rule(0, y, cw, 1, 0.3);
        y += 1 + 9;
        line(
          `${data.duration}  ·  ${data.volume}  ·  ${data.sets} ${t('setsCaps').toLowerCase()}`,
          12.5,
          '800',
          0.9,
          false,
        );
        y += 12;
        markLeft();
        break;
      }
      case 5: {
        const mw = markW(11);
        const glyph = mark(11, 0, y);
        if (showDate) {
          text(
            clip(data.dateLine, 11, cw - mw - 10),
            mw + 10,
            y + (glyph - 11) / 2,
            11,
            '600',
            0.7,
          );
        }
        y += glyph + 10;
        // Three stats with a hairline between them: Dart puts the rule
        // immediately after each of the first two columns, then 12 of gap.
        const col = (cw - 2 - 24) / 3;
        const top = y;
        stat(t('duration'), data.duration, 21, 0, top);
        rule(col, top, 1, 30, 0.35);
        stat(t('volume'), data.volume, 21, col + 13, top);
        rule(col * 2 + 13, top, 1, 30, 0.35);
        stat(t('setsCaps'), data.sets, 21, col * 2 + 26, top);
        y = top + Math.max(statH(21), 30);
        break;
      }
      default: {
        kicker(t('stickerWorkout'));
        date();
        y += 16;
        stat(t('duration'), data.duration, 34);
        y += statH(34) + 12;
        stat(t('volume'), data.volume, 34);
        y += statH(34) + 12;
        stat(t('setsCaps'), data.sets, 34);
        y += statH(34);
        if (data.prs > 0) {
          y += 12;
          prs();
        }
        y += 16;
        markLeft();
      }
    }
  } else {
    const label = t('shareStreakLabel');
    switch (n) {
      case 1: {
        kicker(t('stickerStreak'));
        date();
        y += 10;
        const h = big(46);
        // Dart's Row centres the label against the flame row.
        text(label, bigW(46) + 12, y + (h - 10.5) / 2, 10.5, '800', 0.75, 1.4);
        y += h + 14;
        y += week(20, 4);
        y += 14;
        markLeft();
        break;
      }
      case 2: {
        kicker(t('stickerStreak'), true);
        date(true);
        y += 8;
        flame(46, (cw - 46) / 2, y);
        y += 46;
        line(String(data.streakDays), 96, '900', 1, true);
        line(label, 10.5, '800', 0.75, true, 1.4);
        y += 16;
        markCentred();
        break;
      }
      case 3: {
        const mw = markW(11);
        text(t('stickerStreak').toUpperCase(), 0, y, 10.5, '800', 0.75, 2.2);
        mark(11, cw - mw, y - 2);
        y += Math.max(lineH(10.5), 16);
        date(false, 4);
        y += 12;
        y += big(50);
        y += 2;
        line(label, 10.5, '800', 0.75, false, 1.4);
        y += 14;
        y += week(18, 3.5);
        break;
      }
      case 4: {
        kicker(t('stickerWeek'), true);
        date(true);
        y += 14;
        y += week(26, 5, (cw - weekW(26, 5)) / 2);
        y += 14;
        line(t('streakDays', { n: data.streakDays }), 13, '800', 0.9, true);
        y += 14;
        markCentred();
        break;
      }
      case 5: {
        const mw = markW(11);
        const glyph = mark(11, 0, y);
        if (showDate) {
          text(
            clip(data.dateOnly, 11, cw - mw - 10),
            mw + 10,
            y + (glyph - 11) / 2,
            11,
            '600',
            0.7,
          );
        }
        y += glyph + 10;
        const top = y;
        const h = big(30, 0, top);
        const bw = bigW(30);
        text(label, bw + 10, top + (h - 10.5) / 2, 10.5, '800', 0.75, 1.4);
        // The count sits at the right behind a hairline, as Dart's Row does.
        const countW = 70;
        rule(cw - countW - 13, top + (h - 26) / 2, 1, 26, 0.35);
        stat(t('stickerWeek'), `${data.weekTrainedCount}/7`, 22, cw - countW, top);
        y = top + Math.max(h, statH(22));
        break;
      }
      default: {
        kicker(t('stickerStreak'));
        date();
        y += 12;
        y += big(64);
        y += 2;
        line(label, 10.5, '800', 0.75, false, 1.4);
        y += 16;
        y += week(18, 3);
        y += 16;
        markLeft();
      }
    }
  }

  const height = panel ? y + 16 : y;

  return (
    <G
      transform={
        `translate(${x}, ${cy}) rotate(${turn}) scale(${scale}) ` +
        `translate(${-w / 2}, ${-height / 2})`
      }
    >
      {/* Dart `_panel`: a translucent plate under layout 3, black behind a
          pale sticker and white behind a dark one. */}
      {panel ? (
        <>
          <Rect
            x={0}
            y={0}
            width={w}
            height={height}
            rx={24}
            fill={light ? '#000000' : '#FFFFFF'}
            fillOpacity={0.34}
          />
          <Rect
            x={0.5}
            y={0.5}
            width={w - 1}
            height={height - 1}
            rx={23.5}
            fill="none"
            stroke={color}
            strokeOpacity={0.18}
          />
        </>
      ) : null}
      {out}
    </G>
  );
}

/** The sticker's own size, so the stage can place it by its centre. */
export function stickerSize(layout: number): number {
  return STICKER_WIDTHS[Math.min(Math.max(Math.round(layout), 0), 5)] as number;
}
