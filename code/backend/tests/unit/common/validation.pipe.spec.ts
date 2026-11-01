import { Type } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ValidationFailedError } from '../../../src/common/errors/validation-failed.error';
import { MatchesProperty } from '../../../src/common/matches-property.decorator';
import { createValidationPipe } from '../../../src/common/validation.pipe';

class AddressFields {
  @IsNotEmpty()
  @IsString()
  city!: string;
}

class SampleRequest {
  @IsNotEmpty()
  @IsEmail()
  email!: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(3)
  @MaxLength(5)
  word!: string;

  @IsString()
  @MatchesProperty('word')
  wordAgain!: string;

  @ValidateNested()
  @Type(() => AddressFields)
  address!: AddressFields;
}

const validRequest = {
  email: 'owner@example.com',
  word: 'four',
  wordAgain: 'four',
  address: { city: 'Yerevan' },
};

async function validate(body: unknown): Promise<unknown> {
  return createValidationPipe().transform(body, {
    type: 'body',
    metatype: SampleRequest,
  });
}

async function failingFields(body: unknown): Promise<Record<string, string[]>> {
  const error = await validate(body).then(
    () => {
      throw new Error('expected the body to fail validation');
    },
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(ValidationFailedError);
  const response = (error as ValidationFailedError).getResponse();
  expect(response.statusCode).toBe(400);
  expect(response.message).toBe('validationFailed');
  return response.fields ?? {};
}

describe('createValidationPipe', () => {
  it('passes a valid body through as an instance of the DTO', async () => {
    const result = await validate(validRequest);

    expect(result).toBeInstanceOf(SampleRequest);
    expect(result).toEqual(validRequest);
  });

  it('drops a field the DTO does not name', async () => {
    const result = await validate({
      ...validRequest,
      redirectUrl: 'https://elsewhere.example',
    });

    expect(result).not.toHaveProperty('redirectUrl');
  });

  it('names each failing field with the code of each check it failed', async () => {
    await expect(
      failingFields({
        ...validRequest,
        email: 'not-an-email',
        word: 'toolongword',
        wordAgain: 'other',
      }),
    ).resolves.toEqual({
      email: ['invalidEmail'],
      word: ['tooLong'],
      wordAgain: ['doesNotMatch'],
    });
  });

  it('gives a too-short value its own code', async () => {
    await expect(
      failingFields({ ...validRequest, word: 'ab', wordAgain: 'ab' }),
    ).resolves.toEqual({ word: ['tooShort'] });
  });

  it('says only "required" for a missing value, whatever else it fails', async () => {
    await expect(
      failingFields({ ...validRequest, email: undefined, word: '' }),
    ).resolves.toEqual({
      email: ['required'],
      word: ['required'],
      wordAgain: ['doesNotMatch'],
    });
  });

  it('gives a value of the wrong type the "notText" code', async () => {
    const fields = await failingFields({ ...validRequest, wordAgain: 42 });

    // The order of the codes is class-validator's, and not part of the contract.
    expect(Object.keys(fields)).toEqual(['wordAgain']);
    expect([...fields.wordAgain].sort()).toEqual(['doesNotMatch', 'notText']);
  });

  it('names a nested field by its path', async () => {
    await expect(
      failingFields({ ...validRequest, address: { city: '' } }),
    ).resolves.toEqual({ 'address.city': ['required'] });
  });
});
