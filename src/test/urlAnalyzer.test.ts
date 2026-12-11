import { describe, it, expect } from 'vitest';
import { analyzeUrlSafety } from '../services/securityEngine/urlAnalyzer';

describe('URL Safety Analyzer Engine', () => {
  it('correctly classifies a standard clean URL without false positives', () => {
    const result = analyzeUrlSafety('https://learn.microsoft.com/en-us/azure/');
    expect(result.overallStatus).toBe('clean');
    expect(result.riskLevel).toBe('No obvious risk detected');
    expect(result.riskScore).toBeLessThan(20);
    // Should NOT flag numbers or "rn" as typosquatting
    const typosquat = result.findings.find(f => f.title.includes('Typosquatting') || f.title.includes('Lookalike Domain'));
    expect(typosquat).toBeUndefined();
  });

  it('correctly classifies standard google.com as safe', () => {
    const result = analyzeUrlSafety('https://www.google.com/search?q=cybersecurity');
    expect(result.overallStatus).toBe('clean');
    expect(result.riskLevel).toBe('No obvious risk detected');
  });

  it('detects deceptive subdomain spoofing', () => {
    // Example: attacker puts brand in subdomain of a different registered domain
    const result = analyzeUrlSafety('https://paypal.com.account-update.xyz/login');
    expect(['Suspicious', 'High risk']).toContain(result.riskLevel);
    const deceptiveFinding = result.findings.find(f => f.title.includes('Deceptive Subdomain'));
    expect(deceptiveFinding).toBeDefined();
    expect(deceptiveFinding?.severity).toBe('high');
  });

  it('detects brand-targeted lookalike homoglyphs (e.g., paypa1)', () => {
    const result = analyzeUrlSafety('https://paypa1.com/signin');
    expect(['Suspicious', 'High risk']).toContain(result.riskLevel);
    const homoglyph = result.findings.find(f => f.title.includes('Lookalike Domain'));
    expect(homoglyph).toBeDefined();
  });

  it('detects direct numeric public IP and private IP hostnames', () => {
    // Private IP
    const privateResult = analyzeUrlSafety('http://192.168.1.1/admin');
    const privateIpFinding = privateResult.findings.find(f => f.title.includes('Private Network IP'));
    expect(privateIpFinding).toBeDefined();

    // Public numeric IP
    const publicResult = analyzeUrlSafety('http://185.220.101.5/login');
    expect(['Suspicious', 'High risk']).toContain(publicResult.riskLevel);
    const publicIpFinding = publicResult.findings.find(f => f.title.includes('Numeric IP Address'));
    expect(publicIpFinding).toBeDefined();
  });

  it('detects embedded credentials in URL', () => {
    const result = analyzeUrlSafety('https://admin:supersecret@mybank.com/transfer');
    const credFinding = result.findings.find(f => f.title.includes('Embedded Authentication Credentials'));
    expect(credFinding).toBeDefined();
    expect(credFinding?.severity).toBe('high');
  });

  it('detects non-standard ports', () => {
    const result = analyzeUrlSafety('http://example.com:8443/api');
    const portFinding = result.findings.find(f => f.title.includes('Non-Standard Web Port'));
    expect(portFinding).toBeDefined();
  });

  it('detects internationalized punycode domain', () => {
    const result = analyzeUrlSafety('https://xn--e1afmkfd.xn--p1ai/test');
    const idnFinding = result.findings.find(f => f.title.includes('Internationalized Domain'));
    expect(idnFinding).toBeDefined();
  });

  it('handles invalid / malformed URL gracefully without crashing', () => {
    const result = analyzeUrlSafety('http://[invalid-ipv6-bracket');
    expect(result.overallStatus).toBe('failed');
    expect(result.riskLevel).toBe('Analysis failed');
    expect(result.findings[0].title).toBe('Malformed URL Syntax');
  });

  it('documents clear analysis limitations regarding external threat feed', () => {
    const result = analyzeUrlSafety('https://example.com');
    expect(result.analysisLimitations.length).toBeGreaterThan(0);
    expect(result.analysisLimitations.some(l => l.includes('heuristic analysis') || l.includes('sandbox'))).toBe(true);
  });
});
