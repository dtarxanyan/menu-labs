import type { IncomingMessage } from 'node:http';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { Language } from '../generated/prisma/client';

const supportedLanguages = new Set<string>(Object.values(Language));

/**
 * The language an `Accept-Language` header asks for: the first tag, in the order
 * written, whose primary language is one we support — `en-US` counts as `en`. None when
 * no tag is supported or there is no header; the caller then uses the restaurant's
 * language (nest-dev.md, Texts in several languages).
 */
export function requestLanguageOf(
  acceptLanguage: string | undefined,
): Language | undefined {
  for (const part of (acceptLanguage ?? '').split(',')) {
    const primaryLanguage = part
      .split(';')[0]
      .trim()
      .split('-')[0]
      .toLowerCase();
    if (supportedLanguages.has(primaryLanguage)) {
      return primaryLanguage as Language;
    }
  }
  return undefined;
}

/** The language the request asks its texts in, as `requestLanguageOf` reads it. */
export const RequestLanguage = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Language | undefined =>
    requestLanguageOf(
      context.switchToHttp().getRequest<IncomingMessage>().headers[
        'accept-language'
      ],
    ),
);
