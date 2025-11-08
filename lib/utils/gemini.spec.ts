import { describe, expect, it } from 'vitest';
import { extractTextFromChunk, coerceJson } from './gemini';

describe('extractTextFromChunk', () => {
  it('extracts text from valid chunk structure', () => {
    const chunk = {
      candidates: [
        {
          content: {
            parts: [
              { text: 'Hello' },
              { text: ' World' },
            ],
          },
        },
      ],
    };

    const result = extractTextFromChunk(chunk);
    expect(result).toBe('Hello World');
  });

  it('returns empty string for chunk without candidates', () => {
    const chunk = { someOtherField: 'value' };
    const result = extractTextFromChunk(chunk);
    expect(result).toBe('');
  });

  it('returns empty string for chunk with empty candidates', () => {
    const chunk = { candidates: [] };
    const result = extractTextFromChunk(chunk);
    expect(result).toBe('');
  });

  it('returns empty string for null or undefined chunk', () => {
    expect(extractTextFromChunk(null)).toBe('');
    expect(extractTextFromChunk(undefined)).toBe('');
  });

  it('handles parts without text property', () => {
    const chunk = {
      candidates: [
        {
          content: {
            parts: [
              { text: 'Valid' },
              { otherProp: 'ignored' },
            ],
          },
        },
      ],
    };

    const result = extractTextFromChunk(chunk);
    expect(result).toBe('Valid');
  });
});

describe('coerceJson', () => {
  it('parses valid JSON string', () => {
    const json = '{"key": "value"}';
    const result = coerceJson(json);
    expect(result).toEqual({ key: 'value' });
  });

  it('extracts JSON from text with extra content', () => {
    const text = 'Here is some text {"key": "value"} and more text';
    const result = coerceJson(text);
    expect(result).toEqual({ key: 'value' });
  });

  it('extracts JSON from text with JSON at the end', () => {
    const text = 'Response: {"cards": []}';
    const result = coerceJson(text);
    expect(result).toEqual({ cards: [] });
  });

  it('handles JSON with nested braces', () => {
    const json = '{"data": {"nested": {"value": 123}}}';
    const result = coerceJson(json);
    expect(result).toEqual({
      data: {
        nested: {
          value: 123,
        },
      },
    });
  });

  it('throws error for invalid JSON', () => {
    const invalidJson = 'not json at all';
    expect(() => coerceJson(invalidJson)).toThrow();
  });

  it('handles whitespace around JSON', () => {
    const json = '  {"key": "value"}  ';
    const result = coerceJson(json);
    expect(result).toEqual({ key: 'value' });
  });

  it('repairs truncated JSON missing closing braces', () => {
    const json = '{"cards":[{"title":"One"}';
    const result = coerceJson(json);
    expect(result).toEqual({
      cards: [{ title: 'One' }],
    });
  });

  it('repairs truncated JSON embedded in surrounding text', () => {
    const json =
      'LLM response start {"cards":[{"title":"One"},{"title":"Two"}]';
    const result = coerceJson(json);
    expect(result).toEqual({
      cards: [{ title: 'One' }, { title: 'Two' }],
    });
  });
});
