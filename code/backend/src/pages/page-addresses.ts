import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  apiAddressPlaceholder,
  partnerAddressPlaceholder,
  restaurantAddressPlaceholder,
} from '../config/configuration';

/** The query parameter that carries a one-time code to a restaurant's admin. */
export const codeParameter = 'code';
/** The query parameter that carries the restaurant asking, to sign-in and the SSO endpoint. */
export const restaurantParameter = 'restaurant';
/** The query parameter that carries a table's code to the restaurant's home (SPEC-0003, FR13). */
export const tableParameter = 'table';

/**
 * Each app's base address: a setting, since host, port and scheme differ between
 * environments, with the place an address the API resolved fills (ADR-0026).
 */
const sites = {
  partnerSite: {
    setting: 'PARTNER_SITE_ADDRESS_TEMPLATE',
    placeholder: partnerAddressPlaceholder,
  },
  restaurantSite: {
    setting: 'RESTAURANT_SITE_ADDRESS_TEMPLATE',
    placeholder: restaurantAddressPlaceholder,
  },
  restaurantAdmin: {
    setting: 'RESTAURANT_ADMIN_ADDRESS_TEMPLATE',
    placeholder: restaurantAddressPlaceholder,
  },
  api: {
    setting: 'API_ADDRESS_TEMPLATE',
    placeholder: apiAddressPlaceholder,
  },
} as const;

type Site = keyof typeof sites;

/** Where a page is: its app, its path there, and the fragment that opens it, if any. */
type PageTarget = { site: Site; path: string; fragment?: string };

/**
 * Every page that has an address, with the app serving it and its path there. A path is
 * code, not a setting: it changes only with the app's own route (ADR-0026), and must be
 * changed here in the same commit. Sign-up and sign-in are a dialog on the partner's
 * page, which opens it on its fragment (ADR-0030).
 */
const pages = {
  partnerHome: { site: 'partnerSite', path: '/' },
  signUp: { site: 'partnerSite', path: '/', fragment: 'signup' },
  signIn: { site: 'partnerSite', path: '/', fragment: 'signin' },
  partnerSso: { site: 'api', path: '/auth/sso' },
  restaurantHome: { site: 'restaurantSite', path: '/' },
  // Followed by the menu's slug: `/menu/bar` (SPEC-0002, FR16).
  restaurantMenu: { site: 'restaurantSite', path: '/menu/' },
  restaurantAdmin: { site: 'restaurantAdmin', path: '' },
} as const satisfies Record<string, PageTarget>;

type Page = keyof typeof pages;

/**
 * The only place an address a person is sent to, or linked to across apps, is built
 * (ADR-0019, ADR-0026): from the app's base setting, the page's path, and an address
 * the API resolved and checked itself — never one taken from the request.
 */
@Injectable()
export class PageAddresses {
  private readonly siteTemplates: Record<Site, string>;

  constructor(configService: ConfigService) {
    this.siteTemplates = {
      partnerSite: configService.getOrThrow<string>(sites.partnerSite.setting),
      restaurantSite: configService.getOrThrow<string>(
        sites.restaurantSite.setting,
      ),
      restaurantAdmin: configService.getOrThrow<string>(
        sites.restaurantAdmin.setting,
      ),
      api: configService.getOrThrow<string>(sites.api.setting),
    };
  }

  /** The partner's own page, at the root of its domain. */
  partnerHome(partnerAddress: string): string {
    return this.addressOf('partnerHome', partnerAddress);
  }

  /** The partner's page opened on sign-up, where a restaurant joins. */
  signUp(partnerAddress: string): string {
    return this.addressOf('signUp', partnerAddress);
  }

  /** The partner's page opened on sign-in, carrying the restaurant asking when there is one. */
  partnerSignIn(partnerAddress: string, restaurantAddress?: string): string {
    return this.addressOf(
      'signIn',
      partnerAddress,
      restaurantAddress ? { [restaurantParameter]: restaurantAddress } : {},
    );
  }

  /** The partner's SSO endpoint, carrying the restaurant asking. */
  partnerSso(partnerAddress: string, restaurantAddress: string): string {
    return this.addressOf('partnerSso', partnerAddress, {
      [restaurantParameter]: restaurantAddress,
    });
  }

  /** The restaurant's home page, where its menus are. */
  restaurantHome(restaurantAddress: string): string {
    return this.addressOf('restaurantHome', restaurantAddress);
  }

  /**
   * The restaurant's home with a table's code, `/?table=<code>`: what the table's QR code
   * holds, never a menu, so a printed card follows the menu set later (SPEC-0003, FR13).
   */
  restaurantTable(restaurantAddress: string, spotCode: string): string {
    return this.addressOf('restaurantHome', restaurantAddress, {
      [tableParameter]: spotCode,
    });
  }

  /** One of the restaurant's menus, at `/menu/<slug>`. */
  restaurantMenu(restaurantAddress: string, menuSlug: string): string {
    return this.addressOf(
      'restaurantMenu',
      restaurantAddress,
      {},
      encodeURIComponent(menuSlug),
    );
  }

  /** A restaurant's admin, carrying the code that signs the person in there when given. */
  restaurantAdmin(restaurantAddress: string, code?: string): string {
    return this.addressOf(
      'restaurantAdmin',
      restaurantAddress,
      code ? { [codeParameter]: code } : {},
    );
  }

  private addressOf(
    page: Page,
    resolvedAddress: string,
    parameters: Record<string, string> = {},
    pathEnd = '',
  ): string {
    const { site, path, fragment }: PageTarget = pages[page];
    const base = this.siteTemplates[site]
      .replaceAll(sites[site].placeholder, resolvedAddress)
      // A base given with a trailing slash would double the path's own.
      .replace(/\/+$/, '');
    const address = new URL(`${base}${path}${pathEnd}`);
    for (const [name, value] of Object.entries(parameters)) {
      address.searchParams.set(name, value);
    }
    // Set after the query, so the query stays before the fragment: `/?restaurant=…#signin`.
    if (fragment) {
      address.hash = fragment;
    }
    return address.toString();
  }
}
