import type { CopilotMode } from "./systemPrompt";

export const CHIEF_OF_STAFF_SCOPE_NOTE =
  "I can only see information exposed by tools available in this OmniRoute instance. " +
  "This assistant currently has local OmniRoute configuration, CodeGraph, and read-only CLI " +
  "tools; it has no connected email, calendar, GitHub, messaging, or deployment integration. " +
  "It uses deterministic intent matching rather than invoking a configured AI model.";

const CONFIRMATION_PREFIX = /^confirm\s*:\s*/i;

const CONFIRMATION_REQUIRED_TOOLS = new Set(["createCombo", "createApiKey", "revokeApiKey"]);

export function normalizeCopilotMode(mode: CopilotMode | undefined): CopilotMode {
  return mode === "chief-of-staff" ? mode : "copilot";
}

export function getConfirmedInstruction(text: string): string | null {
  const match = text.match(CONFIRMATION_PREFIX);
  return match ? text.slice(match[0].length).trim() : null;
}

export function requiresChiefOfStaffConfirmation(toolName: string): boolean {
  return CONFIRMATION_REQUIRED_TOOLS.has(toolName);
}

export function getChiefOfStaffConfirmationMessage(action: string): string {
  return (
    `I have not performed this change. Review the request below, then send it again with ` +
    `\`confirm:\` at the beginning if you want me to proceed:\n\n> ${action}\n\n${CHIEF_OF_STAFF_SCOPE_NOTE}`
  );
}

export function getChiefOfStaffStarterResponse(): string {
  return (
    `I can help organize priorities, explain OmniRoute, inspect configured providers and ` +
    `combos, and investigate indexed code. Ask for a **briefing** to see the local status ` +
    `available to me, or ask a specific question. For supported configuration changes, ` +
    `I'll show the request and ask you to confirm before executing it; some actions may ` +
    `require the dashboard or terminal.\n\n` +
    CHIEF_OF_STAFF_SCOPE_NOTE
  );
}
