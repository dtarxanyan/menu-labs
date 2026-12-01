import {
  newSpotCode,
  spotCodeAlphabet,
  spotCodeLength,
} from '../../../src/spot/spot-code';

describe('newSpotCode', () => {
  const codes = Array.from({ length: 200 }, () => newSpotCode());

  it('makes codes of six characters, each from the alphabet', () => {
    expect(spotCodeLength).toBe(6);
    for (const code of codes) {
      expect(code).toHaveLength(spotCodeLength);
      expect(
        [...code].every((character) => spotCodeAlphabet.includes(character)),
      ).toBe(true);
    }
  });

  it('never uses characters read as one another', () => {
    expect(codes.join('')).not.toMatch(/[01ilo]/);
  });

  it('makes a different code each time', () => {
    expect(new Set(codes).size).toBe(codes.length);
  });
});
