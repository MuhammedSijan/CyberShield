import type { SecurityAuditResult } from './types';
import type { DomainIntelBackendResult } from '../ai/aiTypes';

export interface FileAuditMetadataView {
  sha256: string | null;
  extension: string;
  magicFormat: string;
  mimeType: string;
  fileSize: number;
  archiveInspected: boolean;
  archiveEntryCount: number;
}

export interface PhishingCountersView {
  credentials: number;
  urgency: number;
  financial: number;
  impersonation: number;
  linkCount: number;
  isEmlFormat: boolean;
  isAwarenessAdvisory: boolean;
  extractedUrls: string[];
}

export interface UrlMetadataView {
  normalizedUrl: string;
  protocol: string;
  port: string;
  hostname: string;
  subdomain: string;
  apexDomain: string;
  pathname: string;
  isIpAddress: boolean;
  domainIntel?: DomainIntelBackendResult;
}

function toSafeCount(val: unknown): number {
  if (Array.isArray(val)) return val.length;
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.round(val));
  return 0;
}

export function extractFileMetadata(audit: SecurityAuditResult | null): FileAuditMetadataView {
  const raw = (audit?.rawDetails || {}) as Record<string, unknown>;
  const rawHash = raw.sha256 ?? raw.sha256Hash;
  const sha256Candidate = typeof rawHash === 'string' && /^[a-fA-F0-9]{64}$/.test(rawHash.trim())
    ? rawHash.trim()
    : null;

  const rawExt = raw.extension ?? raw.declaredExtension;
  const rawFormat = raw.magicFormat ?? raw.detectedFormat;

  return {
    sha256: sha256Candidate,
    extension: typeof rawExt === 'string' && rawExt.trim() ? rawExt.trim() : 'none',
    magicFormat:
      typeof rawFormat === 'string' && rawFormat.trim()
        ? rawFormat.trim()
        : 'Unrecognized / Plain Text',
    mimeType:
      typeof raw.mimeType === 'string' && raw.mimeType.trim()
        ? raw.mimeType.trim()
        : 'application/octet-stream',
    fileSize: typeof raw.fileSize === 'number' && Number.isFinite(raw.fileSize) ? raw.fileSize : 0,
    archiveInspected: Boolean(raw.archiveInspected),
    archiveEntryCount:
      typeof raw.archiveEntryCount === 'number' && Number.isFinite(raw.archiveEntryCount)
        ? raw.archiveEntryCount
        : 0,
  };
}

export function extractPhishingCounters(audit: SecurityAuditResult | null): PhishingCountersView {
  const raw = (audit?.rawDetails || {}) as Record<string, unknown>;
  const extractedUrls = Array.isArray(raw.extractedUrls)
    ? raw.extractedUrls.filter((u): u is string => typeof u === 'string')
    : [];

  return {
    credentials: toSafeCount(raw.credentialHits),
    urgency: toSafeCount(raw.urgencyHits),
    financial: toSafeCount(raw.financialHits),
    impersonation: toSafeCount(raw.impersonationHits),
    linkCount:
      typeof raw.linkCount === 'number' && Number.isFinite(raw.linkCount)
        ? raw.linkCount
        : extractedUrls.length,
    isEmlFormat: Boolean(raw.isEmlFormat),
    isAwarenessAdvisory: Boolean(raw.isAwarenessAdvisory),
    extractedUrls,
  };
}

export function extractUrlMetadata(audit: SecurityAuditResult | null): UrlMetadataView {
  const raw = (audit?.rawDetails || {}) as Record<string, unknown>;
  return {
    normalizedUrl: typeof raw.normalizedUrl === 'string' ? raw.normalizedUrl : '',
    protocol: typeof raw.protocol === 'string' ? raw.protocol : 'unknown',
    port: typeof raw.port === 'string' ? raw.port : '—',
    hostname: typeof raw.hostname === 'string' ? raw.hostname : '',
    subdomain: typeof raw.subdomain === 'string' ? raw.subdomain : '',
    apexDomain: typeof raw.apexDomain === 'string' ? raw.apexDomain : '',
    pathname: typeof raw.pathname === 'string' ? raw.pathname : '/',
    isIpAddress: Boolean(raw.isIpAddress),
    domainIntel: raw.domainIntel as DomainIntelBackendResult | undefined,
  };
}
