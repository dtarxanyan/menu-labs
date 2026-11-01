import { validate } from 'class-validator';
import { MatchesProperty } from '../../../src/common/matches-property.decorator';

class PasswordPair {
  password!: string;

  @MatchesProperty('password')
  passwordConfirmation!: string;
}

function pair(password: unknown, passwordConfirmation: unknown): PasswordPair {
  return Object.assign(new PasswordPair(), { password, passwordConfirmation });
}

describe('MatchesProperty', () => {
  it('accepts a value equal to the other property', async () => {
    await expect(validate(pair('secret-1', 'secret-1'))).resolves.toEqual([]);
  });

  it.each([
    ['a different value', 'secret-1', 'secret-2'],
    ['a different letter case', 'secret-1', 'SECRET-1'],
    ['a missing value', 'secret-1', undefined],
    ['the same text as another type', '12345678', 12345678],
  ])('refuses %s', async (_case, password, passwordConfirmation) => {
    const errors = await validate(pair(password, passwordConfirmation));

    expect(errors).toHaveLength(1);
    expect(errors[0].property).toBe('passwordConfirmation');
    expect(Object.keys(errors[0].constraints ?? {})).toEqual([
      'matchesProperty',
    ]);
  });
});
