import { describe, expect, it } from 'vitest';

import { formatQuantity, milliToText, parseQuantity, stockState, toMilli } from '@/domain/quantity';

describe('pantry quantities', () => {
  it('keeps decimals exact by working in thousandths', () => {
    expect(toMilli('0.1')! + toMilli('0.2')!).toBe(300);
    expect(toMilli('2.5')).toBe(2500);
    expect(toMilli('0.500')).toBe(500);
    expect(milliToText(2500)).toBe('2.500');
    expect(milliToText(toMilli('0.5')! + toMilli('2')!)).toBe('2.500');
  });

  it('refuses negatives, more than three decimals and text', () => {
    for (const bad of ['-1', '1.2345', 'abc', '1e3', '', '.5', '1.', '1234567']) expect(toMilli(bad), bad).toBeNull();
  });

  it('checks what was typed against the unit', () => {
    expect(parseQuantity('2.5', 'kg')).toEqual({ ok: true, milli: 2500, text: '2.500' });
    expect(parseQuantity('1.5', 'pc')).toEqual({ ok: false, problem: 'whole_only' });
    expect(parseQuantity('3', 'pc')).toEqual({ ok: true, milli: 3000, text: '3.000' });
    expect(parseQuantity('', 'kg')).toEqual({ ok: false, problem: 'required' });
    expect(parseQuantity('0', 'kg', false)).toEqual({ ok: false, problem: 'invalid' });
    expect(parseQuantity('0', 'kg')).toEqual({ ok: true, milli: 0, text: '0.000' });
  });

  it('validates grouping and matches the server quantity limit', () => {
    for (const bad of ['1,5', '12,34', '1,,000', ',100', '100,', '1.2,5', '999999.001']) {
      expect(toMilli(bad), bad).toBeNull();
    }
    expect(toMilli('1,250.500')).toBe(1250500);
    expect(toMilli('999999')).toBe(999999000);
  });

  it('always shows the unit and drops trailing zeros', () => {
    expect(formatQuantity('0.500', 'kg')).toBe('0.5 kg');
    expect(formatQuantity('3.000', 'pc')).toBe('3 pc');
    expect(formatQuantity('2.125', 'L')).toBe('2.125 L');
    expect(formatQuantity(null, 'kg')).toBe('—');
  });

  it('derives stock state from the item own threshold', () => {
    expect(stockState('0.000', '1.000')).toBe('out');
    expect(stockState('0.500', '1.000')).toBe('low');
    expect(stockState('1.000', '1.000')).toBe('low');
    expect(stockState('1.001', '1.000')).toBe('in');
    expect(stockState('5.000', '0.000')).toBe('in');
  });
});
