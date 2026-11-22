/** What every variant of the partner's landing page gets from the page (ADR-0030). */
export type LandingProps = {
  /** The partner's name from the API, for the footer (SPEC-0002, FR34). */
  partnerName: string;
  /**
   * The restaurant whose admin sent the person to sign in, from the address's query
   * (`/?restaurant=<address>#signin`, SPEC-0001, FR7), for the sign-in form.
   */
  restaurantAddress?: string;
};
