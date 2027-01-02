/** The EU, with the overseas territories that have their own codes. */
const eu =
  "AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK " +
  "AX GF GP MF MQ RE YT";
/** The rest of the EEA and the UK, which have the same consent rules. */
const others = "IS LI NO GB";

const countries = new Set(`${eu} ${others}`.split(" "));

/**
 * Whether analytics need consent in a country, given as the ISO 3166-1 code
 * in Vercel's `x-vercel-ip-country` header. They do if it is not known.
 */
export function needsAnalyticsConsent(country: string | null): boolean {
  return (
    country == null || !/^[A-Z]{2}$/.test(country) || countries.has(country)
  );
}
