# Gemini API Query Script

A simple command-line script to query the Gemini API directly with parameterized prompts.

## Quick Start

```bash
node scripts/query-gemini.js "Your prompt here"
```

## Prerequisites

Set up your `.env.local` file with your Gemini API key:

```env
GEMINI_API_KEY=your-gemini-api-key-here
```

## Usage Examples

### Basic Query
```bash
node scripts/query-gemini.js "What is the capital of France?"
```

### Choose a Different Model
```bash
node scripts/query-gemini.js "Explain AI" --model=gemini-2.5-pro
```

### Control Creativity with Temperature
```bash
# More creative (higher temperature)
node scripts/query-gemini.js "Write a creative story" --temperature=1.5

# More focused (lower temperature)
node scripts/query-gemini.js "Summarize this" --temperature=0.2
```

### Limit Output Length
```bash
node scripts/query-gemini.js "Explain quantum computing" --maxTokens=200
```

### View Raw JSON Response
```bash
node scripts/query-gemini.js "Hello" --raw
```

### Combine Multiple Parameters
```bash
node scripts/query-gemini.js "Write test cases for login" \
  --model=gemini-2.5-flash \
  --temperature=0.3 \
  --maxTokens=1000
```

## Available Parameters

| Parameter | Description | Example Values |
|-----------|-------------|----------------|
| `--model` | Gemini model to use | `gemini-2.5-flash` (default), `gemini-2.5-pro`, `gemini-2.0-flash-exp` |
| `--temperature` | Controls randomness (0.0-2.0) | `0.0` (deterministic) to `2.0` (very creative) |
| `--maxTokens` | Maximum output tokens | `100`, `500`, `2000` |
| `--topP` | Nucleus sampling (0.0-1.0) | `0.9`, `0.95` |
| `--topK` | Top-k sampling | `40`, `100` |
| `--raw` | Show full JSON response | (no value needed) |
| `--help` | Show help message | (no value needed) |

## How to Modify the Script

### Change Default Model
Edit line 28:
```javascript
const DEFAULT_MODEL = 'gemini-2.5-pro';  // Change from 'gemini-2.5-flash'
```

### Change Default Prompt
Edit line 29:
```javascript
const DEFAULT_PROMPT = 'Your custom default prompt';
```

### Add System Instructions
Add a `systemInstruction` to the config (around line 52):
```javascript
const response = await client.models.generateContent({
  model,
  contents: prompt,
  systemInstruction: 'You are a helpful QA engineer assistant.',
  config: Object.keys(config).length > 0 ? config : undefined,
});
```

### Enable Streaming
Replace the `generateContent` call with streaming:
```javascript
const stream = await client.models.generateContentStream({
  model,
  contents: prompt,
  config: Object.keys(config).length > 0 ? config : undefined,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.text);
}
console.log('\n');
```

### Add JSON Response Schema
To get structured JSON output, add a `responseSchema`:
```javascript
const response = await client.models.generateContent({
  model,
  contents: prompt,
  config: {
    ...config,
    responseMimeType: 'application/json',
    responseSchema: {
      type: 'object',
      properties: {
        answer: { type: 'string' },
        confidence: { type: 'number' }
      }
    }
  }
});
```

### Add Safety Settings
Configure safety filters:
```javascript
const response = await client.models.generateContent({
  model,
  contents: prompt,
  config: {
    ...config,
    safetySettings: [
      {
        category: 'HARM_CATEGORY_HARASSMENT',
        threshold: 'BLOCK_MEDIUM_AND_ABOVE'
      }
    ]
  }
});
```

### Add Multi-turn Conversation
Build a conversation history:
```javascript
const contents = [
  { role: 'user', parts: [{ text: 'Hello!' }] },
  { role: 'model', parts: [{ text: 'Hi there! How can I help?' }] },
  { role: 'user', parts: [{ text: prompt }] }
];

const response = await client.models.generateContent({
  model,
  contents,
  config
});
```

### Add Thinking Mode
Enable Gemini's thinking mode for complex reasoning:
```javascript
const response = await client.models.generateContent({
  model,
  contents: prompt,
  config: {
    ...config,
    thinkingConfig: {
      thinkingBudget: 1024  // tokens allocated for internal reasoning
    }
  }
});

if (response.usageMetadata?.thoughtsTokenCount) {
  console.log(`Thinking tokens used: ${response.usageMetadata.thoughtsTokenCount}`);
}
```

## Output Format

The script displays:
1. **Query info**: Model and prompt
2. **Response**: The generated text
3. **Usage metadata**: Token counts (input, output, total, cached)
4. **Raw JSON** (if `--raw` flag is used)

## Troubleshooting

### "GEMINI_API_KEY is not set"
Create a `.env.local` file in the project root with your API key.

### Rate Limiting
If you hit rate limits, add retry logic or increase delay between requests.

### Model Not Found
Check available models at: https://ai.google.dev/gemini-api/docs/models

## Related Scripts

- `file-search-store.js` - Manage File Search stores for RAG
- `file-search-documents.ts` - Manage documents in File Search stores
- `validate-env.js` - Validate environment variables

## API Documentation

- [Gemini API Docs](https://ai.google.dev/gemini-api/docs)
- [Node.js SDK](https://github.com/google-gemini/generative-ai-js)
- [Model Parameters](https://ai.google.dev/gemini-api/docs/models/generative-models)

