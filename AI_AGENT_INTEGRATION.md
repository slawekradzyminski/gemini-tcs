# AI Agent Integration Guide

This guide explains how AI agents (like Claude, Cursor, or custom MCP servers) can use the Gemini Test Case System's command-line tools.

## Overview

Your project provides **two command-line tools** that AI agents can invoke:

1. **`query-gemini.js`** - Direct Gemini queries without file uploads
2. **`generate-tests.js`** - Generate test cases with optional file attachments

Both work from the command line and return structured output perfect for AI agents.

## Quick Answer to Your Question

> "Can I do that from command line from my computer? Would it work?"

**YES!** Both functionalities work perfectly from the command line:

```bash
# 1. Query Gemini directly
node scripts/query-gemini.js "Explain how OAuth works"

# 2. Generate test cases with files
node scripts/generate-tests.js "Generate test cases" --file requirements.pdf --json
```

**YES, they will work!** Requirements:
- ✅ Node.js installed
- ✅ `GEMINI_API_KEY` in `.env.local`
- ✅ Run from your project directory

## Tool 1: Query Gemini (`query-gemini.js`)

### Purpose
Direct queries to Gemini without file uploads. Perfect for:
- Quick questions
- Code explanations
- General AI assistance
- Research and exploration

### Usage

```bash
node scripts/query-gemini.js "Your question here" [options]
```

### Examples

```bash
# Basic query
node scripts/query-gemini.js "What is the capital of France?"

# With specific model
node scripts/query-gemini.js "Explain async/await" --model=gemini-2.5-pro

# With temperature control
node scripts/query-gemini.js "Write a creative story" --temperature=1.5

# Get raw JSON output
node scripts/query-gemini.js "What is AI?" --raw
```

### Options

| Option | Description | Example |
|--------|-------------|---------|
| `--model` | Model to use | `--model=gemini-2.5-pro` |
| `--temperature` | Creativity (0.0-2.0) | `--temperature=0.8` |
| `--maxTokens` | Max output length | `--maxTokens=500` |
| `--topP` | Nucleus sampling | `--topP=0.95` |
| `--topK` | Top-k sampling | `--topK=40` |
| `--raw` | JSON output | `--raw` |

### Output Format

```
🤖 Querying Gemini API...
Model: gemini-2.5-flash
Prompt: What is the capital of France?

────────────────────────────────────────────────────────────────

📝 Response:

The capital of France is Paris.

────────────────────────────────────────────────────────────────

📊 Usage Metadata:
  Input tokens: 12
  Output tokens: 8
  Total tokens: 20
```

## Tool 2: Generate Test Cases (`generate-tests.js`)

### Purpose
Generate structured QA test cases from requirements, with optional file attachments. Perfect for:
- Automated test generation
- Requirements analysis
- QA workflows
- Documentation processing

### Usage

```bash
node scripts/generate-tests.js "Your instruction" [options]
```

### Examples

```bash
# Generate tests from prompt only
node scripts/generate-tests.js "Generate test cases for user login"

# With single file
node scripts/generate-tests.js "Generate tests" --file requirements.pdf

# With multiple files
node scripts/generate-tests.js "Generate comprehensive tests" \
  --file requirements.pdf \
  --file api-spec.json \
  --file user-stories.md

# JSON output for automation
node scripts/generate-tests.js "Generate tests" --file spec.pdf --json

# Save to file
node scripts/generate-tests.js "Generate tests" --file spec.pdf --output tests.json
```

### Options

| Option | Alias | Description | Example |
|--------|-------|-------------|---------|
| `--file PATH` | `-f` | File to upload (repeatable) | `--file spec.pdf` |
| `--model MODEL` | `-m` | Model to use | `--model gemini-2.5-pro` |
| `--output PATH` | `-o` | Save to file | `--output tests.json` |
| `--json` | | JSON output only | `--json` |

### Output Format (Default)

```
════════════════════════════════════════════════════════════════════════════════
📋 FEATURE SUMMARY
════════════════════════════════════════════════════════════════════════════════
User authentication flow with email/password login...

🎯 TEST OBJECTIVES
────────────────────────────────────────────────────────────────────────────────
1. Verify successful authentication
2. Test error handling

✅ TEST CASES
════════════════════════════════════════════════════════════════════════════════

Test Case #1: Valid Login
Priority: P0 | Risk: High
────────────────────────────────────────────────────────────────────────────────
Steps:
  1. Navigate to login page
  2. Enter valid credentials
  3. Click login

Expected Result:
  User is authenticated and redirected to dashboard

Citations:
  • requirements.pdf: Page 3
```

### Output Format (JSON with `--json`)

```json
{
  "summary": "User authentication flow...",
  "objectives": [
    "Verify successful authentication",
    "Test error handling"
  ],
  "cards": [
    {
      "id": "test-1",
      "title": "Valid Login",
      "priority": "P0",
      "risk": "High",
      "steps": [
        "Navigate to login page",
        "Enter valid credentials",
        "Click login"
      ],
      "expectedResult": "User is authenticated",
      "citations": ["requirements.pdf: Page 3"]
    }
  ]
}
```

## Integration Methods for AI Agents

### Method 1: Direct Shell Execution

AI agents with shell access can run commands directly:

```javascript
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

async function queryGemini(prompt, options = {}) {
  const model = options.model || 'gemini-2.5-flash';
  const cmd = `node scripts/query-gemini.js "${prompt}" --model=${model} --raw`;
  
  const { stdout } = await execPromise(cmd, {
    cwd: '/private/tmp/gemini-tcs'
  });
  
  return stdout;
}

async function generateTests(prompt, files = [], options = {}) {
  const fileArgs = files.map(f => `--file ${f}`).join(' ');
  const model = options.model || 'gemini-2.5-flash';
  const cmd = `node scripts/generate-tests.js "${prompt}" ${fileArgs} --model=${model} --json`;
  
  const { stdout } = await execPromise(cmd, {
    cwd: '/private/tmp/gemini-tcs'
  });
  
  return JSON.parse(stdout);
}

// Usage
const answer = await queryGemini("What is OAuth?");
const tests = await generateTests("Generate login tests", ["spec.pdf"]);
```

### Method 2: Model Context Protocol (MCP) Server

Create an MCP server that exposes these as tools:

```typescript
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

const server = new Server(
  {
    name: "gemini-tcs-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(
  "tools/list",
  async () => ({
    tools: [
      {
        name: "query_gemini",
        description: "Query Gemini API directly for general questions",
        inputSchema: {
          type: "object",
          properties: {
            prompt: {
              type: "string",
              description: "The question or prompt to send to Gemini"
            },
            model: {
              type: "string",
              description: "Model to use (default: gemini-2.5-flash)",
              enum: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash-exp"]
            },
            temperature: {
              type: "number",
              description: "Temperature (0.0-2.0, controls randomness)"
            }
          },
          required: ["prompt"]
        }
      },
      {
        name: "generate_test_cases",
        description: "Generate structured QA test cases from requirements with optional file attachments",
        inputSchema: {
          type: "object",
          properties: {
            prompt: {
              type: "string",
              description: "Instruction for test case generation"
            },
            files: {
              type: "array",
              items: { type: "string" },
              description: "Paths to requirement files (PDF, DOCX, MD, etc.)"
            },
            model: {
              type: "string",
              description: "Model to use (default: gemini-2.5-flash)",
              enum: ["gemini-2.5-flash", "gemini-2.5-pro"]
            }
          },
          required: ["prompt"]
        }
      }
    ]
  })
);

server.setRequestHandler(
  "tools/call",
  async (request) => {
    const { name, arguments: args } = request.params;
    
    if (name === "query_gemini") {
      const { prompt, model = "gemini-2.5-flash", temperature } = args;
      
      let cmd = `node scripts/query-gemini.js "${prompt}" --model=${model} --raw`;
      if (temperature) cmd += ` --temperature=${temperature}`;
      
      const { stdout } = await execAsync(cmd, {
        cwd: "/private/tmp/gemini-tcs"
      });
      
      return {
        content: [{ type: "text", text: stdout }]
      };
    }
    
    if (name === "generate_test_cases") {
      const { prompt, files = [], model = "gemini-2.5-flash" } = args;
      
      const fileArgs = files.map((f: string) => `--file ${f}`).join(' ');
      const cmd = `node scripts/generate-tests.js "${prompt}" ${fileArgs} --model=${model} --json`;
      
      const { stdout } = await execAsync(cmd, {
        cwd: "/private/tmp/gemini-tcs"
      });
      
      return {
        content: [{ type: "text", text: stdout }]
      };
    }
    
    throw new Error(`Unknown tool: ${name}`);
  }
);

const transport = new StdioServerTransport();
server.connect(transport);
```

### Method 3: Cursor Rules Integration

Add to your `.cursorrules` file:

```markdown
## Available Tools

### Query Gemini
Direct queries to Gemini API:
```bash
node scripts/query-gemini.js "[prompt]" [--model=MODEL] [--temperature=NUM]
```

Returns: Text response with usage metadata

### Generate Test Cases
Generate structured test cases with optional files:
```bash
node scripts/generate-tests.js "[instruction]" [--file PATH]... [--json]
```

Returns: JSON with summary, objectives, and test cards

## Example Usage

When user asks to generate test cases:
1. Run: `node scripts/generate-tests.js "Generate tests for login" --file requirements.pdf --json`
2. Parse JSON response
3. Present formatted results to user

When user asks a question:
1. Run: `node scripts/query-gemini.js "User's question"`
2. Return the response
```

### Method 4: Python Wrapper (for Python-based Agents)

```python
import subprocess
import json
from typing import List, Optional, Dict, Any

class GeminiTCS:
    def __init__(self, project_dir: str = "/private/tmp/gemini-tcs"):
        self.project_dir = project_dir
    
    def query_gemini(
        self, 
        prompt: str, 
        model: str = "gemini-2.5-flash",
        temperature: Optional[float] = None,
        raw: bool = False
    ) -> str:
        """Query Gemini API directly."""
        cmd = [
            "node", 
            "scripts/query-gemini.js", 
            prompt,
            f"--model={model}"
        ]
        
        if temperature is not None:
            cmd.append(f"--temperature={temperature}")
        
        if raw:
            cmd.append("--raw")
        
        result = subprocess.run(
            cmd,
            cwd=self.project_dir,
            capture_output=True,
            text=True,
            check=True
        )
        
        return result.stdout
    
    def generate_test_cases(
        self,
        prompt: str,
        files: Optional[List[str]] = None,
        model: str = "gemini-2.5-flash",
        output_file: Optional[str] = None
    ) -> Dict[str, Any]:
        """Generate test cases with optional file attachments."""
        cmd = [
            "node",
            "scripts/generate-tests.js",
            prompt,
            f"--model={model}",
            "--json"
        ]
        
        if files:
            for file in files:
                cmd.extend(["--file", file])
        
        if output_file:
            cmd.extend(["--output", output_file])
        
        result = subprocess.run(
            cmd,
            cwd=self.project_dir,
            capture_output=True,
            text=True,
            check=True
        )
        
        return json.loads(result.stdout)

# Usage
client = GeminiTCS()

# Query Gemini
answer = client.query_gemini("What is OAuth?")
print(answer)

# Generate test cases
tests = client.generate_test_cases(
    "Generate comprehensive test suite",
    files=["requirements.pdf", "api-spec.json"]
)

print(f"Generated {len(tests['cards'])} test cases")
for card in tests['cards']:
    print(f"- {card['title']} (Priority: {card['priority']})")
```

## Real-World Examples

### Example 1: Automated Test Generation Pipeline

```bash
#!/bin/bash
# CI/CD pipeline for test generation

# 1. Fetch latest requirements
git pull origin main

# 2. Find all requirement docs
REQUIREMENT_FILES=$(find ./docs/requirements -name "*.pdf" -o -name "*.md")

# 3. Generate test cases
node scripts/generate-tests.js \
  "Generate comprehensive test suite for sprint 23" \
  $(echo $REQUIREMENT_FILES | sed 's/ / --file /g' | sed 's/^/--file /') \
  --output tests/generated/sprint-23-tests.json \
  --json

# 4. Parse and report
TEST_COUNT=$(cat tests/generated/sprint-23-tests.json | jq '.cards | length')
P0_COUNT=$(cat tests/generated/sprint-23-tests.json | jq '[.cards[] | select(.priority == "P0")] | length')

echo "Generated $TEST_COUNT test cases ($P0_COUNT P0 priority)"

# 5. Create GitHub issue
gh issue create \
  --title "Review generated test cases for Sprint 23" \
  --body "$(cat tests/generated/sprint-23-tests.json | jq -r '.summary')" \
  --label "testing,auto-generated"
```

### Example 2: AI Agent Answering Questions

```javascript
// AI agent receives user question
const userQuestion = "How do I implement OAuth in my app?";

// Agent decides: This is a general question, use query-gemini
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const { stdout } = await execPromise(
  `node scripts/query-gemini.js "${userQuestion}" --model=gemini-2.5-pro`,
  { cwd: '/private/tmp/gemini-tcs' }
);

// Agent returns formatted response to user
console.log(stdout);
```

### Example 3: Test Case Generation from Multiple Sources

```javascript
// AI agent receives request to generate tests
const instruction = "Generate comprehensive test suite for payment flow";
const requirementFiles = [
  "/path/to/payment-requirements.pdf",
  "/path/to/api-specification.json",
  "/path/to/user-stories.md"
];

// Agent decides: This needs test generation with files
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const fileArgs = requirementFiles.map(f => `--file ${f}`).join(' ');
const cmd = `node scripts/generate-tests.js "${instruction}" ${fileArgs} --json`;

const { stdout } = await execPromise(cmd, {
  cwd: '/private/tmp/gemini-tcs'
});

const result = JSON.parse(stdout);

// Agent formats and presents results
console.log(`Generated ${result.cards.length} test cases:`);
result.cards.forEach((card, i) => {
  console.log(`${i+1}. ${card.title} (${card.priority}, ${card.risk} risk)`);
});
```

### Example 4: Interactive Test Refinement

```javascript
// 1. Initial generation
const initialTests = await generateTests(
  "Generate login test cases",
  ["login-requirements.pdf"]
);

// 2. User feedback
const userFeedback = "Add more edge cases for password validation";

// 3. Query Gemini for suggestions
const suggestions = await queryGemini(
  `Based on these test cases: ${JSON.stringify(initialTests.cards)}, suggest additional edge cases for: ${userFeedback}`
);

// 4. Regenerate with feedback
const refinedTests = await generateTests(
  `Generate login test cases. ${userFeedback}. Previous summary: ${initialTests.summary}`,
  ["login-requirements.pdf"]
);
```

## Prerequisites for AI Agents

### Required

1. **Node.js 20+** installed on the system
2. **Project directory** accessible at `/private/tmp/gemini-tcs`
3. **Environment file** `.env.local` with:
   ```env
   GEMINI_API_KEY=your-key-here
   GEMINI_FILE_SEARCH_STORE_DISPLAY_NAME=qa-testcases-store
   ```
4. **Dependencies installed**: Run `npm install` once

### Verification

Agent can verify prerequisites:

```bash
# Check Node.js
node --version  # Should be 20+

# Check project exists
ls /private/tmp/gemini-tcs/scripts/query-gemini.js

# Check env file
test -f /private/tmp/gemini-tcs/.env.local && echo "Env file exists"

# Check API key
cd /private/tmp/gemini-tcs && node -e "require('dotenv').config({path:'.env.local'}); console.log(process.env.GEMINI_API_KEY ? 'API key set' : 'API key missing')"

# Test basic functionality
node scripts/query-gemini.js "Test" > /dev/null && echo "Query tool works"
```

## Error Handling

### Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `GEMINI_API_KEY is not set` | Missing API key | Create `.env.local` with key |
| `File not found` | Invalid file path | Use absolute paths or verify file exists |
| `command not found: node` | Node.js not installed | Install Node.js 20+ |
| `Cannot find module` | Dependencies not installed | Run `npm install` |
| Rate limit exceeded | Too many requests | Add delays between calls |

### Error Handling in Agent Code

```javascript
async function safeQueryGemini(prompt, options = {}) {
  try {
    const result = await queryGemini(prompt, options);
    return { success: true, data: result };
  } catch (error) {
    if (error.message.includes('GEMINI_API_KEY')) {
      return { 
        success: false, 
        error: 'API key not configured',
        remedy: 'Set GEMINI_API_KEY in .env.local'
      };
    }
    
    if (error.message.includes('Rate limit')) {
      return {
        success: false,
        error: 'Rate limit exceeded',
        remedy: 'Wait 60 seconds and retry'
      };
    }
    
    return { 
      success: false, 
      error: error.message,
      remedy: 'Check error logs'
    };
  }
}
```

## Performance Considerations

### Tool Response Times

| Operation | Typical Time | Depends On |
|-----------|-------------|------------|
| Query Gemini (no files) | 1-3 seconds | Prompt length, model |
| Generate tests (no files) | 3-8 seconds | Prompt complexity |
| Upload single file | 2-5 seconds | File size |
| Generate tests (with files) | 10-30 seconds | Number/size of files |

### Optimization Tips

1. **Cache API responses** when asking similar questions
2. **Reuse File Search stores** instead of uploading same files repeatedly
3. **Use JSON output** (`--json`) for faster parsing
4. **Batch multiple prompts** instead of running one at a time
5. **Use lower temperature** (0.2-0.5) for faster, more deterministic results

## Security Considerations

1. **API Key Protection**: Never log or expose `GEMINI_API_KEY`
2. **File Path Validation**: Validate file paths before passing to tools
3. **Prompt Injection**: Sanitize user input in prompts
4. **Output Validation**: Parse JSON safely with try-catch
5. **Rate Limiting**: Implement request throttling

## Summary: What AI Agents Can Do

✅ **Query Gemini directly** for general questions
✅ **Generate test cases** from requirements
✅ **Upload and process files** (PDF, DOCX, MD, etc.)
✅ **Get structured JSON output** for automation
✅ **Save results to files** for further processing
✅ **Chain multiple operations** in workflows
✅ **Integrate via shell, MCP, or custom wrappers**

## Next Steps for Your AI Agent

1. **Verify prerequisites** (Node.js, API key, dependencies)
2. **Test basic functionality**:
   ```bash
   node scripts/query-gemini.js "Test query"
   ```
3. **Test file generation**:
   ```bash
   node scripts/generate-tests.js "Generate basic tests" --json
   ```
4. **Integrate into your agent** using one of the methods above
5. **Build workflows** that combine both tools

## Questions?

See detailed documentation:
- [`scripts/QUERY_GEMINI.md`](scripts/QUERY_GEMINI.md) - Query Gemini tool
- [`scripts/GENERATE_TESTS.md`](scripts/GENERATE_TESTS.md) - Test generation tool
- [`README.md`](README.md) - Project overview

