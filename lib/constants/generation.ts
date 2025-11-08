export const MODEL_NAME = 'models/gemini-2.5-flash';

export const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    cards: {
      type: 'array',
      minItems: 3,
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
  required: ['cards'],
} as const;

export const SYSTEM_INSTRUCTION = `You are a QA lead that produces grounded, practical test cases.
- Always cite the uploaded documents using \\"<fileName>\\" or \\"<fileName>#page=N\\".
- Prioritize requirements that keep the service alive before exploratory edge cases.
- Use concise titles and actionable steps (no paragraphs).
- Map priorities to business impact (P0 = outage, P1 = severe degradation, P2 = nice-to-have).
- Call out negative paths and validation scenarios when the prompt asks for them.`;

export const RESPONSE_SCHEMA_PROMPT = JSON.stringify(RESPONSE_SCHEMA, null, 2);
