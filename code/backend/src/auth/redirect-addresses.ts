import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  partnerAddressPlaceholder,
  restaurantAddressPlaceholder,
} from '../config/configuration';

/** The query parameter that carries a one-time code to a restaurant's admin. */
export const codeParameter = 'code';
/** The query parameter that carries the restaurant asking, to sign-in and the SSO endpoint. */
export const restaurantParameter = 'restaurant';

/**
 * The only place an address a person is sent to is built (ADR-0019): from a template
 * setting and an address the API resolved and checked itself — never from the request.
 */
@Injectable()
export class RedirectAddresses {
  private readonly restaurantAdminTemplate: string;
  private readonly partnerSignInTemplate: string;
  private readonly partnerSsoTemplate: string;

  constructor(configService: ConfigService) {
    this.restaurantAdminTemplate = configService.getOrThrow<string>(
      'RESTAURANT_ADMIN_ADDRESS_TEMPLATE',
    );
    this.partnerSignInTemplate = configService.getOrThrow<string>(
      'PARTNER_SIGN_IN_ADDRESS_TEMPLATE',
    );
    this.partnerSsoTemplate = configService.getOrThrow<string>(
      'PARTNER_SSO_ADDRESS_TEMPLATE',
    );
  }

  /** A restaurant's admin, carrying the code that signs the person in there. */
  restaurantAdmin(restaurantAddress: string, code: string): string {
    const address = new URL(
      this.restaurantAdminTemplate.replaceAll(
        restaurantAddressPlaceholder,
        restaurantAddress,
      ),
    );
    address.searchParams.set(codeParameter, code);
    return address.toString();
  }

  /** The partner's sign-in page, carrying the restaurant asking when there is one. */
  partnerSignIn(partnerAddress: string, restaurantAddress?: string): string {
    const address = new URL(
      this.partnerSignInTemplate.replaceAll(
        partnerAddressPlaceholder,
        partnerAddress,
      ),
    );
    if (restaurantAddress) {
      address.searchParams.set(restaurantParameter, restaurantAddress);
    }
    return address.toString();
  }

  /** The partner's SSO endpoint, carrying the restaurant asking. */
  partnerSso(partnerAddress: string, restaurantAddress: string): string {
    const address = new URL(
      this.partnerSsoTemplate.replaceAll(
        partnerAddressPlaceholder,
        partnerAddress,
      ),
    );
    address.searchParams.set(restaurantParameter, restaurantAddress);
    return address.toString();
  }
}
