import type { IncomingMessage, ServerResponse } from 'node:http';
import { Injectable, type NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ScopeContextService } from '../database/scope-context.service';
import { AddressScopeService } from '../auth/address-scope.service';
import { rememberAddressKind } from '../auth/request-address-kind';
import { NotFoundError } from './errors/not-found.error';
import { normalizeHostname } from './hostname';
import { rememberRequestHost } from './request-host.decorator';

// A page the browser goes to — a link or a redirect — is always fetched with GET.
const pageMethod = 'GET';

/**
 * Gives every request its partner and restaurant before anything else runs, from the
 * address the caller names in the request-host header — or, for a `GET` with no header,
 * from the request's own `Host`: a browser going to a page, the SSO endpoint, cannot add
 * a header (ADR-0016, revised in ML-0007). A server app's own host is internal and
 * resolves nothing, so it must send the header.
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  private readonly requestHostHeader: string;

  constructor(
    private readonly addressScope: AddressScopeService,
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
    // Any other method keeps needing the header: a form on another site cannot send a
    // header of ours, and a script there must ask first, which we refuse (CORS). Taking
    // the `Host` for a POST would let such a form sign someone in as another person.
    const requestHost =
      typeof headerHost === 'string'
        ? headerHost
        : request.method === pageMethod
          ? request.headers.host
          : undefined;
    const resolved = requestHost
      ? await this.addressScope.resolveRequestAddress(requestHost)
      : null;
    if (!resolved || !requestHost) {
      // 404, not 403: an address that resolves nothing must not hint that something is
      // there (nest-dev.md, Error Handling).
      throw new NotFoundError();
    }
    rememberRequestHost(request, normalizeHostname(requestHost));
    // An address naming no restaurant goes on, in its partner's scope: the guard answers
    // 404 to every route but the few public there (ML-0018 planning).
    rememberAddressKind(request, resolved.addressKind);
    // `next` starts the rest of the request inside the scope, so everything it calls —
    // however much later — runs in it. Nothing here waits for the request to finish.
    void this.scopeContext.runWithScope(resolved.scope, async () => next());
  }
}
