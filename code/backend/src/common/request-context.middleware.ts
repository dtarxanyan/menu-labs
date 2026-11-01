import type { IncomingMessage, ServerResponse } from 'node:http';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScopeContextService } from '../database/scope-context.service';
import { DomainService } from '../domain/domain.service';
import { NotFoundError } from './errors/not-found.error';
import { normalizeHostname } from './hostname';
import { rememberRequestHost } from './request-host.decorator';

/**
 * Gives every request its partner and restaurant before anything else runs, from the
 * address the caller names in the request-host header — never from the request's own
 * host, which is internal when a server app calls the API (ADR-0016).
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  private readonly requestHostHeader: string;

  constructor(
    private readonly domainService: DomainService,
    private readonly scopeContext: ScopeContextService,
    configService: ConfigService,
  ) {
    // Node gives header names in lower case.
    this.requestHostHeader = configService
      .getOrThrow<string>('REQUEST_HOST_HEADER')
      .toLowerCase();
  }

  async use(
    request: IncomingMessage,
    _response: ServerResponse,
    next: () => void,
  ): Promise<void> {
    const requestHost = request.headers[this.requestHostHeader];
    const scope =
      typeof requestHost === 'string'
        ? await this.domainService.resolveScope(requestHost)
        : null;
    if (!scope || typeof requestHost !== 'string') {
      // 404, not 403: an address that resolves nothing must not hint that something is
      // there (nest-dev.md, Error Handling).
      throw new NotFoundError();
    }
    rememberRequestHost(request, normalizeHostname(requestHost));
    // `next` starts the rest of the request inside the scope, so everything it calls —
    // however much later — runs in it. Nothing here waits for the request to finish.
    void this.scopeContext.runWithScope(scope, async () => next());
  }
}
