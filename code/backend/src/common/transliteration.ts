// Latin letters for a slug (SPEC-0001, FR4; SPEC-0002, FR4). Our own tables, so the rules
// are exactly these and cannot change with a library's version (ML-0006 planning).

// Russian: ICAO Doc 9303, as in passports.
// prettier-ignore
const russianLetters: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i',
  й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't',
  у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: 'ie', ы: 'y',
  ь: '', э: 'e', ю: 'iu', я: 'ia',
};

// Armenian: BGN/PCGN without the apostrophes. `ու`, `և` and the letters that change at the
// start of a word are handled in `transliterateArmenian`.
// prettier-ignore
const armenianLetters: Record<string, string> = {
  ա: 'a', բ: 'b', գ: 'g', դ: 'd', ե: 'e', զ: 'z', է: 'e', ը: 'y', թ: 't', ժ: 'zh',
  ի: 'i', լ: 'l', խ: 'kh', ծ: 'ts', կ: 'k', հ: 'h', ձ: 'dz', ղ: 'gh', ճ: 'ch', մ: 'm',
  յ: 'y', ն: 'n', շ: 'sh', ո: 'o', չ: 'ch', պ: 'p', ջ: 'j', ռ: 'r', ս: 's', վ: 'v',
  տ: 't', ր: 'r', ց: 'ts', ւ: 'v', փ: 'p', ք: 'k', և: 'ev', օ: 'o', ֆ: 'f',
};

function isArmenianLetter(character: string | undefined): boolean {
  return character !== undefined && character in armenianLetters;
}

function transliterateArmenian(characters: string[], index: number): string {
  const character = characters[index];
  const startsWord = !isArmenianLetter(characters[index - 1]);
  if (character === 'ո' && characters[index + 1] === 'ւ') {
    return 'u';
  }
  if (character === 'ւ' && characters[index - 1] === 'ո') {
    return '';
  }
  if (startsWord && character === 'ե') {
    return 'ye';
  }
  if (startsWord && character === 'ո') {
    return 'vo';
  }
  return armenianLetters[character];
}

/**
 * The text in lower-case Latin letters. Armenian and Russian are transliterated; accented
 * Latin letters lose their accents; anything else is kept as it is, for the slug rules to
 * drop.
 */
export function transliterate(text: string): string {
  const characters = Array.from(text.toLowerCase());
  const latin = characters
    .map((character, index) =>
      isArmenianLetter(character)
        ? transliterateArmenian(characters, index)
        : (russianLetters[character] ?? character),
    )
    .join('');
  // After the tables, not before: decomposing first would split `й` into `и` and a mark.
  return latin.normalize('NFKD').replace(/\p{M}/gu, '');
}
