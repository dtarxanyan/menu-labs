import { IsOptional } from 'class-validator';

/**
 * `GET /api/public/spots/scan?table=<code>` — the code from a table's QR link (ADR-0032).
 * Not checked here: a garbled one opens the home page with no message, never a 400
 * (SPEC-0003, FR19), so the service checks it.
 */
export class ScanQuery {
  @IsOptional()
  table?: unknown;
}
