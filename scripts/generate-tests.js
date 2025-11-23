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
const storeDisplayName = process.env.GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME || 'qa-testcases-store';

if (!apiKey) {
  console.error('GEMINI_API_KEY is not set. Create .env.local with GEMINI_API_KEY=your-key');
  process.exit(1);
}

const args = process.argv.slice(2);
const options = {
  files: [],
  prompt: null,
  model: 'gemini-2.5-flash',
  output: null,
  json: false,
  help: false,
};

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === '--help' || arg === '-h') {
    options.help = true;
  } else if (arg === '--file' || arg === '-f') {
    options.files.push(args[++i]);
  } else if (arg === '--model' || arg === '-m') {
    options.model = args[++i];
  } else if (arg === '--output' || arg === '-o') {
    options.output = args[++i];
  } else if (arg === '--json') {
    options.json = true;
  } else if (!options.prompt) {
    options.prompt = arg;
  }
}

const showHelp = () => {
  console.log(`
Usage: node scripts/generate-tests.js [prompt] [options]

Generate QA test cases using Gemini API with optional file attachments.

Arguments:
  prompt                    The instruction for test case generation
                           Example: "Generate test cases for login flow"

Options:
  -f, --file PATH          Path to file(s) to upload (can be used multiple times)
  -m, --model MODEL        Model to use (default: gemini-2.5-flash)
  -o, --output PATH        Save output to file (JSON format)
  --json                   Output raw JSON only (no formatting)
  -h, --help               Show this help message

Examples:
  # Generate tests from prompt only
  node scripts/generate-tests.js "Generate test cases for user registration"

  # Generate tests with file attachments
  node scripts/generate-tests.js "Generate test cases" --file requirements.pdf --file specs.docx

  # Use different model
  node scripts/generate-tests.js "Generate API tests" --model gemini-2.5-pro

  # Save to file
  node scripts/generate-tests.js "Generate tests for checkout" --output tests.json

  # JSON output only (for piping to other tools)
  node scripts/generate-tests.js "Generate tests" --json

Supported File Types:
  - Documents: PDF, DOCX, TXT, MD
  - Images: PNG, JPG, JPEG, WEBP, GIF
  - Code: JS, TS, PY, JAVA, etc.
  - Data: JSON, CSV, XML

Environment Variables:
  GEMINI_API_KEY                              Required. Your Gemini API key
  GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME      File Search store name (default: qa-testcases-store)
`);
};

if (options.help) {
  showHelp();
  process.exit(0);
}

if (!options.prompt) {
  console.error('Error: Prompt is required\n');
  showHelp();
  process.exit(1);
}

for (const filePath of options.files) {
  if (!fs.existsSync(filePath)) {
    console.error(`Error: File not found: ${filePath}`);
    process.exit(1);
  }
}

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: 'Concise feature summary (<= 120 words)'
    },
    objectives: {
      type: 'array',
      items: { type: 'string' },
      description: 'Ordered list of test objectives explaining the QA strategy'
    },
    cards: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          priority: { type: 'string', enum: ['P0', 'P1', 'P2'] },
          risk: { type: 'string', enum: ['Low', 'Medium', 'High'] },
          steps: {
            type: 'array',
            items: { type: 'string' }
          },
          expectedResult: { type: 'string' },
          citations: {
            type: 'array',
            items: { type: 'string' }
          }
        },
        required: ['title', 'priority', 'risk', 'steps', 'expectedResult', 'citations']
      }
    }
  },
  required: ['summary', 'objectives', 'cards']
};

const SYSTEM_INSTRUCTION = `You are an expert QA engineer generating structured test cases from requirements and documentation. 
Your test cases are thorough, actionable, and grounded in provided materials. 
You never invent facts not present in the source documents. 
You follow best practices for test design: clear preconditions, specific steps, expected results, and appropriate priority/risk assessment.`;

const buildPrompt = (instruction, documents) => {
  const hasDocuments = documents.length > 0;
  const documentSummary = hasDocuments 
    ? documents.map((doc, index) => `${index + 1}. ${doc}`).join('\n')
    : 'No documents were provided.';
  
  const summaryInstruction = hasDocuments
    ? 'First, craft a concise feature summary (<= 120 words) grounded strictly in the uploaded documents.'
    : 'First, craft a concise feature summary (<= 120 words) grounded strictly in the user instruction.';
  
  const missingInfoInstruction = hasDocuments
    ? 'If any requirement is missing from the uploaded materials, explicitly write "Not documented in uploaded materials" inside the feature summary before objectives, and do not invent the detail.'
    : 'If any requirement is missing from the prompt text, explicitly write "Not documented in prompt" inside the feature summary before objectives, and do not invent the detail.';
  
  const scenarioInstruction = hasDocuments
    ? 'Consider which smoke, regression, and negative scenarios matter most based on the prompt and uploaded docs. Fill any obvious gaps even if the instruction is brief.'
    : 'Consider which smoke, regression, and negative scenarios matter most based solely on the prompt.';
  
  const citationGuardrail = hasDocuments
    ? 'Never cite a document for facts it does not contain; if a fact is absent, call it "Not documented in uploaded materials" instead of inventing it.'
    : 'Never pretend the prompt contains details it does not; if something is absent, call it "Not documented in prompt" instead of inventing it.';
  
  const documentSection = hasDocuments
    ? `Uploaded documents (reference them in citations):\n${documentSummary}`
    : 'No supporting documents were uploaded. Infer every detail from the prompt text and explicitly cite the prompt as the source.';
  
  const expectedReference = hasDocuments ? 'the docs' : 'the prompt';
  const citationsReference = hasDocuments
    ? 'docs by file name or page number, and only when the document explicitly contains the referenced fact.'
    : 'the prompt text (e.g., "Prompt: Feature overview"), and only when the prompt explicitly contains the referenced fact.';

  return `Generate structured QA test cases from the following instruction.
Instruction: ${instruction}
${summaryInstruction}
${missingInfoInstruction}
Next, list ordered test objectives that explain the QA strategy (why each test area matters) before enumerating detailed cases.
${scenarioInstruction}
${citationGuardrail}
${documentSection}

Return cards grounded in ${hasDocuments ? 'the cited documents' : 'the prompt'}. Decide the number of cards to return based on the complexity of the feature and the number of requirements. For complex features, return more cards. Aim to bring value for the user. Each card must describe:
- title
- priority (P0/P1/P2)
- risk (Low/Medium/High)
- specific ordered steps
- expected result referencing ${expectedReference}
- citations array referencing ${citationsReference}

Respond ONLY with minified JSON that validates against the provided schema. Do not include prose, markdown, or explanations outside the JSON payload.`;
};

const ensureFileSearchStore = async (client) => {
  const storesResponse = await client.fileSearchStores.list();
  const stores = storesResponse?.fileSearchStores || [];
  
  const existingStore = stores.find(
    store => store.displayName === storeDisplayName
  );
  
  if (existingStore) {
    return existingStore.name;
  }
  
  const createOp = await client.fileSearchStores.create({
    config: { displayName: storeDisplayName }
  });
  
  return createOp.name;
};

const getMimeType = (filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  const mimeTypes = {
    '.pdf': 'application/pdf',
    '.txt': 'text/plain',
    '.md': 'text/markdown',
    '.html': 'text/html',
    '.htm': 'text/html',
    '.csv': 'text/csv',
    '.json': 'application/json',
    '.xml': 'application/xml',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.doc': 'application/msword',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.js': 'text/javascript',
    '.ts': 'text/typescript',
    '.jsx': 'text/javascript',
    '.tsx': 'text/typescript',
    '.py': 'text/x-python',
    '.java': 'text/x-java',
  };
  return mimeTypes[ext] || 'application/octet-stream';
};

const uploadFiles = async (client, storeName, files) => {
  const uploadedDocs = [];
  
  for (const filePath of files) {
    const displayName = path.basename(filePath);
    const mimeType = getMimeType(filePath);
    
    console.log(`📤 Uploading: ${displayName}...`);
    
    let op = await client.fileSearchStores.uploadToFileSearchStore({
      file: filePath,
      fileSearchStoreName: storeName,
      config: { 
        displayName,
        mimeType
      }
    });
    
    while (!op.done) {
      await new Promise(r => setTimeout(r, 1000));
      op = await client.operations.get({ operation: op });
    }
    
    if (op.error) {
      throw new Error(`Failed to upload ${displayName}: ${op.error.message}`);
    }
    
    console.log(`✅ Uploaded: ${displayName}`);
    uploadedDocs.push(displayName);
  }
  
  return uploadedDocs;
};

const formatTestCases = (response) => {
  const output = [];
  
  output.push('\n' + '═'.repeat(80));
  output.push('📋 FEATURE SUMMARY');
  output.push('═'.repeat(80));
  output.push(response.summary);
  output.push('');
  
  output.push('🎯 TEST OBJECTIVES');
  output.push('─'.repeat(80));
  response.objectives.forEach((obj, i) => {
    output.push(`${i + 1}. ${obj}`);
  });
  output.push('');
  
  output.push('✅ TEST CASES');
  output.push('═'.repeat(80));
  
  response.cards.forEach((card, i) => {
    output.push('');
    output.push(`Test Case #${i + 1}: ${card.title}`);
    output.push(`Priority: ${card.priority} | Risk: ${card.risk}`);
    output.push('─'.repeat(80));
    
    output.push('Steps:');
    card.steps.forEach((step, j) => {
      output.push(`  ${j + 1}. ${step}`);
    });
    
    output.push('');
    output.push('Expected Result:');
    output.push(`  ${card.expectedResult}`);
    
    if (card.citations && card.citations.length > 0) {
      output.push('');
      output.push('Citations:');
      card.citations.forEach(citation => {
        output.push(`  • ${citation}`);
      });
    }
    
    output.push('─'.repeat(80));
  });
  
  output.push('');
  return output.join('\n');
};

const generateTestCases = async () => {
  const client = new GoogleGenAI({ apiKey });
  
  console.log('\n🤖 Gemini Test Case Generator');
  console.log('═'.repeat(80));
  console.log(`Model: ${options.model}`);
  console.log(`Prompt: ${options.prompt}`);
  if (options.files.length > 0) {
    console.log(`Files: ${options.files.length}`);
  }
  console.log('═'.repeat(80));
  
  let fileSearchStoreName = null;
  let documentNames = [];
  
  if (options.files.length > 0) {
    console.log('\n📂 Setting up File Search store...');
    fileSearchStoreName = await ensureFileSearchStore(client);
    console.log(`✅ Store ready: ${storeDisplayName}`);
    
    console.log('\n📤 Uploading files...');
    documentNames = await uploadFiles(client, fileSearchStoreName, options.files);
  }
  
  console.log('\n🧠 Generating test cases...');
  
  const prompt = buildPrompt(options.prompt, documentNames);
  
  const generationRequest = {
    model: options.model,
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }]
      }
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.35,
      maxOutputTokens: 4096,
      thinkingConfig: {
        includeThoughts: false,
        thinkingBudget: 768
      },
      systemInstruction: {
        role: 'system',
        parts: [{ text: SYSTEM_INSTRUCTION }]
      }
    }
  };
  
  if (fileSearchStoreName) {
    generationRequest.tools = [
      {
        fileSearch: {
          fileSearchStoreNames: [fileSearchStoreName],
          maxNumResults: 12
        }
      }
    ];
    generationRequest.toolConfig = {
      functionCallingConfig: {
        mode: 'AUTO'
      }
    };
  }
  
  const response = await client.models.generateContent(generationRequest);
  
  console.log('✅ Generation complete!');
  
  const result = JSON.parse(response.text);
  
  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(formatTestCases(result));
  }
  
  if (response.usageMetadata) {
    console.log('\n📊 Usage Metadata:');
    console.log(`  Input tokens: ${response.usageMetadata.promptTokenCount || 0}`);
    console.log(`  Output tokens: ${response.usageMetadata.candidatesTokenCount || 0}`);
    console.log(`  Total tokens: ${response.usageMetadata.totalTokenCount || 0}`);
    if (response.usageMetadata.cachedContentTokenCount) {
      console.log(`  Cached tokens: ${response.usageMetadata.cachedContentTokenCount}`);
    }
  }
  
  if (options.output) {
    fs.writeFileSync(options.output, JSON.stringify(result, null, 2));
    console.log(`\n💾 Saved to: ${options.output}`);
  }
};

generateTestCases().catch(error => {
  console.error('\n❌ Error:', error.message || error);
  if (error.stack) {
    console.error(error.stack);
  }
  process.exit(1);
});

