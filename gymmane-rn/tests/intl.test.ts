import { setIntlLocale, decimalSeparator, decimalText } from '../src/i18n/intl';
import { fmt } from '../src/utils/num';
import {
  weekdayName,
  weekdayShort,
  weekdayInitial,
  monthShort,
  monthName,
  monthYear,
  shortDate,
  shortDateYear,
  longDate,
  fullDate,
} from '../src/utils/dates';

afterEach(() => setIntlLocale('en'));

describe('locale-aware numbers', () => {
  test('English keeps the dot', () => {
    setIntlLocale('en');
    expect(decimalSeparator()).toBe('.');
    expect(fmt(62.5)).toBe('62.5');
    expect(fmt(60)).toBe('60');
  });

  test('German and Spanish use a comma, as Dart decimalText does', () => {
    setIntlLocale('de');
    expect(decimalSeparator()).toBe(',');
    expect(fmt(62.5)).toBe('62,5');
    expect(decimalText('2.5 kg')).toBe('2,5 kg');

    setIntlLocale('es');
    expect(fmt(1.25)).toBe('1,25');
  });

  test('whole numbers never pick up a separator', () => {
    setIntlLocale('de');
    expect(fmt(100)).toBe('100');
    expect(fmt(0)).toBe('0');
    expect(fmt(-20)).toBe('-20');
  });

  test('only the first dot is swapped, like replaceFirst in Dart', () => {
    setIntlLocale('de');
    expect(decimalText('1.2.3')).toBe('1,2.3');
  });
});

describe('locale-aware dates', () => {
  // 12 Nov 2026 is a Thursday
  const d = new Date(2026, 10, 12);

  test('English weekday and month forms', () => {
    setIntlLocale('en');
    expect(weekdayName(4)).toBe('Thursday');
    expect(weekdayShort(4)).toBe('Thu');
    expect(weekdayInitial(4)).toBe('T');
    expect(monthShort(11)).toBe('Nov');
    expect(monthName(11)).toBe('November');
  });

  test('weekday 1..7 maps Monday..Sunday', () => {
    setIntlLocale('en');
    expect(weekdayName(1)).toBe('Monday');
    expect(weekdayName(7)).toBe('Sunday');
  });

  test('shortDate has no year and shortDateYear does', () => {
    setIntlLocale('en');
    expect(shortDate(d)).toBe('Nov 12');
    expect(shortDateYear(d)).toBe('Nov 12, 2026');
  });

  test('longDate and fullDate compose the way Dart does', () => {
    setIntlLocale('en');
    expect(longDate(d)).toBe('Thursday, Nov 12');
    expect(fullDate(d)).toBe('Thursday, Nov 12, 2026');
  });

  test('another language actually changes the words', () => {
    setIntlLocale('es');
    const name = weekdayName(4);
    expect(name).not.toBe('Thursday');
    expect(name.toLowerCase()).toContain('jueves');
    expect(monthName(11).toLowerCase()).toContain('noviembre');
    // Dart capitalises these, and Spanish lowercases them by default
    expect(name[0]).toBe(name[0]!.toUpperCase());
  });

  test('monthYear is capitalised', () => {
    setIntlLocale('en');
    expect(monthYear(d)).toBe('November 2026');
  });
});
