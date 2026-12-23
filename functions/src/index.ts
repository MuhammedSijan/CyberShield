import dns from "node:dns";

try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Ignore in non-Node runtimes
}

export { analyzeUrlProxy } from "./url";
export { analyzePhishingProxy } from "./phishing";
export { analyzeFileProxy } from "./file";
export { analyzeQrProxy } from "./qr";
export { explainPasswordProxy } from "./password";
export { securityAdvisoryProxy } from "./advisory";
export { shieldAssistantProxy } from "./assistant";
export { getProviderStatusProxy } from "./providerStatus";
export { analyzeUnifiedThreatProxy } from "./unified";
