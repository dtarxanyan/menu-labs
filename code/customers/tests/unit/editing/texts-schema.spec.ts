import {
  textChanges,
  textsSchema,
  textsValuesOf,
} from '@/editing/texts-schema';

const fieldErrorText = (code: string) => code;
const schema = textsSchema('hy', { forCategoryOrDish: true }, fieldErrorText);

describe('the texts’ rules', () => {
  it('needs a name in the restaurant’s language', () => {
    const result = schema.safeParse(
      textsValuesOf({ en: { name: 'Omelette', description: null } }),
    );

    expect(result.success).toBe(false);
    expect(
      result.error?.issues.map((issue) => [
        issue.path.join('.'),
        issue.message,
      ]),
    ).toEqual([['hy.name', 'required']]);
  });

  it('needs a name in any language with a description', () => {
    const values = textsValuesOf({ hy: { name: 'Ձվածեղ', description: null } });
    values.ru.description = 'Три яйца';

    expect(schema.safeParse(values).error?.issues[0].path).toEqual([
      'ru',
      'name',
    ]);
  });

  it('refuses a name too long, and one with signs no name may have', () => {
    const values = textsValuesOf({ hy: { name: 'Ձվածեղ', description: null } });
    values.en.name = 'a'.repeat(121);
    values.ru.name = '🍔';

    expect(
      schema
        .safeParse(values)
        .error?.issues.map((issue) => [issue.path.join('.'), issue.message]),
    ).toEqual([
      ['en.name', 'tooLong'],
      ['ru.name', 'invalidCharacters'],
    ]);
  });
});

describe('textChanges', () => {
  const saved = {
    hy: { name: 'Ձվածեղ', description: 'Երեք ձու' },
    ru: { name: 'Омлет', description: null },
  };

  // AC4 — only what changed is written; the Armenian name stays as it was
  it('writes only the languages whose texts changed', () => {
    const edited = textsValuesOf(saved);
    edited.en = { name: 'Omelette', description: '' };

    expect(textChanges(saved, edited, 'hy')).toEqual({
      save: [{ language: 'en', texts: { name: 'Omelette' } }],
      remove: [],
    });
  });

  it('removes a language emptied, never the restaurant’s', () => {
    const edited = textsValuesOf(saved);
    edited.ru = { name: '', description: '' };

    expect(textChanges(saved, edited, 'hy')).toEqual({
      save: [],
      remove: ['ru'],
    });
  });

  it('writes a description changed under the same name, trimmed', () => {
    const edited = textsValuesOf(saved);
    edited.hy.description = '  Երեք ձու, կարագ  ';

    expect(textChanges(saved, edited, 'hy').save).toEqual([
      {
        language: 'hy',
        texts: { name: 'Ձվածեղ', description: 'Երեք ձու, կարագ' },
      },
    ]);
  });
});
