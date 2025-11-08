export const extractTextFromChunk = (chunk: unknown) => {
  if (!chunk || typeof chunk !== 'object') {
    return '';
  }
  const candidates = (chunk as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }).candidates;
  if (!candidates?.length) {
    return '';
  }
  const parts = candidates[0]?.content?.parts ?? [];
  return parts
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('');
};

export const coerceJson = (raw: string) => {
  const trimmed = raw.trim();
  const attempts = buildJsonCandidates(trimmed);
  let lastError: unknown = null;

  for (const attempt of attempts) {
    const parsed = parseWithRepair(attempt);
    if (parsed.success) {
      return parsed.value;
    }
    lastError = parsed.error;
  }

  if (lastError instanceof Error) {
    throw lastError;
  }
  throw new Error('Unable to coerce JSON response.');
};

const buildJsonCandidates = (value: string) => {
  const candidates = new Set<string>();
  if (value.length > 0) {
    candidates.add(value);
  }
  const sliced = sliceJsonFromText(value);
  if (sliced) {
    candidates.add(sliced);
  }
  return Array.from(candidates);
};

const sliceJsonFromText = (text: string) => {
  const start = text.indexOf('{');
  if (start < 0) {
    return null;
  }
  const end = text.lastIndexOf('}');
  if (end > start) {
    return text.slice(start, end + 1);
  }
  return text.slice(start);
};

const parseWithRepair = (input: string) => {
  const initial = safeParse(input);
  if (initial.success) {
    return initial;
  }

  const repaired = repairTruncatedJson(input);
  if (repaired) {
    return safeParse(repaired);
  }

  return initial;
};

const safeParse = (input: string) => {
  try {
    return { success: true as const, value: JSON.parse(input) };
  } catch (error) {
    return { success: false as const, error };
  }
};

const repairTruncatedJson = (input: string) => {
  const missingClosings = detectMissingClosings(input);
  if (!missingClosings) {
    return null;
  }
  return input + missingClosings;
};

const detectMissingClosings = (input: string) => {
  const stack: string[] = [];
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === '\\') {
      if (inString) {
        escaped = true;
      }
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (inString) {
      continue;
    }
    if (char === '{') {
      stack.push('}');
      continue;
    }
    if (char === '[') {
      stack.push(']');
      continue;
    }
    if (char === '}' || char === ']') {
      const expected = stack.pop();
      if (expected !== char) {
        return null;
      }
    }
  }

  if (inString) {
    return null;
  }

  if (stack.length === 0) {
    return '';
  }

  return [...stack].reverse().join('');
};
