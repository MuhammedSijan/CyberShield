import { describe, it, expect } from 'vitest';
import { generateSecurePassword } from '../services/securityEngine/passwordGenerator';

describe('Password Generator Engine', () => {
  it('generates a password of the requested length', () => {
    const pwd16 = generateSecurePassword({
      length: 16,
      includeUppercase: true,
      includeLowercase: true,
      includeNumbers: true,
      includeSymbols: true,
      avoidAmbiguous: false,
    });
    expect(pwd16.length).toBe(16);

    const pwd28 = generateSecurePassword({
      length: 28,
      includeUppercase: true,
      includeLowercase: true,
      includeNumbers: true,
      includeSymbols: true,
      avoidAmbiguous: false,
    });
    expect(pwd28.length).toBe(28);
  });

  it('guarantees inclusion of all selected character categories', () => {
    const pwd = generateSecurePassword({
      length: 20,
      includeUppercase: true,
      includeLowercase: true,
      includeNumbers: true,
      includeSymbols: true,
      avoidAmbiguous: false,
    });

    expect(/[A-Z]/.test(pwd)).toBe(true);
    expect(/[a-z]/.test(pwd)).toBe(true);
    expect(/[0-9]/.test(pwd)).toBe(true);
    expect(/[^A-Za-z0-9]/.test(pwd)).toBe(true);
  });

  it('avoids ambiguous characters when flag is active', () => {
    const ambiguousChars = ['l', '1', 'I', 'o', '0', 'O', '`', '~', '|'];
    for (let i = 0; i < 20; i++) {
      const pwd = generateSecurePassword({
        length: 24,
        includeUppercase: true,
        includeLowercase: true,
        includeNumbers: true,
        includeSymbols: true,
        avoidAmbiguous: true,
      });

      for (const char of ambiguousChars) {
        expect(pwd.includes(char)).toBe(false);
      }
    }
  });

  it('enforces safe boundary constraints (between 8 and 64)', () => {
    const pwdMin = generateSecurePassword({
      length: 4, // under min
      includeUppercase: true,
      includeLowercase: true,
      includeNumbers: true,
      includeSymbols: true,
      avoidAmbiguous: false,
    });
    expect(pwdMin.length).toBe(8);

    const pwdMax = generateSecurePassword({
      length: 120, // over max
      includeUppercase: true,
      includeLowercase: true,
      includeNumbers: true,
      includeSymbols: true,
      avoidAmbiguous: false,
    });
    expect(pwdMax.length).toBe(64);
  });
});
