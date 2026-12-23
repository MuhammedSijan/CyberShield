"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeUnifiedThreatProxy = exports.getProviderStatusProxy = exports.shieldAssistantProxy = exports.securityAdvisoryProxy = exports.explainPasswordProxy = exports.analyzeQrProxy = exports.analyzeFileProxy = exports.analyzePhishingProxy = exports.analyzeUrlProxy = void 0;
const node_dns_1 = __importDefault(require("node:dns"));
try {
    node_dns_1.default.setDefaultResultOrder("ipv4first");
}
catch {
    // Ignore in non-Node runtimes
}
var url_1 = require("./url");
Object.defineProperty(exports, "analyzeUrlProxy", { enumerable: true, get: function () { return url_1.analyzeUrlProxy; } });
var phishing_1 = require("./phishing");
Object.defineProperty(exports, "analyzePhishingProxy", { enumerable: true, get: function () { return phishing_1.analyzePhishingProxy; } });
var file_1 = require("./file");
Object.defineProperty(exports, "analyzeFileProxy", { enumerable: true, get: function () { return file_1.analyzeFileProxy; } });
var qr_1 = require("./qr");
Object.defineProperty(exports, "analyzeQrProxy", { enumerable: true, get: function () { return qr_1.analyzeQrProxy; } });
var password_1 = require("./password");
Object.defineProperty(exports, "explainPasswordProxy", { enumerable: true, get: function () { return password_1.explainPasswordProxy; } });
var advisory_1 = require("./advisory");
Object.defineProperty(exports, "securityAdvisoryProxy", { enumerable: true, get: function () { return advisory_1.securityAdvisoryProxy; } });
var assistant_1 = require("./assistant");
Object.defineProperty(exports, "shieldAssistantProxy", { enumerable: true, get: function () { return assistant_1.shieldAssistantProxy; } });
var providerStatus_1 = require("./providerStatus");
Object.defineProperty(exports, "getProviderStatusProxy", { enumerable: true, get: function () { return providerStatus_1.getProviderStatusProxy; } });
var unified_1 = require("./unified");
Object.defineProperty(exports, "analyzeUnifiedThreatProxy", { enumerable: true, get: function () { return unified_1.analyzeUnifiedThreatProxy; } });
//# sourceMappingURL=index.js.map