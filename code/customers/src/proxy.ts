import { NextResponse, type NextRequest } from 'next/server';
import { readBrowserSettings } from '@/settings/settings';
import { scanAddress, tableParameter } from '@/spot/scan-address';

/**
 * A table's QR code, on whichever guest page it opens: the browser is sent on to the API's
 * scan, which sets the guest cookie and sends it to the page to open, without the code
 * (SPEC-0003, FR17–FR19). Every other address goes on untouched.
 */
export function proxy(request: NextRequest): NextResponse {
  const code = request.nextUrl.searchParams.get(tableParameter);
  const host = request.headers.get('host');
  // An empty code is a wrong one, and goes to the scan too: it is what takes `table=` out
  // of the address. So null is asked for, and not left to a `has` in the matcher below,
  // which does not see an empty value.
  if (code === null || !host) {
    return NextResponse.next();
  }
  const { apiAddressTemplate } = readBrowserSettings();
  return NextResponse.redirect(
    scanAddress({ apiAddressTemplate, host, code }),
    302,
  );
}

/** Every page, and none of Next's own files. */
export const config = { matcher: '/((?!_next/).*)' };
