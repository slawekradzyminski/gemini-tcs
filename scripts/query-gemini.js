#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { GoogleGenAI } = require('@google/genai');

const projectRoot = path.resolve(__dirname, '..');
const envFiles = ['.env.local', '.env'];
for (const fileName of envFiles) {
  const filePath = path.join(projectRoot, fileName);
  if (fs.existsSync(filePath)) {
    dotenv.config({ path: filePath });
    break;
  }
}

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('GEMINI_API_KEY is not set. Create .env.local with GEMINI_API_KEY=your-key');
  process.exit(1);
}

const args = process.argv.slice(2);
const options = args.reduce((acc, arg) => {
  if (arg.startsWith('--')) {
    const [key, value] = arg.replace(/^--/, '').split('=');
    acc[key] = value ?? true;
  } else if (!acc.prompt) {
    acc.prompt = arg;
  }
  return acc;
}, {});

const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_PROMPT = 'Explain quantum computing in simple terms';

const queryGemini = async () => {
  const client = new GoogleGenAI({ apiKey });

  const model = options.model || DEFAULT_MODEL;
  const prompt = options.prompt || DEFAULT_PROMPT;
  const temperature = options.temperature ? parseFloat(options.temperature) : undefined;
  const maxTokens = options.maxTokens ? parseInt(options.maxTokens) : undefined;
  const topP = options.topP ? parseFloat(options.topP) : undefined;
  const topK = options.topK ? parseInt(options.topK) : undefined;

  console.log(`\n🤖 Querying Gemini API...`);
  console.log(`Model: ${model}`);
  console.log(`Prompt: ${prompt}\n`);
  console.log('─'.repeat(60));

  const config = {};
  if (temperature !== undefined) config.temperature = temperature;
  if (maxTokens !== undefined) config.maxOutputTokens = maxTokens;
  if (topP !== undefined) config.topP = topP;
  if (topK !== undefined) config.topK = topK;

  try {
    const response = await client.models.generateContent({
      model,
      contents: prompt,
      config: Object.keys(config).length > 0 ? config : undefined,
    });

    console.log('\n📝 Response:\n');
    console.log(response.text);
    console.log('\n' + '─'.repeat(60));

    if (response.usageMetadata) {
      console.log('\n📊 Usage Metadata:');
      console.log(`  Input tokens: ${response.usageMetadata.promptTokenCount || 0}`);
      console.log(`  Output tokens: ${response.usageMetadata.candidatesTokenCount || 0}`);
      console.log(`  Total tokens: ${response.usageMetadata.totalTokenCount || 0}`);
      if (response.usageMetadata.cachedContentTokenCount) {
        console.log(`  Cached tokens: ${response.usageMetadata.cachedContentTokenCount}`);
      }
    }

    if (options.raw) {
      console.log('\n🔍 Raw Response:');
      console.log(JSON.stringify(response, null, 2));
    }

  } catch (err) {
    console.error('\n❌ Error:', err.message || err);
    if (err.status) {
      console.error(`Status: ${err.status}`);
    }
    process.exit(1);
  }
};

const showHelp = () => {
  console.log(`
Usage: node scripts/query-gemini.js [prompt] [options]

Arguments:
  prompt              The prompt to send to Gemini (default: "${DEFAULT_PROMPT}")

Options:
  --model=MODEL       Model to use (default: ${DEFAULT_MODEL})
                      Available: gemini-2.5-flash, gemini-2.5-pro, gemini-2.0-flash-exp
  --temperature=NUM   Temperature (0.0-2.0, controls randomness)
  --maxTokens=NUM     Maximum output tokens
  --topP=NUM          Top-p sampling (0.0-1.0)
  --topK=NUM          Top-k sampling (positive integer)
  --raw               Show raw JSON response
  --help              Show this help message

Examples:
  # Basic query
  node scripts/query-gemini.js "What is the capital of France?"

  # With specific model
  node scripts/query-gemini.js "Explain AI" --model=gemini-2.5-pro

  # With temperature control
  node scripts/query-gemini.js "Write a creative story" --temperature=1.5

  # Show raw response
  node scripts/query-gemini.js "Hello" --raw

  # Multiple parameters
  node scripts/query-gemini.js "Summarize quantum physics" --model=gemini-2.5-flash --temperature=0.2 --maxTokens=500

Environment:
  GEMINI_API_KEY      Required. Set in .env.local file
`);
};

if (options.help) {
  showHelp();
  process.exit(0);
}

queryGemini();

