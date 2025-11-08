export const PROMPT_PRESETS = [
  {
    id: 'smoke',
    label: 'Smoke',
    description: 'Critical happy paths that keep the product alive.',
    defaultInstruction:
      'Generate 5-8 smoke tests that validate the happiest paths, blocking issues, and critical service connectivity. Note dependencies on upstream systems.',
  },
  {
    id: 'regression',
    label: 'Regression',
    description: 'Broader surface covering historical bugs and core flows.',
    defaultInstruction:
      'Produce a regression suite that balances core flows with recently fixed bugs or risky areas. Capture 8-12 cases spanning web + mobile roles.',
  },
  {
    id: 'negative',
    label: 'Negative',
    description: 'Edge cases, validation, access control, and failure modes.',
    defaultInstruction:
      'List negative and edge-path tests that explore validation, security, and concurrency. Emphasize ambiguous requirements and data handling failures.',
  },
] as const;

export type PromptPresetId = (typeof PROMPT_PRESETS)[number]['id'];

export function getPromptPresetById(id: PromptPresetId) {
  return PROMPT_PRESETS.find((preset) => preset.id === id);
}
