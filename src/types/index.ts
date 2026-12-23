export interface Category {
  id: number;
  name: string;
}

export interface PlatformSell {
  platform: string;
  link: string;
  isSell: boolean;
  countSell: number;
  priceSell: number;
  offerId?: string; // unique identifier for the listing on the platform
  g2gServiceId?: string;
  g2gCategoryId?: string;
  g2gBrandId?: string;
  g2gProductId?: string;
  g2gAttributeGroupId?: string;
  g2gAttributeId?: string;
  g2gOfferAttributes?: { attribute_group_id: string; attribute_id: string }[];
  g2gDeliveryMethodId?: string;
  g2gDeliveryTime?: string;
  g2gCurrency?: string;
  u7SpuId?: string;
  u7EntityId?: string;
  u7BusinessId?: string;
  u7PlatId?: string;
  u7RegionId?: string;
  u7ServerId?: string;
  u7DeliveryType?: string;
  u7DeliveryTime?: string;
  u7SpuAttrList?: { spuAttributeIdA: string; spuAttributeIdB?: string }[];
}

export interface Product {
  id: number;
  title: string;
  description: string;
  priceSell: number;
  priceBuy: number;
  categoryId: number;
  count: number;
  platformSellList?: PlatformSell[] | null;
  image?: string; // Image path or URL
  images?: string[]; // Multiple image paths or URLs
  buyLink?: string; // URL where the product was bought
  sellInfo?: string; // Credentials/information for accounts to sell
  isPublished?: boolean; // Whether the source listing should be checked by stock sync
  isCheckAllTime?: boolean; // Whether the buy link should be monitored every five minutes
  isBuyLinkBroken?: boolean; // Whether the buy link is known to be broken and should be skipped
  isInProd?: boolean; // Whether this product is currently in production
  isInProdG2G?: boolean; // Whether this product is in production for G2G
  isInProdZ2U?: boolean; // Whether this product is in production for Z2U
  isInProdEldorado?: boolean; // Whether this product is in production for Eldorado
  createdAt?: string; // ISO time the product was added (older products: derived from id)
  supplierSource?: string; // Where the account was bought, e.g. "FunPay" or "Eldorado"
  supplierSeller?: string; // Seller name on the supplier marketplace
  supplierProblem?: string; // Set when the bought account turned out bad (reason)
}

export interface PlatformConfig {
  id: number;
  name: string;
  apiKey: string;
  secretKey: string;
  userId?: string;
}

export interface DataSchema {
  categories: Category[];
  products: Product[];
  platformConfigs?: PlatformConfig[];
}

export interface Sale {
  id: number;
  productId: number | null;
  productTitle: string;
  categoryId: number | null;
  platform: string; // where it sold
  salePrice: number;
  feePercent: number;
  feeAmount: number;
  buyCost: number;
  profit: number;
  soldAt: string; // ISO date-time
  supplierSource?: string;
  supplierSeller?: string;
  accountProblem?: boolean; // buyer reported a problem with the account
  note?: string;
}

export interface PricingSettings {
  mode: 'multiplier' | 'margin';
  multiplier: number; // sell = buy x multiplier
  marginPercent: number; // profit after fees, as % of buy price
  rounding: 'none' | '99' | 'whole';
}

export interface AppSettings {
  platformFees: Record<string, number>; // percent fee per selling platform
  feesConfigured: boolean;
  pricing: PricingSettings;
  jobs: {
    stockSyncMinutes: number; // 0 = off
    buyLinkCheckMinutes: number;
    savedSearchMinutes: number;
  };
  autoPauseOnSupplierLoss: boolean;
  staleDays: number; // unsold for longer than this is flagged
}

export interface ActivityEntry {
  id: number;
  at: string;
  type: string;
  message: string;
  productId: number | null;
}

export interface SavedSearch {
  id: number;
  name: string;
  source: 'funpay' | 'eldorado';
  url: string;
  gameName: string;
  keyword: string;
  excludeKeywords: string;
  minPrice: string;
  maxPrice: string;
  minRating: string;
  minSales: string;
  instantOnly: boolean;
  compareEldoradoGameUrl?: string; // when set, only alert on deals vs Eldorado market
  minMarginPercent?: number;
  enabled: boolean;
  createdAt: string;
  lastRunAt?: string;
  lastSummary?: string;
  lastOk?: boolean;
}

export interface AppAlert {
  id: number;
  at: string;
  kind: 'deal' | 'supplier_lost' | 'job_error' | 'info';
  title: string;
  message: string;
  link: string | null;
  productId: number | null;
  seen: boolean;
}
