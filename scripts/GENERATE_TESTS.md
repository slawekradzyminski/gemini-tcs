# Test Case Generation CLI

Generate structured QA test cases using Gemini API with optional file attachments, directly from the command line.

## Quick Start

```bash
node scripts/generate-tests.js "Generate test cases for user login"
```

## Prerequisites

Set up your `.env.local` file with your Gemini API key:

```env
GEMINI_API_KEY=your-gemini-api-key-here
GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME=qa-testcases-store
```

## Usage

```bash
node scripts/generate-tests.js [prompt] [options]
```

### Arguments

| Argument | Description | Required |
|----------|-------------|----------|
| `prompt` | The instruction for test case generation | Yes |

### Options

| Option | Alias | Description | Example |
|--------|-------|-------------|---------|
| `--file PATH` | `-f` | Path to file(s) to upload (can be used multiple times) | `--file spec.pdf` |
| `--model MODEL` | `-m` | Model to use (default: `gemini-2.5-flash`) | `--model gemini-2.5-pro` |
| `--output PATH` | `-o` | Save output to file (JSON format) | `--output tests.json` |
| `--json` | | Output raw JSON only (no formatting) | `--json` |
| `--help` | `-h` | Show help message | `--help` |

## Examples

### Basic Test Generation (No Files)

```bash
node scripts/generate-tests.js "Generate test cases for user registration with email and password"
```

### Test Generation with Single File

```bash
node scripts/generate-tests.js "Generate test cases for the payment flow" --file requirements.pdf
```

### Test Generation with Multiple Files

```bash
node scripts/generate-tests.js "Generate comprehensive test suite" \
  --file requirements.pdf \
  --file api-spec.json \
  --file user-stories.md
```

### Using Different Model

```bash
node scripts/generate-tests.js "Generate API tests" --model gemini-2.5-pro --file swagger.yaml
```

### Save to File

```bash
node scripts/generate-tests.js "Generate tests for checkout flow" \
  --file checkout-spec.pdf \
  --output checkout-tests.json
```

### JSON Output Only (for piping)

```bash
# Pipe to jq for filtering
node scripts/generate-tests.js "Generate login tests" --json | jq '.cards[] | select(.priority == "P0")'

# Save raw JSON
node scripts/generate-tests.js "Generate tests" --file spec.pdf --json > output.json
```

## Supported File Types

The script leverages Gemini's File Search capability, which supports:

### Documents
- **PDF** (`.pdf`) - Product requirements, specifications
- **Word** (`.docx`, `.doc`) - Requirement documents
- **Text** (`.txt`) - Plain text requirements
- **Markdown** (`.md`) - Documentation files
- **HTML** (`.html`, `.htm`) - Web documentation

### Images
- **PNG** (`.png`) - Mockups, diagrams
- **JPEG** (`.jpg`, `.jpeg`) - Screenshots
- **WEBP** (`.webp`) - Modern image format
- **GIF** (`.gif`) - Animated diagrams

### Code & Data
- **JavaScript/TypeScript** (`.js`, `.ts`, `.jsx`, `.tsx`)
- **Python** (`.py`)
- **Java** (`.java`)
- **JSON** (`.json`) - API specifications
- **CSV** (`.csv`) - Data files
- **XML** (`.xml`) - Configuration files

See [filesearch.md](../filesearch.md) for complete list.

## Output Format

### Default Format (Human-Readable)

```
════════════════════════════════════════════════════════════════════════════════
📋 FEATURE SUMMARY
════════════════════════════════════════════════════════════════════════════════
User authentication flow allowing email/password login with session management...

🎯 TEST OBJECTIVES
────────────────────────────────────────────────────────────────────────────────
1. Verify successful authentication with valid credentials
2. Ensure proper error handling for invalid inputs
3. Test session persistence and security

✅ TEST CASES
════════════════════════════════════════════════════════════════════════════════

Test Case #1: Valid Login - Successful Authentication
Priority: P0 | Risk: High
────────────────────────────────────────────────────────────────────────────────
Steps:
  1. Navigate to login page
  2. Enter valid email address
  3. Enter correct password
  4. Click "Login" button

Expected Result:
  User is authenticated and redirected to dashboard with active session

Citations:
  • requirements.pdf: Page 3, Authentication Flow
────────────────────────────────────────────────────────────────────────────────
...
```

### JSON Format (with `--json` flag)

```json
{
  "summary": "User authentication flow...",
  "objectives": [
    "Verify successful authentication with valid credentials",
    "Ensure proper error handling for invalid inputs"
  ],
  "cards": [
    {
      "id": "test-1",
      "title": "Valid Login - Successful Authentication",
      "priority": "P0",
      "risk": "High",
      "steps": [
        "Navigate to login page",
        "Enter valid email address",
        "Enter correct password",
        "Click Login button"
      ],
      "expectedResult": "User is authenticated and redirected to dashboard",
      "citations": [
        "requirements.pdf: Page 3, Authentication Flow"
      ]
    }
  ]
}
```

## How It Works

1. **File Upload** (if files provided):
   - Creates or locates a Gemini File Search store
   - Uploads files to the store
   - Waits for indexing to complete

2. **Prompt Building**:
   - Constructs a detailed prompt with your instruction
   - Includes document references if files were uploaded
   - Adds formatting and citation guidelines

3. **Generation**:
   - Calls Gemini API with File Search tool (if files present)
   - Uses structured output (JSON schema) for consistent format
   - Streams back test cases

4. **Output**:
   - Formats results as human-readable or JSON
   - Optionally saves to file
   - Shows token usage statistics

## Advanced Usage

### Using npm Scripts

Add to `package.json`:

```json
{
  "scripts": {
    "generate-tests": "node scripts/generate-tests.js"
  }
}
```

Then use:

```bash
npm run generate-tests -- "Generate login tests" --file spec.pdf
```

### Integration with CI/CD

```bash
#!/bin/bash
# generate-and-review.sh

OUTPUT_FILE="generated-tests-$(date +%Y%m%d).json"

node scripts/generate-tests.js \
  "Generate regression tests for v2.0 release" \
  --file specs/v2-requirements.pdf \
  --file specs/api-changes.md \
  --output "$OUTPUT_FILE"

# Upload to test management system
# curl -X POST https://your-test-system/api/import -d @"$OUTPUT_FILE"
```

### Batch Processing Multiple Prompts

```bash
#!/bin/bash
# batch-generate.sh

while IFS='|' read -r prompt files output; do
  echo "Generating: $prompt"
  node scripts/generate-tests.js "$prompt" \
    $(echo $files | sed 's/,/ --file /g' | sed 's/^/--file /') \
    --output "$output"
done < prompts.txt
```

`prompts.txt`:
```
Generate login tests|login-spec.pdf|login-tests.json
Generate checkout tests|checkout-spec.pdf,payment-spec.pdf|checkout-tests.json
Generate API tests|api-docs.json|api-tests.json
```

### Processing JSON Output

```bash
# Extract only P0 test cases
node scripts/generate-tests.js "Generate tests" --file spec.pdf --json \
  | jq '.cards[] | select(.priority == "P0")'

# Count test cases by priority
node scripts/generate-tests.js "Generate tests" --file spec.pdf --json \
  | jq '.cards | group_by(.priority) | map({priority: .[0].priority, count: length})'

# Export to CSV
node scripts/generate-tests.js "Generate tests" --file spec.pdf --json \
  | jq -r '.cards[] | [.title, .priority, .risk, (.steps | length)] | @csv'
```

## Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `GEMINI_API_KEY` | Your Gemini API key | Yes | - |
| `GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME` | Name for File Search store | No | `qa-testcases-store` |

## Comparing with Web UI

| Feature | CLI (`generate-tests.js`) | Web UI |
|---------|--------------------------|---------|
| File uploads | ✅ Yes | ✅ Yes |
| Multiple files | ✅ Yes | ✅ Yes |
| Streaming output | ❌ No (batch only) | ✅ Yes |
| Model selection | ✅ Yes | ✅ Yes |
| JSON export | ✅ Built-in | ✅ Download button |
| Automation friendly | ✅ Perfect for scripts | ❌ Manual |
| Interactive editing | ❌ No | ✅ Yes |
| Piping/filtering | ✅ Easy with `--json` | ❌ No |

## Troubleshooting

### "GEMINI_API_KEY is not set"

Create a `.env.local` file in the project root:

```bash
echo "GEMINI_API_KEY=your-key-here" > .env.local
```

### "File not found"

Ensure file paths are correct. Use absolute paths if needed:

```bash
node scripts/generate-tests.js "Generate tests" --file /absolute/path/to/file.pdf
```

### Rate Limiting

If you hit rate limits, add delays between calls:

```bash
for prompt in "${prompts[@]}"; do
  node scripts/generate-tests.js "$prompt" --file spec.pdf
  sleep 5  # Wait 5 seconds between requests
done
```

### Large Files

Gemini File Search has a 1GB total limit on the free tier. If you exceed this:
- Delete old stores: `npm run file-store:ttl`
- Use smaller files
- Consider upgrading to a paid tier

### JSON Parsing Errors

If the output JSON is malformed:
- Try a different model: `--model gemini-2.5-pro`
- Simplify your prompt
- Check if files are corrupted

## Cost Considerations

### Pricing (as of Gemini 2.5)

| Component | Cost |
|-----------|------|
| Input tokens | $0.15 per 1M tokens |
| Output tokens (non-thinking) | $0.60 per 1M tokens |
| Thinking tokens | $3.50 per 1M tokens |
| File Search indexing | $0.15 per 1M tokens (one-time) |
| File Search storage | Free |
| File Search queries | Free |

### Example Costs

Generating test cases with a 100-page PDF:
- Indexing: ~100K tokens = $0.015 (one-time)
- Generation: ~5K input + 2K output = $0.0019 per run
- **Total first run**: ~$0.017
- **Subsequent runs**: ~$0.0019 (indexing already done)

## Use Cases for AI Agents

### Model Context Protocol (MCP) Integration

Your AI agents can call this script as a tool:

```json
{
  "name": "generate_test_cases",
  "description": "Generate structured QA test cases from requirements",
  "inputSchema": {
    "type": "object",
    "properties": {
      "prompt": {
        "type": "string",
        "description": "Test generation instruction"
      },
      "files": {
        "type": "array",
        "items": { "type": "string" },
        "description": "Paths to requirement files"
      }
    },
    "required": ["prompt"]
  }
}
```

Implementation:

```javascript
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

async function generateTestCases(prompt, files = []) {
  const fileArgs = files.map(f => `--file ${f}`).join(' ');
  const cmd = `node scripts/generate-tests.js "${prompt}" ${fileArgs} --json`;
  
  const { stdout } = await execPromise(cmd);
  return JSON.parse(stdout);
}
```

### Cursor Agent / Claude Integration

In your `.cursorrules` or agent config:

```markdown
## Test Generation Tool

The agent can generate QA test cases using:

node scripts/generate-tests.js "[instruction]" --file [path] --json

This returns structured JSON with test cases including:
- Feature summary and test objectives
- Test cards with steps, expected results, priorities, and risk levels
- Citations to source documents
```

### Autonomous Testing Workflows

```bash
#!/bin/bash
# AI agent workflow

# 1. Agent receives requirement docs
REQUIREMENT_FILES=(
  "/path/to/requirements.pdf"
  "/path/to/api-spec.json"
)

# 2. Generate test cases
TEST_OUTPUT=$(node scripts/generate-tests.js \
  "Generate comprehensive test suite covering all features" \
  --file "${REQUIREMENT_FILES[@]/#/--file }" \
  --json)

# 3. Parse and validate
echo "$TEST_OUTPUT" | jq '.cards | length' # Number of tests generated

# 4. Create test automation stubs
echo "$TEST_OUTPUT" | jq -r '.cards[] | "test(\"\(.title)\", async () => { /* \(.steps | join(", ")) */ });"'
```

## Related Scripts

- [`query-gemini.js`](./QUERY_GEMINI.md) - Direct Gemini API queries without file uploads
- `file-search-store.js` - Manage File Search stores
- `file-search-documents.ts` - Manage documents in stores
- `tmp-cleanup.js` - Clean up temporary upload directories

## API Documentation

- [Gemini API Docs](https://ai.google.dev/gemini-api/docs)
- [File Search Guide](https://ai.google.dev/gemini-api/docs/file-search)
- [Structured Output](https://ai.google.dev/gemini-api/docs/structured-output)

## Contributing

To modify the script behavior:

1. **Change generation parameters**: Edit lines 265-270 (temperature, tokens, thinking budget)
2. **Modify test case schema**: Edit `RESPONSE_SCHEMA` (lines 108-139)
3. **Adjust prompt template**: Edit `buildPrompt()` function (lines 142-220)
4. **Change output format**: Edit `formatTestCases()` function (lines 279-325)

