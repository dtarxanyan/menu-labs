import { randomInt } from 'node:crypto';

/**
 * Lower-case letters and digits, without those read as one another — `0` and `o`, `1`,
 * `l` and `i` — so a code typed from a card comes out right (ML-0027 planning).
 */
export const spotCodeAlphabet = '23456789abcdefghjkmnpqrstuvwxyz';

/** 31⁶, about 887 million codes: another table's cannot be guessed (ADR-0032). */
export const spotCodeLength = 6;

/** A new table's code, random, for its QR link (SPEC-0003, FR10). */
export function newSpotCode(): string {
  return Array.from(
    { length: spotCodeLength },
    () => spotCodeAlphabet[randomInt(spotCodeAlphabet.length)],
  ).join('');
}
