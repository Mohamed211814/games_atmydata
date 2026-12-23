// The marketplaces you sell on. Add a platform here and it shows up in the product
// form, fees, the pricing rule, sales and the monitoring page.

export type SellingPlatform = {
  name: string; // stored in PlatformSell.platform and Sale.platform
  url: string;
  /** Listings can be paused/listed through an API integration in this app. */
  hasApi: boolean;
};

export const SELLING_PLATFORMS: SellingPlatform[] = [
  { name: 'G2G', url: 'https://www.g2g.com/', hasApi: true },
  { name: 'Z2U', url: 'https://www.z2u.com/', hasApi: false },
  { name: 'Eldorado', url: 'https://www.eldorado.gg/', hasApi: false },
  { name: 'U7Pay', url: 'https://www.u7buy.com/', hasApi: true },
  { name: 'EloBoost24', url: 'https://eloboost24.eu/', hasApi: false },
  { name: 'PlayerOK', url: 'https://playerok.com/', hasApi: false },
  { name: 'Gameflip', url: 'https://gameflip.com/', hasApi: false },
  { name: 'AccountShark', url: 'https://accountshark.net/', hasApi: false },
  { name: 'GameMarket', url: 'https://gamemarket.gg/', hasApi: false },
  { name: 'Playera', url: 'https://www.playera.com/', hasApi: false },
];

export const SELLING_PLATFORM_NAMES = SELLING_PLATFORMS.map((p) => p.name);

/** Platform choices in the product form: the selling platforms plus FunPay (a supplier). */
export const PLATFORM_SELECT_OPTIONS = [...SELLING_PLATFORM_NAMES, 'FunPay'].map((n) => ({ value: n, label: n }));

/** Empty listing rows for a new or edited product, one per selling platform. */
export function defaultPlatformRows(priceSell = 0) {
  return SELLING_PLATFORM_NAMES.map((platform) => ({ platform, link: '', isSell: false, countSell: 0, priceSell, offerId: '' }));
}
