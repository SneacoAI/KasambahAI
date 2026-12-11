import { describe, expect, it } from 'vitest';

import { greeting, helperDayLine, ownerDayLine, shortName } from '@/domain/greeting';
import { centavosToInput, compareSpending, formatPeso, parsePesoInput } from '@/domain/money';

describe('money', () => {
  it('parses peso text straight to centavos, with no float arithmetic', () => {
    expect(parsePesoInput('850')).toBe(85000);
    expect(parsePesoInput('1,250.50')).toBe(125050);
    expect(parsePesoInput('₱ 85.5')).toBe(8550);
    expect(parsePesoInput('0.07')).toBe(7);
    // 19.99 * 100 is 1998.9999999999998 in floating point; this must still be exact.
    expect(parsePesoInput('19.99')).toBe(1999);
    expect(parsePesoInput('1005.01')).toBe(100501);
  });

  it('refuses anything that is not a positive amount with at most two decimals', () => {
    for (const bad of ['', '0', '0.00', '-5', '12.345', 'abc', '1e3', '12.', '.5', '1 000 000 000 000']) {
      expect(parsePesoInput(bad), bad).toBeNull();
    }
  });

  it('formats centavos, including the server text form', () => {
    expect(formatPeso(85000)).toBe('₱850.00');
    expect(formatPeso(125050)).toBe('₱1,250.50');
    expect(formatPeso('7')).toBe('₱0.07');
    expect(formatPeso(0)).toBe('₱0.00');
    expect(formatPeso(123456789012)).toBe('₱1,234,567,890.12');
    expect(centavosToInput(125050)).toBe('1250.50');
    expect(parsePesoInput(centavosToInput(100501))).toBe(100501);
  });

  it('rejects ambiguous separators instead of changing the entered amount', () => {
    for (const bad of ['1,5', '12,34', '1,,000', ',100', '100,', '1 5', '8₱50', '1.2,5']) {
      expect(parsePesoInput(bad), bad).toBeNull();
    }
    expect(parsePesoInput(' ₱ 1,250.50 ')).toBe(125050);
  });

  it('compares with last month without ever dividing by zero', () => {
    expect(compareSpending(0, 0)).toEqual({ kind: 'none' });
    expect(compareSpending(5000, 0)).toEqual({ kind: 'new' });
    expect(compareSpending(5000, 5000)).toEqual({ kind: 'same' });
    expect(compareSpending(15000, 10000)).toEqual({ kind: 'up', percent: 50 });
    expect(compareSpending(7500, 10000)).toEqual({ kind: 'down', percent: 25 });
    expect(compareSpending(0, 10000)).toEqual({ kind: 'down', percent: 100 });
  });
});

describe('greeting', () => {
  it('uses a first name, keeping a Filipino honorific with it', () => {
    expect(shortName('Carmen Reyes')).toBe('Carmen');
    expect(shortName('Ate Lorna Dizon')).toBe('Ate Lorna');
    expect(shortName('  Kuya   Jun ')).toBe('Kuya Jun');
    expect(shortName('')).toBe('');
    expect(shortName(null)).toBe('');
  });

  it('greets by the household clock, not the phone clock', () => {
    // 23:30 UTC on the 13th is 7:30 in the morning of the 14th in Manila.
    const at = new Date('2026-11-13T23:30:00Z');
    expect(greeting('Asia/Manila', 'Carmen Reyes', 'en', at)).toBe('Good morning, Carmen.');
    expect(greeting('Asia/Manila', 'Ate Lorna', 'fil', new Date('2026-11-14T06:00:00Z'))).toBe('Magandang hapon, Ate Lorna.');
    expect(greeting('Asia/Manila', null, 'en', new Date('2026-11-14T12:00:00Z'))).toBe('Good evening.');
  });

  it('says the state of the day in one sentence', () => {
    expect(ownerDayLine(0, 0)).toBe('Nothing is due today.');
    expect(ownerDayLine(0, 1)).toBe('One chore today.');
    expect(ownerDayLine(2, 3)).toBe('Two of three done.');
    expect(ownerDayLine(3, 3)).toBe('All three done today.');
    expect(ownerDayLine(12, 14)).toBe('12 of 14 done.');
    expect(helperDayLine(0, 0)).toBe('No chores today.');
    expect(helperDayLine(0, 2)).toBe('Tapos na lahat. All done.');
    expect(helperDayLine(1, 2)).toBe('One left today.');
  });
});
