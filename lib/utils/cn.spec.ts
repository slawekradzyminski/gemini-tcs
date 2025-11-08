import { describe, expect, it } from 'vitest';
import { cn } from './cn';

describe('cn', () => {
  it('joins string classes', () => {
    const result = cn('class1', 'class2', 'class3');
    expect(result).toBe('class1 class2 class3');
  });

  it('filters out falsy values', () => {
    const result = cn('class1', false, null, undefined, 'class2');
    expect(result).toBe('class1 class2');
  });

  it('handles empty input', () => {
    const result = cn();
    expect(result).toBe('');
  });

  it('handles single class', () => {
    const result = cn('single-class');
    expect(result).toBe('single-class');
  });

  it('handles mixed truthy and falsy values', () => {
    const result = cn('valid', '', false, 'another', null);
    expect(result).toBe('valid another');
  });

  it('filters out zero as falsy value', () => {
    const result = cn('class1', 0, 'class2');
    expect(result).toBe('class1 class2');
  });

  it('converts numbers to strings', () => {
    const result = cn('class', 123);
    expect(result).toBe('class 123');
  });
});
