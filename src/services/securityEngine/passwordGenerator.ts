export interface PasswordGeneratorOptions {
  length: number;
  includeUppercase: boolean;
  includeLowercase: boolean;
  includeNumbers: boolean;
  includeSymbols: boolean;
  excludeAmbiguous?: boolean;
  avoidAmbiguous?: boolean;
}

const UPPERCASE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE_CHARS = 'abcdefghijklmnopqrstuvwxyz';
const NUMBER_CHARS = '0123456789';
const SYMBOL_CHARS = '!@#$%^&*()_+-=[]{}|;:,.<>?';

const AMBIGUOUS_CHARS = new Set(['0', 'O', 'o', '1', 'l', 'I', '|', '`', '\'', '~']);

/**
 * Filter out ambiguous characters from a charset
 */
function filterAmbiguous(charset: string): string {
  return charset.split('').filter(c => !AMBIGUOUS_CHARS.has(c)).join('');
}

/**
 * Cryptographically secure random integer in range [0, max - 1]
 */
function secureRandomInt(max: number): number {
  if (max <= 0) return 0;
  // Exact 32-bit range [0, 2^32) rejection sampling to eliminate modulo bias completely
  const threshold = Math.floor(0x100000000 / max) * max;
  const buffer = new Uint32Array(1);

  while (true) {
    crypto.getRandomValues(buffer);
    const val = buffer[0];
    if (val < threshold) {
      return val % max;
    }
  }
}

/**
 * Cryptographically secure Fisher-Yates array shuffle
 */
function secureShuffle<T>(array: T[]): T[] {
  const result = [...array];
  for (let i = result.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Generates a cryptographically secure random password using Web Crypto API.
 * Ensures all selected character requirements are strictly satisfied without positional predictability.
 */
export function generateSecurePassword(options: PasswordGeneratorOptions): string {
  const length = Math.max(8, Math.min(64, options.length));

  let upper = options.includeUppercase ? UPPERCASE_CHARS : '';
  let lower = options.includeLowercase ? LOWERCASE_CHARS : '';
  let numbers = options.includeNumbers ? NUMBER_CHARS : '';
  let symbols = options.includeSymbols ? SYMBOL_CHARS : '';

  const isExclude = Boolean(options.excludeAmbiguous || options.avoidAmbiguous);
  if (isExclude) {
    upper = filterAmbiguous(upper);
    lower = filterAmbiguous(lower);
    numbers = filterAmbiguous(numbers);
    symbols = filterAmbiguous(symbols);
  }

  const selectedPools: string[] = [upper, lower, numbers, symbols].filter(p => p.length > 0);

  // If no pools selected, default to lowercase + numbers
  if (selectedPools.length === 0) {
    return generateSecurePassword({
      ...options,
      includeLowercase: true,
      includeNumbers: true
    });
  }

  const passwordChars: string[] = [];

  // Guarantee at least one character from each selected pool
  for (const pool of selectedPools) {
    const randomIdx = secureRandomInt(pool.length);
    passwordChars.push(pool[randomIdx]);
  }

  // Combine full charset for the remainder of the password
  const combinedCharset = selectedPools.join('');

  // Fill the remaining length
  while (passwordChars.length < length) {
    const randomIdx = secureRandomInt(combinedCharset.length);
    passwordChars.push(combinedCharset[randomIdx]);
  }

  // Shuffle the array to eliminate predictable placement of the guaranteed characters
  const shuffledChars = secureShuffle(passwordChars);

  return shuffledChars.join('');
}
