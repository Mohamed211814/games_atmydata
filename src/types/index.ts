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
  playhubCategoryId?: number;
  playhubGameId?: number;
  playhubGameProperties?: string;
  playhubIsAutoDelivery?: boolean;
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
  isInProdPlayhub?: boolean; // Whether this product is in production for Playhub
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
