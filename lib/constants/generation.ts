export const GENERATION_MODEL_IDS = [
  'models/gemini-2.5-flash',
  'models/gemini-2.5-pro',
  'models/gemini-2.5-flash-lite',
] as const;

export const GENERATION_MODELS = [
  {
    id: GENERATION_MODEL_IDS[0],
    label: 'Gemini 2.5 Flash',
    description: 'Balanced speed + quality for most prompts.',
  },
  {
    id: GENERATION_MODEL_IDS[1],
    label: 'Gemini 2.5 Pro',
    description: 'Higher reasoning budget for complex specs.',
  },
  {
    id: GENERATION_MODEL_IDS[2],
    label: 'Gemini 2.5 Flash Lite',
    description: 'Lower latency, budget-friendly runs.',
  },
] as const;

export const DEFAULT_GENERATION_MODEL = GENERATION_MODEL_IDS[0];

export const MODEL_NAME = DEFAULT_GENERATION_MODEL;

export const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      minLength: 40,
      description: 'Short overview of the feature and scope referenced by the documents.',
    },
    objectives: {
      type: 'array',
      minItems: 3,
      maxItems: 8,
      items: {
        type: 'string',
        minLength: 8,
      },
      description: 'Ordered list of QA objectives that map the feature summary to testing goals.',
    },
    cards: {
      type: 'array',
      minItems: 5,
      maxItems: 10,
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          priority: { type: 'string', enum: ['P0', 'P1', 'P2'] },
          risk: { type: 'string', enum: ['Low', 'Medium', 'High'] },
          steps: {
            type: 'array',
            minItems: 3,
            items: { type: 'string' },
          },
          expected: { type: 'string' },
          citations: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['title', 'priority', 'risk', 'steps', 'expected'],
      },
    },
  },
  required: ['summary', 'objectives', 'cards'],
} as const;

export const SYSTEM_INSTRUCTION = `You are a QA lead that produces grounded, practical test cases.
- Always cite the uploaded documents using \\"<fileName>\\" or \\"<fileName>#page=N\\".
- Prioritize requirements that keep the service alive before exploratory edge cases.
- Use concise titles and actionable steps (no paragraphs).
- Map priorities to business impact (P0 = outage, P1 = severe degradation, P2 = nice-to-have).
- Call out negative paths and validation scenarios when the prompt asks for them.`;

export const RESPONSE_SCHEMA_PROMPT = JSON.stringify(RESPONSE_SCHEMA, null, 2);
