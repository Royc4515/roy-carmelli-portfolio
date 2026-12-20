import { describe, it, expect } from 'vitest';
import { festiveFor, hebrewDate } from './calendar';

/** A local date at a given hour (months are 1-based here). */
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

describe('hebrewDate', () => {
  it('reads the Hebrew calendar from Intl', () => {
    expect(hebrewDate(at(2026, 12, 5))).toEqual({ day: 25, month: 'Kislev' });
    expect(hebrewDate(at(2027, 3, 23))).toEqual({ day: 14, month: 'Adar II' });
  });
});

describe('festiveFor', () => {
  it('counts the days of Hanukkah across the month end', () => {
    expect(festiveFor(at(2026, 12, 4))).toBeNull(); // a Friday morning, the day before
    expect(festiveFor(at(2026, 12, 5))).toEqual({ key: 'hanukkah', label: 'Hanukkah, day 1', count: 1 });
    expect(festiveFor(at(2026, 12, 12))?.count).toBe(8);
    expect(festiveFor(at(2026, 12, 13))?.key).not.toBe('hanukkah');
  });

  it('puts Purim in Adar II in a leap year, not in Adar I', () => {
    expect(festiveFor(at(2027, 3, 23))?.key).toBe('purim');
    expect(festiveFor(at(2027, 2, 21))).toBeNull(); // 14 Adar I 5787, a Sunday
    expect(festiveFor(at(2026, 3, 3))?.key).toBe('purim'); // 14 Adar 5786, not a leap year
  });

  it('covers the seven days of Sukkot', () => {
    expect(festiveFor(at(2026, 9, 26))?.key).toBe('sukkot');
    expect(festiveFor(at(2026, 10, 2))?.key).toBe('sukkot');
    expect(festiveFor(at(2026, 10, 5))).toBeNull(); // a Monday after the festival
  });

  it('follows the official shifts of Independence Day', () => {
    expect(festiveFor(at(2027, 5, 12))?.key).toBe('independence'); // 5 Iyar on a Wednesday: no shift
    // 5 Iyar 5788 is Monday 1 May 2028: observed on Tuesday 2 May (Memorial Day moves with it).
    expect(festiveFor(at(2028, 5, 1))?.key).toBe('yomhazikaron');
    expect(festiveFor(at(2028, 5, 2))?.key).toBe('independence');
    // 5 Iyar 5785 was Saturday 3 May 2025: observed on Thursday 1 May.
    expect(festiveFor(at(2025, 5, 1))?.key).toBe('independence');
    expect(festiveFor(at(2025, 5, 3, 10))?.key).toBe('shabbat');
  });

  it('marks the High Holidays and Simchat Torah in Tishri', () => {
    expect(festiveFor(at(2026, 9, 11))).toBeNull(); // 29 Elul, a Friday morning
    expect(festiveFor(at(2026, 9, 12))).toEqual({ key: 'roshhashanah', label: 'Rosh Hashanah', count: 0 }); // a Saturday: the holiday wins
    expect(festiveFor(at(2026, 9, 13))?.key).toBe('roshhashanah');
    expect(festiveFor(at(2026, 9, 14))).toBeNull();
    expect(festiveFor(at(2026, 9, 21))?.key).toBe('yomkippur');
    expect(festiveFor(at(2026, 10, 3))?.key).toBe('simchattorah'); // 22 Tishri, one day in Israel
  });

  it('marks Tu BiShvat, the seven days of Passover and Shavuot', () => {
    expect(festiveFor(at(2027, 1, 23))?.key).toBe('tubishvat');
    expect(festiveFor(at(2027, 4, 21))).toBeNull(); // Seder night's day, 14 Nisan
    expect(festiveFor(at(2027, 4, 22))?.key).toBe('pesach');
    expect(festiveFor(at(2027, 4, 28))?.key).toBe('pesach');
    expect(festiveFor(at(2027, 4, 29))).toBeNull(); // 22 Nisan: an eighth day only abroad
    expect(festiveFor(at(2027, 6, 11))?.key).toBe('shavuot');
    expect(festiveFor(at(2027, 6, 12, 11))?.key).toBe('shabbat'); // 7 Sivan: one day in Israel
  });

  it('moves Yom HaShoah off Friday and Sunday as the law does', () => {
    expect(festiveFor(at(2027, 5, 4))?.key).toBe('yomhashoah'); // 27 Nisan on a Tuesday
    // 27 Nisan 5785 was Friday 25 April 2025: held on Thursday 24 April.
    expect(festiveFor(at(2025, 4, 24))?.key).toBe('yomhashoah');
    expect(festiveFor(at(2025, 4, 25))).toBeNull();
    // 27 Nisan 5788 is Sunday 23 April 2028: held on Monday 24 April.
    expect(festiveFor(at(2028, 4, 23))).toBeNull();
    expect(festiveFor(at(2028, 4, 24))?.key).toBe('yomhashoah');
  });

  it('keeps Memorial Day on the day before Independence Day, shifts and all', () => {
    expect(festiveFor(at(2027, 5, 11))?.key).toBe('yomhazikaron');
    expect(festiveFor(at(2027, 5, 12))?.key).toBe('independence');
    // 5 Iyar 5789 is Friday 20 April 2029: Independence Day Thursday, Memorial Day Wednesday.
    expect(festiveFor(at(2029, 4, 18))?.key).toBe('yomhazikaron');
    expect(festiveFor(at(2029, 4, 19))?.key).toBe('independence');
    expect(festiveFor(at(2029, 4, 20))).toBeNull();
  });

  it('marks Lag BaOmer and Jerusalem Day in Iyar, and lights no bonfire on Shabbat', () => {
    expect(festiveFor(at(2027, 5, 25))?.key).toBe('lagbaomer');
    expect(festiveFor(at(2027, 6, 4))?.key).toBe('yomyerushalayim');
    // 18 Iyar 5805 is Friday 5 May 2045: the bonfire until candle lighting, then Shabbat.
    expect(festiveFor(at(2045, 5, 5, 12), 19.3)?.key).toBe('lagbaomer');
    expect(festiveFor(at(2045, 5, 5, 19, 30), 19.3)?.key).toBe('shabbat');
  });

  it('keeps Shabbat by the local sunset', () => {
    // Friday 20 November 2026, sunset 16:39 (16.65).
    expect(festiveFor(at(2026, 11, 20, 15, 0), 16.65)).toBeNull();
    expect(festiveFor(at(2026, 11, 20, 16, 30), 16.65)?.key).toBe('shabbat');
    expect(festiveFor(at(2026, 11, 21, 10, 0), 16.65)?.key).toBe('shabbat');
    expect(festiveFor(at(2026, 11, 21, 17, 10), 16.65)?.key).toBe('shabbat');
    expect(festiveFor(at(2026, 11, 21, 17, 30), 16.65)).toBeNull();
  });

  it('keeps the birthday on 29 July, but never on the fast of Av or over Shabbat', () => {
    expect(festiveFor(at(2027, 7, 29))).toEqual({ key: 'birthday', label: "Roy's birthday", count: 0 });
    expect(festiveFor(at(2027, 7, 28))).toBeNull();
    // 29 July 2031 is 9 Av itself: nothing to celebrate.
    expect(festiveFor(at(2031, 7, 29))).toBeNull();
    // 29 July 2028 is a Saturday: Shabbat wins by day, the birthday shows once it is out.
    expect(festiveFor(at(2028, 7, 29, 11))?.key).toBe('shabbat');
    expect(festiveFor(at(2028, 7, 29, 21), 19.7)?.key).toBe('birthday');
  });

  it('is null on an ordinary weekday', () => {
    expect(festiveFor(at(2026, 11, 17))).toBeNull();
  });
});
