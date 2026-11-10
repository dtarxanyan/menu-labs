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
 * address the caller names in the request-host header — or, with no header, from the
 * request's own `Host`: a browser going to a page, the SSO endpoint, cannot add a header
 * (ADR-0016, revised in ML-0007). A server app's own host is internal and resolves
 * nothing, so it must send the header.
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
    const headerHost = request.headers[this.requestHostHeader];
    const requestHost =
      typeof headerHost === 'string' ? headerHost : request.headers.host;
    const scope = requestHost
      ? await this.domainService.resolveScope(requestHost)
      : null;
    if (!scope || !requestHost) {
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
