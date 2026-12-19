/**
 * Country name → ISO 3166-1 alpha-2 code, for the locally stored flags in assets/images/flags/{code}.webp.
 * Names are matched case-insensitively; common alternative spellings are included.
 */
const CODES: Record<string, string> = {
  'united arab emirates': 'ae', uae: 'ae', dubai: 'ae', 'abu dhabi': 'ae',
  'saudi arabia': 'sa', ksa: 'sa', saudi: 'sa',
  qatar: 'qa', kuwait: 'kw', oman: 'om', bahrain: 'bh',
  malaysia: 'my', singapore: 'sg', jordan: 'jo',
  romania: 'ro', poland: 'pl', croatia: 'hr', japan: 'jp', india: 'in',
  germany: 'de', 'united kingdom': 'gb', uk: 'gb', 'great britain': 'gb', england: 'gb',
  russia: 'ru', 'russian federation': 'ru', israel: 'il', maldives: 'mv', serbia: 'rs', hungary: 'hu',
  'czech republic': 'cz', czechia: 'cz', slovakia: 'sk', lithuania: 'lt', latvia: 'lv', estonia: 'ee',
  bulgaria: 'bg', greece: 'gr', cyprus: 'cy', malta: 'mt', portugal: 'pt', spain: 'es', italy: 'it',
  france: 'fr', netherlands: 'nl', belgium: 'be', austria: 'at', switzerland: 'ch', sweden: 'se',
  norway: 'no', denmark: 'dk', finland: 'fi', ireland: 'ie', 'united states': 'us', usa: 'us',
  canada: 'ca', australia: 'au', 'new zealand': 'nz', libya: 'ly', egypt: 'eg', morocco: 'ma',
  turkey: 'tr', 'türkiye': 'tr', azerbaijan: 'az', georgia: 'ge', armenia: 'am', kazakhstan: 'kz',
  uzbekistan: 'uz', mauritius: 'mu', seychelles: 'sc', kenya: 'ke', 'south africa': 'za', nigeria: 'ng',
  brunei: 'bn', laos: 'la', thailand: 'th', vietnam: 'vn', 'south korea': 'kr', korea: 'kr', china: 'cn',
  'hong kong': 'hk', macau: 'mo',
};

/** Path of the local flag image for a country, or null when unknown. */
export function flagFor(country: string | null | undefined): string | null {
  const code = country ? CODES[country.trim().toLowerCase()] : undefined;
  return code ? `assets/images/flags/${code}.webp` : null;
}
