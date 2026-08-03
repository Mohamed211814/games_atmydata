import { NextResponse } from 'next/server';
import { readData, writeData } from '@/lib/db';
import { Product, PlatformSell } from '@/types';

function migrateProducts(products: Product[]): { migrated: Product[], changed: boolean } {
  let changed = false;
  const migrated = products.map(product => {
    const g2gPlat = (product.platformSellList || []).find(p => p.platform.toLowerCase() === 'g2g');
    const z2uPlat = (product.platformSellList || []).find(p => p.platform.toLowerCase() === 'z2u');
    const eldoradoPlat = (product.platformSellList || []).find(p => p.platform.toLowerCase() === 'eldorado');
    const playhubPlat = (product.platformSellList || []).find(p => p.platform.toLowerCase() === 'playhub');

    const hasG2GId = g2gPlat && g2gPlat.offerId && g2gPlat.offerId.trim() !== '';
    const hasZ2UId = z2uPlat && (z2uPlat.offerId && z2uPlat.offerId.trim() !== '' || z2uPlat.link && z2uPlat.link.trim() !== '');
    const hasEldoradoId = eldoradoPlat && (eldoradoPlat.offerId && eldoradoPlat.offerId.trim() !== '' || eldoradoPlat.link && eldoradoPlat.link.trim() !== '');
    const hasPlayhubId = playhubPlat && playhubPlat.offerId && playhubPlat.offerId.trim() !== '';

    let updated = false;
    let newProduct = { ...product };

    if (newProduct.isInProdG2G === undefined) {
      newProduct.isInProdG2G = newProduct.isInProd === true || !!hasG2GId;
      updated = true;
    }
    if (newProduct.isInProdZ2U === undefined) {
      newProduct.isInProdZ2U = newProduct.isInProd === true || !!hasZ2UId;
      updated = true;
    }
    if (newProduct.isInProdEldorado === undefined) {
      newProduct.isInProdEldorado = newProduct.isInProd === true || !!hasEldoradoId;
      updated = true;
    }
    if (newProduct.isInProdPlayhub === undefined) {
      newProduct.isInProdPlayhub = newProduct.isInProd === true || !!hasPlayhubId;
      updated = true;
    }

    if (updated) {
      changed = true;
    }
    return newProduct;
  });
  return { migrated, changed };
}

export async function GET() {
  try {
    const data = readData();
    const { migrated, changed } = migrateProducts(data.products || []);
    if (changed) {
      data.products = migrated;
      writeData(data);
    }
    return NextResponse.json(migrated);
  } catch (error) {
    console.error('GET products error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, description, priceSell, priceBuy, categoryId, platformSellList, image, images, buyLink, sellInfo, count, isPublished, isCheckAllTime, isBuyLinkBroken, isInProd, isInProdG2G, isInProdZ2U, isInProdEldorado, isInProdPlayhub } = body;

    // Validation
    if (images !== undefined && !Array.isArray(images)) {
      return NextResponse.json({ error: 'Images must be an array of strings' }, { status: 400 });
    }
    if (buyLink !== undefined && typeof buyLink !== 'string') {
      return NextResponse.json({ error: 'Buy link must be a string' }, { status: 400 });
    }
    if (sellInfo !== undefined && typeof sellInfo !== 'string') {
      return NextResponse.json({ error: 'Sell info must be a string' }, { status: 400 });
    }
    if (count !== undefined && typeof count !== 'number') {
      return NextResponse.json({ error: 'Product count must be a number' }, { status: 400 });
    }
    if (isPublished !== undefined && typeof isPublished !== 'boolean') {
      return NextResponse.json({ error: 'Product published status must be a boolean' }, { status: 400 });
    }
    if (isCheckAllTime !== undefined && typeof isCheckAllTime !== 'boolean') {
      return NextResponse.json({ error: 'Continuous buy link check status must be a boolean' }, { status: 400 });
    }
    if (isBuyLinkBroken !== undefined && typeof isBuyLinkBroken !== 'boolean') {
      return NextResponse.json({ error: 'Broken buy link status must be a boolean' }, { status: 400 });
    }
    if (isInProd !== undefined && typeof isInProd !== 'boolean') {
      return NextResponse.json({ error: 'In production status must be a boolean' }, { status: 400 });
    }
    if (isInProdG2G !== undefined && typeof isInProdG2G !== 'boolean') {
      return NextResponse.json({ error: 'G2G in production status must be a boolean' }, { status: 400 });
    }
    if (isInProdZ2U !== undefined && typeof isInProdZ2U !== 'boolean') {
      return NextResponse.json({ error: 'Z2U in production status must be a boolean' }, { status: 400 });
    }
    if (isInProdEldorado !== undefined && typeof isInProdEldorado !== 'boolean') {
      return NextResponse.json({ error: 'Eldorado in production status must be a boolean' }, { status: 400 });
    }
    if (isInProdPlayhub !== undefined && typeof isInProdPlayhub !== 'boolean') {
      return NextResponse.json({ error: 'Playhub in production status must be a boolean' }, { status: 400 });
    }
    if (!title || typeof title !== 'string' || title.trim() === '') {
      return NextResponse.json({ error: 'Product title is required' }, { status: 400 });
    }
    if (typeof description !== 'string') {
      return NextResponse.json({ error: 'Product description must be a string' }, { status: 400 });
    }
    if (typeof priceSell !== 'number' || priceSell < 0) {
      return NextResponse.json({ error: 'Product selling price must be a non-negative number' }, { status: 400 });
    }
    if (typeof priceBuy !== 'number' || priceBuy < 0) {
      return NextResponse.json({ error: 'Product buying price must be a non-negative number' }, { status: 400 });
    }
    if (typeof categoryId !== 'number') {
      return NextResponse.json({ error: 'Category ID must be a number' }, { status: 400 });
    }

    // Validate platformSellList
    if (!Array.isArray(platformSellList)) {
      return NextResponse.json({ error: 'platformSellList must be an array' }, { status: 400 });
    }

    const validatedPlatforms: PlatformSell[] = [];
    for (const p of platformSellList) {
      if (!p.platform || typeof p.platform !== 'string' || p.platform.trim() === '') {
        return NextResponse.json({ error: 'Each platform must have a name' }, { status: 400 });
      }
      validatedPlatforms.push({
        platform: p.platform.trim(),
        link: p.link && typeof p.link === 'string' ? p.link.trim() : '',
        isSell: Boolean(p.isSell),
        countSell: typeof p.countSell === 'number' ? Math.max(0, p.countSell) : 0,
        priceSell: typeof p.priceSell === 'number' ? Math.max(0, p.priceSell) : 0,
        offerId: p.offerId && typeof p.offerId === 'string' ? p.offerId.trim() : undefined,
        g2gServiceId: p.g2gServiceId && typeof p.g2gServiceId === 'string' ? p.g2gServiceId.trim() : undefined,
        g2gCategoryId: p.g2gCategoryId && typeof p.g2gCategoryId === 'string' ? p.g2gCategoryId.trim() : undefined,
        g2gBrandId: p.g2gBrandId && typeof p.g2gBrandId === 'string' ? p.g2gBrandId.trim() : undefined,
        g2gProductId: p.g2gProductId && typeof p.g2gProductId === 'string' ? p.g2gProductId.trim() : undefined,
        g2gAttributeGroupId: p.g2gAttributeGroupId && typeof p.g2gAttributeGroupId === 'string' ? p.g2gAttributeGroupId.trim() : undefined,
        g2gAttributeId: p.g2gAttributeId && typeof p.g2gAttributeId === 'string' ? p.g2gAttributeId.trim() : undefined,
        g2gOfferAttributes: Array.isArray(p.g2gOfferAttributes)
          ? p.g2gOfferAttributes
              .filter((attr: Partial<{ attribute_group_id: string; attribute_id: string }>) => attr?.attribute_group_id && attr?.attribute_id !== undefined && attr?.attribute_id !== null && attr?.attribute_id !== '')
              .map((attr: Partial<{ attribute_group_id: string; attribute_id: string }>) => ({
                attribute_group_id: String(attr.attribute_group_id).trim(),
                attribute_id: String(attr.attribute_id).trim(),
              }))
          : undefined,
        g2gDeliveryMethodId: p.g2gDeliveryMethodId && typeof p.g2gDeliveryMethodId === 'string' ? p.g2gDeliveryMethodId.trim() : undefined,
        g2gDeliveryTime: p.g2gDeliveryTime && typeof p.g2gDeliveryTime === 'string' ? p.g2gDeliveryTime.trim() : undefined,
        g2gCurrency: p.g2gCurrency && typeof p.g2gCurrency === 'string' ? p.g2gCurrency.trim().toUpperCase() : undefined,
        u7SpuId: p.u7SpuId && typeof p.u7SpuId === 'string' ? p.u7SpuId.trim() : undefined,
        u7EntityId: p.u7EntityId && typeof p.u7EntityId === 'string' ? p.u7EntityId.trim() : undefined,
        u7BusinessId: p.u7BusinessId && typeof p.u7BusinessId === 'string' ? p.u7BusinessId.trim() : undefined,
        u7PlatId: p.u7PlatId && typeof p.u7PlatId === 'string' ? p.u7PlatId.trim() : undefined,
        u7RegionId: p.u7RegionId && typeof p.u7RegionId === 'string' ? p.u7RegionId.trim() : undefined,
        u7ServerId: p.u7ServerId && typeof p.u7ServerId === 'string' ? p.u7ServerId.trim() : undefined,
        u7DeliveryType: p.u7DeliveryType && typeof p.u7DeliveryType === 'string' ? p.u7DeliveryType.trim() : undefined,
        u7DeliveryTime: p.u7DeliveryTime && typeof p.u7DeliveryTime === 'string' ? p.u7DeliveryTime.trim() : undefined,
        u7SpuAttrList: Array.isArray(p.u7SpuAttrList)
          ? p.u7SpuAttrList
              .filter((attr: Partial<{ spuAttributeIdA: string; spuAttributeIdB: string }>) => attr?.spuAttributeIdA)
              .map((attr: Partial<{ spuAttributeIdA: string; spuAttributeIdB: string }>) => ({
                spuAttributeIdA: String(attr.spuAttributeIdA).trim(),
                spuAttributeIdB: attr.spuAttributeIdB ? String(attr.spuAttributeIdB).trim() : '',
              }))
          : undefined,
        playhubCategoryId: typeof p.playhubCategoryId === 'number' ? p.playhubCategoryId : undefined,
        playhubGameId: typeof p.playhubGameId === 'number' ? p.playhubGameId : undefined,
        playhubGameProperties: typeof p.playhubGameProperties === 'string' ? p.playhubGameProperties.trim() : undefined,
        playhubIsAutoDelivery: typeof p.playhubIsAutoDelivery === 'boolean' ? p.playhubIsAutoDelivery : undefined,
      });
    }

    // Ensure Playhub is always present in validatedPlatforms
    const hasPlayhub = validatedPlatforms.some(p => p.platform.toLowerCase() === 'playhub');
    if (!hasPlayhub) {
      validatedPlatforms.push({
        platform: 'Playhub',
        link: '',
        isSell: false,
        countSell: 0,
        priceSell: priceSell || 0,
        offerId: ''
      });
    }

    const data = readData();

    // Verify category exists
    const categoryExists = data.categories.some((c) => c.id === categoryId);
    if (!categoryExists) {
      return NextResponse.json({ error: 'Selected category does not exist' }, { status: 400 });
    }

    const newProduct: Product = {
      id: Date.now(),
      title: title.trim(),
      description: description.trim(),
      priceSell,
      priceBuy,
      categoryId,
      count: typeof count === 'number' ? Math.max(0, count) : 0,
      platformSellList: validatedPlatforms,
      image: image && typeof image === 'string' ? image.trim() : (Array.isArray(images) && typeof images[0] === 'string' ? images[0].trim() : undefined),
      images: Array.isArray(images) ? images.filter(img => typeof img === 'string').map(img => img.trim()) : undefined,
      buyLink: buyLink && typeof buyLink === 'string' ? buyLink.trim() : undefined,
      sellInfo: sellInfo && typeof sellInfo === 'string' ? sellInfo.trim() : undefined,
      isPublished: isPublished !== false,
      isCheckAllTime: isCheckAllTime === true,
      isBuyLinkBroken: isBuyLinkBroken === true,
      isInProd: isInProd === true,
      isInProdG2G: isInProdG2G === true,
      isInProdZ2U: isInProdZ2U === true,
      isInProdEldorado: isInProdEldorado === true,
      isInProdPlayhub: isInProdPlayhub === true,
    };

    data.products.push(newProduct);
    writeData(data);

    return NextResponse.json(newProduct, { status: 201 });
  } catch (error) {
    console.error('POST products error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, title, description, priceSell, priceBuy, categoryId, platformSellList, image, images, buyLink, sellInfo, count, isPublished, isCheckAllTime, isBuyLinkBroken, isInProd, isInProdG2G, isInProdZ2U, isInProdEldorado, isInProdPlayhub } = body;

    // Validation
    if (images !== undefined && !Array.isArray(images)) {
      return NextResponse.json({ error: 'Images must be an array of strings' }, { status: 400 });
    }
    if (buyLink !== undefined && typeof buyLink !== 'string') {
      return NextResponse.json({ error: 'Buy link must be a string' }, { status: 400 });
    }
    if (sellInfo !== undefined && typeof sellInfo !== 'string') {
      return NextResponse.json({ error: 'Sell info must be a string' }, { status: 400 });
    }
    if (count !== undefined && typeof count !== 'number') {
      return NextResponse.json({ error: 'Product count must be a number' }, { status: 400 });
    }
    if (isPublished !== undefined && typeof isPublished !== 'boolean') {
      return NextResponse.json({ error: 'Product published status must be a boolean' }, { status: 400 });
    }
    if (isCheckAllTime !== undefined && typeof isCheckAllTime !== 'boolean') {
      return NextResponse.json({ error: 'Continuous buy link check status must be a boolean' }, { status: 400 });
    }
    if (isBuyLinkBroken !== undefined && typeof isBuyLinkBroken !== 'boolean') {
      return NextResponse.json({ error: 'Broken buy link status must be a boolean' }, { status: 400 });
    }
    if (isInProd !== undefined && typeof isInProd !== 'boolean') {
      return NextResponse.json({ error: 'In production status must be a boolean' }, { status: 400 });
    }
    if (isInProdG2G !== undefined && typeof isInProdG2G !== 'boolean') {
      return NextResponse.json({ error: 'G2G in production status must be a boolean' }, { status: 400 });
    }
    if (isInProdZ2U !== undefined && typeof isInProdZ2U !== 'boolean') {
      return NextResponse.json({ error: 'Z2U in production status must be a boolean' }, { status: 400 });
    }
    if (isInProdEldorado !== undefined && typeof isInProdEldorado !== 'boolean') {
      return NextResponse.json({ error: 'Eldorado in production status must be a boolean' }, { status: 400 });
    }
    if (isInProdPlayhub !== undefined && typeof isInProdPlayhub !== 'boolean') {
      return NextResponse.json({ error: 'Playhub in production status must be a boolean' }, { status: 400 });
    }
    if (!id || typeof id !== 'number') {
      return NextResponse.json({ error: 'Product ID is required for update' }, { status: 400 });
    }
    if (!title || typeof title !== 'string' || title.trim() === '') {
      return NextResponse.json({ error: 'Product title is required' }, { status: 400 });
    }
    if (typeof description !== 'string') {
      return NextResponse.json({ error: 'Product description must be a string' }, { status: 400 });
    }
    if (typeof priceSell !== 'number' || priceSell < 0) {
      return NextResponse.json({ error: 'Product selling price must be a non-negative number' }, { status: 400 });
    }
    if (typeof priceBuy !== 'number' || priceBuy < 0) {
      return NextResponse.json({ error: 'Product buying price must be a non-negative number' }, { status: 400 });
    }
    if (typeof categoryId !== 'number') {
      return NextResponse.json({ error: 'Category ID must be a number' }, { status: 400 });
    }

    // Validate platformSellList
    if (!Array.isArray(platformSellList)) {
      return NextResponse.json({ error: 'platformSellList must be an array' }, { status: 400 });
    }

    const validatedPlatforms: PlatformSell[] = [];
    for (const p of platformSellList) {
      if (!p.platform || typeof p.platform !== 'string' || p.platform.trim() === '') {
        return NextResponse.json({ error: 'Each platform must have a name' }, { status: 400 });
      }
      validatedPlatforms.push({
        platform: p.platform.trim(),
        link: p.link && typeof p.link === 'string' ? p.link.trim() : '',
        isSell: Boolean(p.isSell),
        countSell: typeof p.countSell === 'number' ? Math.max(0, p.countSell) : 0,
        priceSell: typeof p.priceSell === 'number' ? Math.max(0, p.priceSell) : 0,
        offerId: p.offerId && typeof p.offerId === 'string' ? p.offerId.trim() : undefined,
        g2gServiceId: p.g2gServiceId && typeof p.g2gServiceId === 'string' ? p.g2gServiceId.trim() : undefined,
        g2gCategoryId: p.g2gCategoryId && typeof p.g2gCategoryId === 'string' ? p.g2gCategoryId.trim() : undefined,
        g2gBrandId: p.g2gBrandId && typeof p.g2gBrandId === 'string' ? p.g2gBrandId.trim() : undefined,
        g2gProductId: p.g2gProductId && typeof p.g2gProductId === 'string' ? p.g2gProductId.trim() : undefined,
        g2gAttributeGroupId: p.g2gAttributeGroupId && typeof p.g2gAttributeGroupId === 'string' ? p.g2gAttributeGroupId.trim() : undefined,
        g2gAttributeId: p.g2gAttributeId && typeof p.g2gAttributeId === 'string' ? p.g2gAttributeId.trim() : undefined,
        g2gOfferAttributes: Array.isArray(p.g2gOfferAttributes)
          ? p.g2gOfferAttributes
              .filter((attr: Partial<{ attribute_group_id: string; attribute_id: string }>) => attr?.attribute_group_id && attr?.attribute_id !== undefined && attr?.attribute_id !== null && attr?.attribute_id !== '')
              .map((attr: Partial<{ attribute_group_id: string; attribute_id: string }>) => ({
                attribute_group_id: String(attr.attribute_group_id).trim(),
                attribute_id: String(attr.attribute_id).trim(),
              }))
          : undefined,
        g2gDeliveryMethodId: p.g2gDeliveryMethodId && typeof p.g2gDeliveryMethodId === 'string' ? p.g2gDeliveryMethodId.trim() : undefined,
        g2gDeliveryTime: p.g2gDeliveryTime && typeof p.g2gDeliveryTime === 'string' ? p.g2gDeliveryTime.trim() : undefined,
        g2gCurrency: p.g2gCurrency && typeof p.g2gCurrency === 'string' ? p.g2gCurrency.trim().toUpperCase() : undefined,
        u7SpuId: p.u7SpuId && typeof p.u7SpuId === 'string' ? p.u7SpuId.trim() : undefined,
        u7EntityId: p.u7EntityId && typeof p.u7EntityId === 'string' ? p.u7EntityId.trim() : undefined,
        u7BusinessId: p.u7BusinessId && typeof p.u7BusinessId === 'string' ? p.u7BusinessId.trim() : undefined,
        u7PlatId: p.u7PlatId && typeof p.u7PlatId === 'string' ? p.u7PlatId.trim() : undefined,
        u7RegionId: p.u7RegionId && typeof p.u7RegionId === 'string' ? p.u7RegionId.trim() : undefined,
        u7ServerId: p.u7ServerId && typeof p.u7ServerId === 'string' ? p.u7ServerId.trim() : undefined,
        u7DeliveryType: p.u7DeliveryType && typeof p.u7DeliveryType === 'string' ? p.u7DeliveryType.trim() : undefined,
        u7DeliveryTime: p.u7DeliveryTime && typeof p.u7DeliveryTime === 'string' ? p.u7DeliveryTime.trim() : undefined,
        u7SpuAttrList: Array.isArray(p.u7SpuAttrList)
          ? p.u7SpuAttrList
              .filter((attr: Partial<{ spuAttributeIdA: string; spuAttributeIdB: string }>) => attr?.spuAttributeIdA)
              .map((attr: Partial<{ spuAttributeIdA: string; spuAttributeIdB: string }>) => ({
                spuAttributeIdA: String(attr.spuAttributeIdA).trim(),
                spuAttributeIdB: attr.spuAttributeIdB ? String(attr.spuAttributeIdB).trim() : '',
              }))
          : undefined,
        playhubCategoryId: typeof p.playhubCategoryId === 'number' ? p.playhubCategoryId : undefined,
        playhubGameId: typeof p.playhubGameId === 'number' ? p.playhubGameId : undefined,
        playhubGameProperties: typeof p.playhubGameProperties === 'string' ? p.playhubGameProperties.trim() : undefined,
        playhubIsAutoDelivery: typeof p.playhubIsAutoDelivery === 'boolean' ? p.playhubIsAutoDelivery : undefined,
      });
    }

    const data = readData();

    // Verify category exists
    const categoryExists = data.categories.some((c) => c.id === categoryId);
    if (!categoryExists) {
      return NextResponse.json({ error: 'Selected category does not exist' }, { status: 400 });
    }

    const productIndex = data.products.findIndex((p) => p.id === id);
    if (productIndex === -1) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const oldProduct = data.products[productIndex];

    // Ensure Playhub is always present in validatedPlatforms
    const hasPlayhub = validatedPlatforms.some(p => p.platform.toLowerCase() === 'playhub');
    if (!hasPlayhub) {
      const oldPlayhub = (oldProduct.platformSellList || []).find(p => p.platform.toLowerCase() === 'playhub');
      validatedPlatforms.push(oldPlayhub ? {
        ...oldPlayhub,
        isSell: false
      } : {
        platform: 'Playhub',
        link: '',
        isSell: false,
        countSell: 0,
        priceSell: priceSell || 0,
        offerId: ''
      });
    }

    // Update local database only — platform actions are managed manually by the user
    const updatedProduct: Product = {
      ...oldProduct,
      title: title.trim(),
      description: description.trim(),
      priceSell,
      priceBuy,
      categoryId,
      count: typeof count === 'number' ? Math.max(0, count) : 0,
      platformSellList: validatedPlatforms,
      image: image && typeof image === 'string' ? image.trim() : (Array.isArray(images) && typeof images[0] === 'string' ? images[0].trim() : undefined),
      images: Array.isArray(images) ? images.filter(img => typeof img === 'string').map(img => img.trim()) : undefined,
      buyLink: buyLink && typeof buyLink === 'string' ? buyLink.trim() : undefined,
      sellInfo: sellInfo && typeof sellInfo === 'string' ? sellInfo.trim() : undefined,
      isPublished: isPublished !== false,
      isCheckAllTime: isCheckAllTime === true,
      isBuyLinkBroken: isBuyLinkBroken === true,
      isInProd: isInProd === true,
      isInProdG2G: isInProdG2G === true,
      isInProdZ2U: isInProdZ2U === true,
      isInProdEldorado: isInProdEldorado === true,
      isInProdPlayhub: isInProdPlayhub === true,
    };

    data.products[productIndex] = updatedProduct;
    writeData(data);

    return NextResponse.json(updatedProduct);
  } catch (error) {
    console.error('PUT products error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const { id, ids, categoryId, deleteAll } = body;

    const data = readData();
    const initialCount = data.products.length;

    if (deleteAll === true) {
      data.products = [];
    } else if (categoryId !== undefined && categoryId !== null && categoryId !== 'all') {
      const parsedCatId = Number(categoryId);
      if (isNaN(parsedCatId)) {
        return NextResponse.json({ error: 'Valid Category ID is required' }, { status: 400 });
      }
      data.products = data.products.filter((p) => p.categoryId !== parsedCatId);
    } else if (Array.isArray(ids) && ids.length > 0) {
      const idSet = new Set(ids.map((i) => Number(i)));
      data.products = data.products.filter((p) => !idSet.has(p.id));
    } else if (id !== undefined && id !== null) {
      const parsedId = typeof id === 'string' ? parseInt(id, 10) : Number(id);
      if (isNaN(parsedId)) {
        return NextResponse.json({ error: 'A valid numeric Product ID is required for deletion' }, { status: 400 });
      }
      const productIndex = data.products.findIndex((p) => p.id === parsedId);
      if (productIndex === -1) {
        return NextResponse.json({ error: 'Product not found' }, { status: 404 });
      }
      data.products.splice(productIndex, 1);
    } else {
      return NextResponse.json({ error: 'Valid Product ID, IDs array, Category ID, or deleteAll flag is required' }, { status: 400 });
    }

    const deletedCount = initialCount - data.products.length;
    writeData(data);

    return NextResponse.json({
      success: true,
      message: `${deletedCount} product(s) deleted successfully`,
      deletedCount
    });
  } catch (error) {
    console.error('DELETE products error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
