import { describe, expect, it } from 'vitest';
import {
  MODEL_NAME,
  RESPONSE_SCHEMA,
  SYSTEM_INSTRUCTION,
  RESPONSE_SCHEMA_PROMPT,
  GENERATION_MODELS,
  DEFAULT_GENERATION_MODEL,
} from './generation';

describe('MODEL_NAME', () => {
  it('is set to the correct Gemini model', () => {
    expect(MODEL_NAME).toBe('models/gemini-2.5-flash');
  });
});

describe('GENERATION_MODELS', () => {
  it('includes the default model with label metadata', () => {
    const defaultModel = GENERATION_MODELS.find((model) => model.id === DEFAULT_GENERATION_MODEL);
    expect(defaultModel?.label).toBe('Gemini 2.5 Flash');
    expect(defaultModel?.description.length).toBeGreaterThan(0);
  });
});

describe('RESPONSE_SCHEMA', () => {
  it('defines a valid JSON schema object', () => {
    expect(RESPONSE_SCHEMA).toBeDefined();
    expect(typeof RESPONSE_SCHEMA).toBe('object');
    expect(RESPONSE_SCHEMA.type).toBe('object');
    expect(RESPONSE_SCHEMA.properties).toBeDefined();
    expect(RESPONSE_SCHEMA.required).toBeDefined();
  });

  it('requires cards property', () => {
    expect(RESPONSE_SCHEMA.required).toContain('cards');
  });

  it('defines cards as array with minimum items', () => {
    const cardsProperty = RESPONSE_SCHEMA.properties.cards;
    expect(cardsProperty.type).toBe('array');
    expect(cardsProperty.minItems).toBe(5);
    expect(cardsProperty.maxItems).toBe(10);
  });

  it('defines proper card item schema', () => {
    const cardItem = RESPONSE_SCHEMA.properties.cards.items;
    expect(cardItem.type).toBe('object');
    expect(cardItem.required).toEqual(['title', 'priority', 'risk', 'steps', 'expected']);
    expect(cardItem.properties.priority.enum).toEqual(['P0', 'P1', 'P2']);
    expect(cardItem.properties.risk.enum).toEqual(['Low', 'Medium', 'High']);
  });

  it('defines summary and objectives metadata', () => {
    expect(RESPONSE_SCHEMA.properties.summary.type).toBe('string');
    expect(RESPONSE_SCHEMA.properties.objectives.type).toBe('array');
    expect(RESPONSE_SCHEMA.properties.objectives.minItems).toBe(3);
  });
});

describe('SYSTEM_INSTRUCTION', () => {
  it('is a non-empty string', () => {
    expect(typeof SYSTEM_INSTRUCTION).toBe('string');
    expect(SYSTEM_INSTRUCTION.length).toBeGreaterThan(0);
  });

  it('contains key QA guidance terms', () => {
    expect(SYSTEM_INSTRUCTION).toContain('QA lead');
    expect(SYSTEM_INSTRUCTION).toContain('test cases');
    expect(SYSTEM_INSTRUCTION).toContain('grounded');
  });
});

describe('RESPONSE_SCHEMA_PROMPT', () => {
  it('is valid JSON string of RESPONSE_SCHEMA', () => {
    expect(typeof RESPONSE_SCHEMA_PROMPT).toBe('string');
    const parsed = JSON.parse(RESPONSE_SCHEMA_PROMPT);
    expect(parsed).toEqual(RESPONSE_SCHEMA);
  });
});
