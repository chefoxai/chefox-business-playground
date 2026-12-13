import { readFile } from "node:fs/promises";

const path = new URL("../../automation/n8n/chefox-tenant-messenger.workflow.json", import.meta.url);
const workflow = JSON.parse(await readFile(path, "utf8"));
if (!Array.isArray(workflow.nodes) || workflow.nodes.length < 10) throw new Error("Tenant workflow is missing required nodes");
if (workflow.active !== false) throw new Error("Workflow template must be inactive until configured and tested");

const names = new Set();
const ids = new Set();
for (const node of workflow.nodes) {
  if (!node.name || names.has(node.name)) throw new Error("Workflow node names must be present and unique");
  if (!node.id || ids.has(node.id)) throw new Error("Workflow node IDs must be present and unique");
  names.add(node.name);
  ids.add(node.id);
}
const webhook = workflow.nodes.find((node) => node.name === "Tenant Messenger Webhook");
if (webhook?.parameters?.path !== "chefox-tenant-messenger") throw new Error("Unexpected tenant webhook path");
const createOrderNode = workflow.nodes.find((node) => node.name === "Create Messenger Order");
if (!createOrderNode?.parameters?.jsonBody?.includes("sourceMessageId")) throw new Error("Messenger order idempotency key is not forwarded to the API");
if (!createOrderNode?.parameters?.jsonBody?.includes("confirmationMessage")) throw new Error("Raw customer confirmation is not forwarded to the API");
if (createOrderNode.onError !== "continueRegularOutput") throw new Error("Order validation errors must return a safe Messenger response");
const promptCode = workflow.nodes.find((node) => node.name === "Build AI Prompt")?.parameters?.jsCode || "";
if (!/explicitly confirms/i.test(promptCode) || !/pending order/i.test(promptCode) || !promptCode.includes("context.pendingOrder")) throw new Error("AI prompt must store and require explicit confirmation of the pending order");
if (!promptCode.includes("storeSettings") || !promptCode.includes("deliveryPolicy")) throw new Error("AI prompt must receive the merchant's saved delivery policy");
if (!promptCode.includes("unitPrice") || !promptCode.includes("subtotal") || !promptCode.includes("deliveryFee") || !promptCode.includes("total")) throw new Error("Pending order context must retain the quoted prices and delivery total");
if (promptCode.includes('"deliveryFee":number')) throw new Error("AI must not generate delivery fees");
const aiNode = workflow.nodes.find((node) => node.name === "Generate Structured AI Reply");
if (aiNode?.parameters?.url !== "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent") {
  throw new Error("Tenant workflow must use the pinned, supported Gemini 3.8 Flash GenerateContent endpoint");
}
if (aiNode?.parameters?.jsonBody?.includes("responseMimeType") !== true) {
  throw new Error("Gemini must return structured JSON for safe workflow parsing");
}
if (aiNode?.onError !== "continueRegularOutput") throw new Error("Gemini failures must fall back to a customer-safe reply");
const parseCode = workflow.nodes.find((node) => node.name === "Parse AI Result")?.parameters?.jsCode || "";
if (!parseCode.includes("দুঃখিত") || !parseCode.includes("JSON.parse")) throw new Error("Gemini parse failures must return a safe fallback reply");
const confirmationCode = workflow.nodes.find((node) => node.name === "Build Order Confirmation")?.parameters?.jsCode || "";
if (!confirmationCode.includes("delivery_fee") || !confirmationCode.includes("Subtotal:")) throw new Error("Messenger order confirmation must show the merchant delivery fee and subtotal");
for (const name of ["Get Customer Products","Get Conversation Context","Create Messenger Order","Save Conversation Context","Send Messenger Reply"]) {
  if (!names.has(name)) throw new Error("Missing required workflow node: " + name);
}
for (const [source, output] of Object.entries(workflow.connections || {})) {
  if (!names.has(source)) throw new Error("Connection source does not exist: " + source);
  for (const branch of output.main || []) {
    for (const edge of branch) if (!names.has(edge.node)) throw new Error("Connection target does not exist: " + edge.node);
  }
}
const credentialNodeNames = ["Get Customer Products","Get Conversation Context","Create Messenger Order","Save Conversation Context","Send Messenger Reply","Generate Structured AI Reply"];
for (const name of credentialNodeNames) {
  const node = workflow.nodes.find((item) => item.name === name);
  if (node?.parameters?.authentication !== "genericCredentialType" || node?.parameters?.genericAuthType !== "httpHeaderAuth") {
    throw new Error("Node must use an encrypted n8n Header Auth credential: " + name);
  }
  if (node.parameters.headerParameters?.parameters?.some((header) => /key|secret|token/i.test(header.name || ""))) {
    throw new Error("Static secret headers must not be stored in workflow JSON: " + name);
  }
}
const serialized = JSON.stringify(workflow);
if (/REPLACE_WITH_(?:API_KEY|ACCESS_TOKEN|SECRET|TOKEN)/i.test(serialized) || serialized.includes("AIza") || serialized.includes("EAAG")) {
  throw new Error("Workflow JSON must not contain API key or access-token placeholders/secrets");
}
console.log("Tenant Messenger n8n workflow structure is valid");
