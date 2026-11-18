import type { IncomingMessage } from 'node:http';
import type { AddressKind } from './public-endpoint';

const addressKindKey = Symbol('addressKind');

type RequestWithAddressKind = IncomingMessage & {
  [addressKindKey]?: AddressKind;
};

/** Keeps the kind of address the request was resolved from, for the guard. */
export function rememberAddressKind(
  request: IncomingMessage,
  addressKind: AddressKind,
): void {
  (request as RequestWithAddressKind)[addressKindKey] = addressKind;
}

/** The kind of address `RequestContextMiddleware` resolved the request from. */
export function addressKindOf(request: IncomingMessage): AddressKind {
  const addressKind = (request as RequestWithAddressKind)[addressKindKey];
  if (!addressKind) {
    // The middleware runs on every route; reaching here without it is a bug.
    throw new Error('The address kind is missing: the middleware did not run');
  }
  return addressKind;
}
