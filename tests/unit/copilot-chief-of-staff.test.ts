import test from "node:test";
import assert from "node:assert/strict";

const { processCopilotChat } = await import("../../src/lib/copilot/engine.ts");
const {
  CHIEF_OF_STAFF_SCOPE_NOTE,
  getChiefOfStaffConfirmationMessage,
  getConfirmedInstruction,
  normalizeCopilotMode,
  requiresChiefOfStaffConfirmation,
} = await import("../../src/lib/copilot/chiefOfStaff.ts");
const { getCopilotSystemPrompt } = await import("../../src/lib/copilot/systemPrompt.ts");

test("Chief of Staff mode is opt-in and accepts only its explicit mode identifier", () => {
  assert.equal(normalizeCopilotMode(undefined), "copilot");
  assert.equal(normalizeCopilotMode("chief-of-staff"), "chief-of-staff");
  assert.equal(normalizeCopilotMode("copilot"), "copilot");
});

test("confirmation prefix is recognized without treating normal text as approval", () => {
  assert.equal(getConfirmedInstruction("create api key named staging"), null);
  assert.equal(
    getConfirmedInstruction("Confirm: create api key named staging"),
    "create api key named staging"
  );
  assert.equal(getConfirmedInstruction("confirm:   "), "");
});

test("Chief of Staff requires confirmation for credential and configuration mutations", () => {
  for (const tool of ["createCombo", "createApiKey", "revokeApiKey"]) {
    assert.equal(requiresChiefOfStaffConfirmation(tool), true);
  }
  for (const tool of ["listProviders", "listCombos", "searchCodeGraph"]) {
    assert.equal(requiresChiefOfStaffConfirmation(tool), false);
  }
  assert.match(getChiefOfStaffConfirmationMessage("create api key named staging"), /confirm:/);
  assert.match(getChiefOfStaffConfirmationMessage("create api key named staging"), /not performed/);
});

test("Chief of Staff prompt discloses its scope, integrations, and execution limits", () => {
  const prompt = getCopilotSystemPrompt("chief-of-staff");
  assert.match(prompt, /Chief of Staff mode/);
  assert.match(prompt, /explicit confirmation/);
  assert.match(prompt, /does not invoke a configured LLM/);
  assert.match(prompt, /email, calendar, GitHub/);
});

test("Chief of Staff asks for confirmation before creating an API key", async () => {
  const response = await processCopilotChat({
    mode: "chief-of-staff",
    messages: [{ role: "user", content: "create api key named staging" }],
  });
  assert.match(response.message, /I have not performed this change/);
  assert.match(response.message, /confirm:.*create api key named staging/s);
  assert.equal(response.toolCalls, undefined);
});

test("Chief of Staff reports unavailable external actions instead of pretending to execute them", async () => {
  const response = await processCopilotChat({
    mode: "chief-of-staff",
    messages: [{ role: "user", content: "send an email to the team" }],
  });
  assert.match(response.message, /don't have a connected integration/);
  assert.match(response.message, /no connected email/);
  assert.equal(response.toolCalls, undefined);
});

test("Chief of Staff briefing uses configured local status tools and exposes their results", async () => {
  const response = await processCopilotChat({
    mode: "chief-of-staff",
    messages: [{ role: "user", content: "Give me a briefing" }],
  });
  assert.match(response.message, /## OmniRoute briefing/);
  assert.match(response.message, /Configured providers/);
  assert.match(response.message, /Routing combos/);
  assert.deepEqual(
    response.toolCalls?.map(({ name }) => name),
    ["listProviders", "listCombos"]
  );
  assert.ok(response.message.includes(CHIEF_OF_STAFF_SCOPE_NOTE));
});

test("Chief of Staff fallback states what it can do and where its awareness ends", async () => {
  const response = await processCopilotChat({
    mode: "chief-of-staff",
    messages: [{ role: "user", content: "help me prioritize my week" }],
  });
  assert.match(response.message, /briefing/);
  assert.ok(response.message.includes(CHIEF_OF_STAFF_SCOPE_NOTE));
});
