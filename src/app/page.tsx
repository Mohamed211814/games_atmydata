'use client';

import React, { useState, useEffect } from 'react';
import { Product, Category, PlatformSell } from '@/types';
import { useRouter } from 'next/navigation';
import Select, { StylesConfig } from 'react-select';

// Custom styling for react-select components to match the flat border style
const customSelectStyles: StylesConfig<any, false> = {
  control: (base, state) => ({
    ...base,
    backgroundColor: '#f8fafc', // slate-50
    borderColor: state.isFocused ? '#059669' : '#cbd5e1', // emerald-600 vs slate-300
    borderRadius: '0.5rem', // rounded-lg
    boxShadow: 'none',
    borderWidth: '1px',
    '&:hover': {
      borderColor: state.isFocused ? '#059669' : '#94a3b8',
    },
    minHeight: '38px',
    fontSize: '0.875rem',
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected
      ? '#059669'
      : state.isFocused
        ? '#ecfdf5'
        : 'white',
    color: state.isSelected ? 'white' : '#1e293b',
    fontSize: '0.875rem',
    cursor: 'pointer',
    '&:active': {
      backgroundColor: '#059669',
      color: 'white',
    }
  }),
  menu: (base) => ({
    ...base,
    borderRadius: '0.5rem',
    overflow: 'hidden',
    border: '1px solid #e2e8f0',
    boxShadow: 'none',
    zIndex: 9999,
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
  }),
  singleValue: (base) => ({
    ...base,
    color: '#0f172a',
  }),
  placeholder: (base) => ({
    ...base,
    color: '#94a3b8',
  })
};

// Custom styling for G2G bulk modal react-select components to match the orange theme
const g2gSelectStyles: StylesConfig<any, false> = {
  control: (base, state) => ({
    ...base,
    backgroundColor: 'white',
    borderColor: state.isFocused ? '#f97316' : '#cbd5e1', // orange-500 vs slate-300
    borderRadius: '0.5rem', // rounded-lg
    boxShadow: 'none',
    borderWidth: '1px',
    '&:hover': {
      borderColor: state.isFocused ? '#f97316' : '#94a3b8',
    },
    minHeight: '32px',
    fontSize: '0.75rem',
  }),
  valueContainer: (base) => ({
    ...base,
    padding: '0 8px',
  }),
  indicatorsContainer: (base) => ({
    ...base,
    height: '32px',
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected
      ? '#f97316' // orange-500
      : state.isFocused
        ? '#fff7ed' // orange-50
        : 'white',
    color: state.isSelected ? 'white' : '#1e293b',
    fontSize: '0.75rem',
    cursor: 'pointer',
    padding: '6px 12px',
    '&:active': {
      backgroundColor: '#f97316',
      color: 'white',
    }
  }),
  menu: (base) => ({
    ...base,
    borderRadius: '0.5rem',
    overflow: 'hidden',
    border: '1px solid #e2e8f0',
    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
    zIndex: 9999,
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
  }),
  singleValue: (base) => ({
    ...base,
    color: '#1e293b',
  }),
  placeholder: (base) => ({
    ...base,
    color: '#94a3b8',
  })
};

type SelectOption = {
  value: string;
  label: string;
  categoryId?: string;
  groupId?: string;
  deliveryMethodId?: string;
};

type G2GAttributeGroupOption = {
  groupId: string;
  label: string;
  isRequired: boolean;
  options: SelectOption[];
  parentAttributeId?: string;
};

type G2GAttributeNode = {
  attribute_id?: string;
  attribute_name?: string;
  sub_attribute_list?: G2GAttributeNode[];
  sub_attribute_group_list?: G2GAttributeGroupNode[];
};

type G2GAttributeGroupNode = {
  attribute_group_id?: string;
  attribute_group_name?: string;
  is_required?: boolean;
  attribute_list?: G2GAttributeNode[];
};

type U7SpuOption = SelectOption & {
  entityId: string;
  businessId: string;
};

type U7AttributeGroupOption = {
  groupId: string;
  label: string;
  options: SelectOption[];
};

type RemovedSourceLink = {
  id: number;
  title: string;
  url: string;
  reason: string;
  status?: number;
};

export default function ProductsPage() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Search and filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<number | 'all'>('all');

  // Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [activeProductFormTab, setActiveProductFormTab] = useState<'info' | 'ai' | 'platforms' | 'auto_list'>('info');
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceSell, setPriceSell] = useState<number>(0);
  const [priceBuy, setPriceBuy] = useState<number>(0);
  const [categoryId, setCategoryId] = useState<number>(0);
  const [images, setImages] = useState<string[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [buyLink, setBuyLink] = useState('');
  const [sellInfo, setSellInfo] = useState('');
  const [count, setCount] = useState<number>(1);
  const [isPublished, setIsPublished] = useState(true);
  const [isCheckAllTime, setIsCheckAllTime] = useState(false);
  const [isBuyLinkBroken, setIsBuyLinkBroken] = useState(false);
  const [isInProd, setIsInProd] = useState(false);
  const [isInProdG2G, setIsInProdG2G] = useState(false);
  const [isInProdZ2U, setIsInProdZ2U] = useState(false);
  const [isInProdEldorado, setIsInProdEldorado] = useState(false);
  const [isInProdPlayhub, setIsInProdPlayhub] = useState(false);
  const [rawListingDetails, setRawListingDetails] = useState('');
  const [generatingListing, setGeneratingListing] = useState(false);
  const [selectedGalleryProduct, setSelectedGalleryProduct] = useState<Product | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);

  useEffect(() => {
    setActiveImageIndex(0);
  }, [selectedGalleryProduct]);

  // Delete Confirmation State
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const [deleteAllTarget, setDeleteAllTarget] = useState<'all' | number>('all');
  const [deletingProducts, setDeletingProducts] = useState(false);

  // Dynamic Platform List in Form
  const [platforms, setPlatforms] = useState<PlatformSell[]>([
    { platform: 'G2G', link: '', isSell: false, countSell: 0, priceSell: 0, offerId: '' },
    { platform: 'Z2U', link: '', isSell: false, countSell: 0, priceSell: 0, offerId: '' },
    { platform: 'Eldorado', link: '', isSell: false, countSell: 0, priceSell: 0, offerId: '' },
    { platform: 'U7Pay', link: '', isSell: false, countSell: 0, priceSell: 0, offerId: '' },
    { platform: 'Playhub', link: '', isSell: false, countSell: 0, priceSell: 0, offerId: '' }
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Stock and Selling Filters
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');
  const [sellingFilter, setSellingFilter] = useState<'all' | 'selling' | 'not_selling'>('all');
  const [inProdFilter, setInProdFilter] = useState<'all' | 'in_production' | 'not_in_production'>('all');
  const [buyLinkFilter, setBuyLinkFilter] = useState<'all' | 'working' | 'broken'>('all');
  const [listedFilter, setListedFilter] = useState<'all' | 'has_g2g' | 'no_g2g' | 'has_playhub' | 'no_playhub' | 'has_g2g_or_playhub' | 'no_g2g_nor_playhub'>('all');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  const [syncingStock, setSyncingStock] = useState(false);
  const [removedSourceLinks, setRemovedSourceLinks] = useState<RemovedSourceLink[]>([]);
  const [autoListingG2G, setAutoListingG2G] = useState(false);
  const [autoListingU7Pay, setAutoListingU7Pay] = useState(false);
  const [autoListingPlayhub, setAutoListingPlayhub] = useState(false);

  // Excel generation state
  const [selectedProductIds, setSelectedProductIds] = useState<Set<number>>(new Set());
  const [excelTemplate, setExcelTemplate] = useState<File | null>(null);
  const [excelConditions, setExcelConditions] = useState<File | null>(null);
  const [excelGameName, setExcelGameName] = useState('');
  const [excelAdditionalInfo, setExcelAdditionalInfo] = useState('');
  const [generatingExcel, setGeneratingExcel] = useState(false);
  const [excelError, setExcelError] = useState<string | null>(null);

  // Playhub ID Sync modal state
  const [showPlayhubSyncModal, setShowPlayhubSyncModal] = useState(false);
  const [playhubSyncFile, setPlayhubSyncFile] = useState<File | null>(null);
  const [playhubSyncResults, setPlayhubSyncResults] = useState<{ title: string; offerId: string; matched: boolean; productId?: number }[]>([]);
  const [playhubSyncLoading, setPlayhubSyncLoading] = useState(false);
  const [playhubSyncError, setPlayhubSyncError] = useState<string | null>(null);
  const [playhubSyncApplying, setPlayhubSyncApplying] = useState(false);
  const [playhubSyncSuccess, setPlayhubSyncSuccess] = useState<string | null>(null);

  // ── G2G Bulk Upload modal state ──
  type G2GAttrGroup = { groupId: string; groupName: string; parentAttributeId?: string; options: { id: string; name: string }[]; isRequired?: boolean };
  type G2GBulkProductConfig = {
    // per-product attribute selections: groupId → attributeId
    attributeSelections: Record<string, string>;
    status: 'idle' | 'success' | 'error';
    statusMessage: string;
    aiLoading: boolean;
  };
  const [showG2GBulkModal, setShowG2GBulkModal] = useState(false);
  // Global for the modal (shared across all products)
  const [g2gBulkAccountsServiceId, setG2GBulkAccountsServiceId] = useState('');
  const [g2gBulkServices, setG2GBulkServices] = useState<{ id: string; name: string }[]>([]);
  const [g2gBulkLoadingServices, setG2GBulkLoadingServices] = useState(false);
  const [g2gBulkBrands, setG2GBulkBrands] = useState<{ id: string; name: string }[]>([]);
  const [g2gBulkBrandId, setG2GBulkBrandId] = useState('');
  const [g2gBulkBrandName, setG2GBulkBrandName] = useState('');
  const [g2gBulkG2GProducts, setG2GBulkG2GProducts] = useState<{ id: string; name: string }[]>([]);
  const [g2gBulkG2GProductId, setG2GBulkG2GProductId] = useState('');
  const [g2gBulkAttrGroups, setG2GBulkAttrGroups] = useState<G2GAttrGroup[]>([]);
  const [g2gBulkLoadingBrands, setG2GBulkLoadingBrands] = useState(false);
  const [g2gBulkLoadingProducts, setG2GBulkLoadingProducts] = useState(false);
  const [g2gBulkLoadingAttrs, setG2GBulkLoadingAttrs] = useState(false);
  // Per-product config
  const [g2gBulkConfigs, setG2GBulkConfigs] = useState<Record<number, G2GBulkProductConfig>>({});
  const [g2gBulkSubmitting, setG2GBulkSubmitting] = useState(false);
  const [g2gBulkError, setG2GBulkError] = useState<string | null>(null);
  const [g2gBulkAutoFilling, setG2GBulkAutoFilling] = useState(false);

  const defaultBulkConfig = (): G2GBulkProductConfig => ({
    attributeSelections: {}, status: 'idle', statusMessage: '', aiLoading: false,
  });

  // Open modal: find and load G2G services list
  const handleOpenG2GBulkModal = async () => {
    setShowG2GBulkModal(true);
    setG2GBulkError(null);
    setG2GBulkBrandId('');
    setG2GBulkBrandName('');
    setG2GBulkG2GProducts([]);
    setG2GBulkG2GProductId('');
    setG2GBulkAttrGroups([]);
    // Init per-product configs
    const initCfg: Record<number, G2GBulkProductConfig> = {};
    for (const id of Array.from(selectedProductIds)) {
      initCfg[id] = defaultBulkConfig();
    }
    setG2GBulkConfigs(initCfg);

    // If services are already loaded, just return
    if (g2gBulkServices.length > 0) return;
    setG2GBulkLoadingServices(true);
    try {
      const sRes = await fetch('/api/platforms/g2g/catalog?type=services');
      const sData = await sRes.json();
      if (!sRes.ok) throw new Error(sData.error || 'Failed to load G2G services');
      const serviceList: { id: string; name: string }[] = (sData?.payload?.service_list || []).map((s: any) => ({
        id: String(s.service_id), name: String(s.service_title || s.service_name || s.service_id),
      }));
      setG2GBulkServices(serviceList);

      // Find "Accounts" — prefer exact match, fallback to contains
      const accountsService = serviceList.find(s => /^accounts?$/i.test(s.name.trim()))
        || serviceList.find(s => /account/i.test(s.name));
      if (accountsService) {
        await handleG2GBulkServiceChange(accountsService.id);
      }
    } catch (err: any) {
      setG2GBulkError(err.message || 'Could not load G2G services.');
    } finally {
      setG2GBulkLoadingServices(false);
    }
  };

  // When G2G service changes → load brands for that service
  const handleG2GBulkServiceChange = async (serviceId: string) => {
    setG2GBulkAccountsServiceId(serviceId);
    setG2GBulkBrands([]);
    setG2GBulkBrandId('');
    setG2GBulkBrandName('');
    setG2GBulkG2GProducts([]);
    setG2GBulkG2GProductId('');
    setG2GBulkAttrGroups([]);
    if (!serviceId) return;

    setG2GBulkLoadingBrands(true);
    setG2GBulkError(null);
    try {
      const bRes = await fetch(`/api/platforms/g2g/catalog?type=brands&serviceId=${encodeURIComponent(serviceId)}`);
      const bData = await bRes.json();
      if (!bRes.ok) throw new Error(bData.error || 'Failed to load brands');
      const brands = (bData?.payload?.brand_list || []).map((b: any) => ({
        id: String(b.brand_id), name: String(b.brand_name || b.brand_id),
      }));
      setG2GBulkBrands(brands);
    } catch (err: any) {
      setG2GBulkError(err.message || 'Failed to load brands.');
    } finally {
      setG2GBulkLoadingBrands(false);
    }
  };

  // When user selects a game/brand → load G2G products for that brand
  const handleG2GBulkBrandChange = async (brandId: string, brandName: string) => {
    setG2GBulkBrandId(brandId);
    setG2GBulkBrandName(brandName);
    setG2GBulkG2GProducts([]);
    setG2GBulkG2GProductId('');
    setG2GBulkAttrGroups([]);
    if (!brandId) return;
    setG2GBulkLoadingProducts(true);
    setG2GBulkError(null);
    try {
      const res = await fetch(`/api/platforms/g2g/catalog?type=products&serviceId=${encodeURIComponent(g2gBulkAccountsServiceId)}&brandId=${encodeURIComponent(brandId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load products');
      const prods = (data?.payload?.product_list || []).map((p: any) => ({
        id: String(p.product_id), name: String(p.product_title || p.product_name || p.product_id),
      }));
      setG2GBulkG2GProducts(prods);
      // Auto-select first product and load its attributes
      if (prods.length > 0) await handleG2GBulkProductChange(prods[0].id);
    } catch (err: any) {
      setG2GBulkError(err.message || 'Failed to load G2G products.');
    } finally {
      setG2GBulkLoadingProducts(false);
    }
  };

  // When G2G product type changes → load attributes
  const handleG2GBulkProductChange = async (productId: string) => {
    setG2GBulkG2GProductId(productId);
    setG2GBulkAttrGroups([]);
    if (!productId) return;
    setG2GBulkLoadingAttrs(true);
    try {
      const res = await fetch(`/api/platforms/g2g/catalog?type=attributes&productId=${encodeURIComponent(productId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load attributes');
      const parsedGroups = collectG2GAttributeGroups(data?.payload?.attribute_group_list || []);
      const groups: G2GAttrGroup[] = parsedGroups.map((g) => ({
        groupId: g.groupId,
        groupName: g.label,
        parentAttributeId: g.parentAttributeId,
        isRequired: g.isRequired,
        options: g.options.map((o) => ({
          id: o.value,
          name: o.label,
        })),
      }));
      setG2GBulkAttrGroups(groups);
    } catch (err: any) {
      setG2GBulkError(err.message || 'Failed to load attributes.');
    } finally {
      setG2GBulkLoadingAttrs(false);
    }
  };

  // AI auto-fill: for each product, call DeepSeek to pick attribute values
  const handleG2GBulkAutoFill = async () => {
    if (g2gBulkAttrGroups.length === 0) {
      setG2GBulkError('Select a game first to load attributes.');
      return;
    }
    setG2GBulkAutoFilling(true);
    setG2GBulkError(null);
    for (const id of Array.from(selectedProductIds)) {
      const prod = products.find(p => p.id === id);
      if (!prod) continue;
      setG2GBulkConfigs(prev => ({ ...prev, [id]: { ...prev[id], aiLoading: true } }));
      try {
        const res = await fetch('/api/platforms/g2g/ai-attributes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productTitle: prod.title,
            productDescription: prod.description || '',
            attributeGroups: g2gBulkAttrGroups,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'AI attribute fill failed');
        const selections: { attribute_group_id: string; attribute_id: any }[] = data.selections || [];
        const attrMap: Record<string, string> = {};
        for (const sel of selections) {
          if (sel.attribute_group_id && sel.attribute_id !== undefined && sel.attribute_id !== null && sel.attribute_id !== '') {
            attrMap[sel.attribute_group_id] = String(sel.attribute_id);
          }
        }
        setG2GBulkConfigs(prev => ({ ...prev, [id]: { ...prev[id], attributeSelections: attrMap, aiLoading: false } }));
      } catch (err: any) {
        setG2GBulkConfigs(prev => ({ ...prev, [id]: { ...prev[id], aiLoading: false } }));
      }
    }
    setG2GBulkAutoFilling(false);
  };

  // Helper to verify if an attribute group is active based on hierarchy and selections
  // Helper to verify if an attribute group is active based on hierarchy and selections
  const isG2GBulkGroupActive = (
    groupId: string,
    allGroups: G2GAttrGroup[],
    selections: Record<string, string>
  ): boolean => {
    const group = allGroups.find(g => g.groupId === groupId);
    if (!group) return false;
    if (group.isRequired) return true; // Required groups are ALWAYS active
    if (!group.parentAttributeId) return true; // Top-level is always active

    // Find parent group that contains parent option
    const parentGroup = allGroups.find(pg => pg.options.some(opt => opt.id === group.parentAttributeId));
    if (!parentGroup) return true; // Fallback: if parent group is not found, assume it is active since parent option is selected

    // The parent group must be active AND the selection must match the required parentAttributeId
    const parentSelectedValue = selections[parentGroup.groupId];
    if (parentSelectedValue !== group.parentAttributeId) return false;

    return isG2GBulkGroupActive(parentGroup.groupId, allGroups, selections);
  };

  const isSingleGroupActive = (
    groupId: string,
    selectedAttributes: { attribute_group_id: string; attribute_id: string }[]
  ): boolean => {
    const g = g2gAttributeGroupOptions.find(grp => grp.groupId === groupId);
    if (!g) return false;
    if (g.isRequired) return true; // Required groups are ALWAYS active
    if (!g.parentAttributeId) return true;

    // Check if the required parent attribute option is selected
    const parentSelected = selectedAttributes.some(attr => attr.attribute_id === g.parentAttributeId);
    if (!parentSelected) return false;

    // Check if the parent group itself is active
    const parentGroup = g2gAttributeGroupOptions.find(grp => grp.options.some(opt => opt.value === g.parentAttributeId));
    if (!parentGroup) return true; // Fallback: if parent group is not found, assume it is active since parent option is selected

    return isSingleGroupActive(parentGroup.groupId, selectedAttributes);
  };

  // Submit: list each product on G2G
  const handleG2GBulkSubmit = async () => {
    if (!g2gBulkG2GProductId) {
      setG2GBulkError('Select a game to determine the G2G product type.');
      return;
    }
    setG2GBulkSubmitting(true);
    setG2GBulkError(null);
    for (const id of Array.from(selectedProductIds)) {
      const cfg = g2gBulkConfigs[id];
      const prod = products.find(p => p.id === id);
      if (!prod) continue;
      const savedG2G = prod.platformSellList?.find(p => p.platform.toLowerCase() === 'g2g');

      // Filter groups to only active ones for this product
      const activeGroups = g2gBulkAttrGroups.filter(g => {
        return isG2GBulkGroupActive(g.groupId, g2gBulkAttrGroups, cfg?.attributeSelections || {});
      });

      // Build offer attributes from current AI/manual selections
      const offerAttributes = activeGroups.map(g => {
        const val = cfg?.attributeSelections?.[g.groupId];
        const hasVal = val !== undefined && val !== null && val !== '';
        return {
          attribute_group_id: g.groupId,
          attribute_id: hasVal ? String(val) : (g.options[0]?.id || ''),
        };
      }).filter(a => a.attribute_id !== undefined && a.attribute_id !== null && a.attribute_id !== '');
      const g2gPayload = {
        productId: id,
        g2gProductId: g2gBulkG2GProductId,
        g2gAttributeGroupId: offerAttributes[0]?.attribute_group_id || null,
        g2gAttributeId: offerAttributes[0]?.attribute_id || null,
        g2gOfferAttributes: offerAttributes.length > 0 ? offerAttributes : null,
        g2gDeliveryTime: savedG2G?.g2gDeliveryTime || '1',
        g2gCurrency: savedG2G?.g2gCurrency || 'USD',
        priceSell: savedG2G?.priceSell || prod.priceSell,
        countSell: savedG2G?.countSell || prod.count || 1,
      };
      try {
        const res = await fetch('/api/platforms/g2g/auto-list', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(g2gPayload),
        });
        const data = await res.json();
        if (!res.ok) {
          console.error('[G2G Bulk Auto-list Error 400] Payload:', g2gPayload);
          console.error('[G2G Bulk Auto-list Error 400] Response:', data);
          throw new Error(data.error || 'Listing failed');
        }
        setProducts(prev => prev.map(p => p.id === id ? (data.product || p) : p));
        setG2GBulkConfigs(prev => ({
          ...prev,
          [id]: { ...prev[id], status: 'success', statusMessage: `Listed! Offer: ${data.offerId}` },
        }));
      } catch (err: any) {
        setG2GBulkConfigs(prev => ({
          ...prev,
          [id]: { ...prev[id], status: 'error', statusMessage: err.message || 'Failed to list' },
        }));
      }
    }
    setG2GBulkSubmitting(false);
  };



  const toggleProductSelection = (productId: number) => {
    setSelectedProductIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const handleGenerateExcel = async () => {
    if (!excelTemplate) {
      setExcelError('Please upload an Excel template file first.');
      return;
    }
    setGeneratingExcel(true);
    setExcelError(null);
    try {
      const formData = new FormData();
      formData.append('template', excelTemplate);
      if (excelConditions) {
        formData.append('conditions', excelConditions);
      }
      formData.append('gameName', excelGameName);
      formData.append('additionalInfo', excelAdditionalInfo);
      formData.append('selectedProductIds', Array.from(selectedProductIds).join(','));

      const res = await fetch('/api/excel-generate', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to generate Excel file.');
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const disposition = res.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      a.href = url;
      a.download = match ? match[1] : 'generated-accounts.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setExcelError(err.message || 'Excel generation failed.');
    } finally {
      setGeneratingExcel(false);
    }
  };
  // Parse Playhub CSV and match against product titles
  const handlePlayhubSyncParse = async () => {
    if (!playhubSyncFile) {
      setPlayhubSyncError('Please select a CSV file first.');
      return;
    }
    setPlayhubSyncLoading(true);
    setPlayhubSyncError(null);
    setPlayhubSyncResults([]);
    setPlayhubSyncSuccess(null);
    try {
      const text = await playhubSyncFile.text();
      // Parse CSV — handle quoted fields with newlines inside them
      const parseCSVRow = (row: string): string[] => {
        const result: string[] = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < row.length; i++) {
          const ch = row[i];
          if (ch === '"') {
            if (inQuotes && row[i + 1] === '"') { current += '"'; i++; }
            else { inQuotes = !inQuotes; }
          } else if (ch === ',' && !inQuotes) {
            result.push(current.trim()); current = '';
          } else {
            current += ch;
          }
        }
        result.push(current.trim());
        return result;
      };

      // Split into rows respecting quoted newlines
      const rows: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '"') {
          if (inQuotes && text[i + 1] === '"') { current += '"'; i++; }
          else { inQuotes = !inQuotes; current += ch; }
        } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
          if (ch === '\r' && text[i + 1] === '\n') i++;
          if (current.trim()) rows.push(current);
          current = '';
        } else {
          current += ch;
        }
      }
      if (current.trim()) rows.push(current);

      if (rows.length < 2) {
        setPlayhubSyncError('CSV file appears to be empty or has no data rows.');
        setPlayhubSyncLoading(false);
        return;
      }

      const headers = parseCSVRow(rows[0]).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
      const idIdx = headers.findIndex(h => h === 'id');
      const titleIdx = headers.findIndex(h => h === 'title');

      if (idIdx === -1 || titleIdx === -1) {
        setPlayhubSyncError(`CSV must have "ID" and "Title" columns. Found: ${headers.join(', ')}`);
        setPlayhubSyncLoading(false);
        return;
      }

      const results: { title: string; offerId: string; matched: boolean; productId?: number }[] = [];
      for (let r = 1; r < rows.length; r++) {
        const cells = parseCSVRow(rows[r]);
        const offerId = (cells[idIdx] || '').trim();
        const csvTitle = (cells[titleIdx] || '').replace(/^"|"$/g, '').trim();
        if (!offerId || !csvTitle) continue;

        const matched = products.find(p => p.title.trim().toLowerCase() === csvTitle.toLowerCase());
        results.push({ title: csvTitle, offerId, matched: !!matched, productId: matched?.id });
      }

      setPlayhubSyncResults(results);
      if (results.length === 0) {
        setPlayhubSyncError('No valid rows found in the CSV file.');
      }
    } catch (err: any) {
      setPlayhubSyncError(err.message || 'Failed to parse CSV file.');
    } finally {
      setPlayhubSyncLoading(false);
    }
  };

  // Apply matched Playhub IDs to products
  const handlePlayhubSyncApply = async () => {
    const toApply = playhubSyncResults.filter(r => r.matched && r.productId !== undefined);
    if (toApply.length === 0) {
      setPlayhubSyncError('No matched products to update.');
      return;
    }
    setPlayhubSyncApplying(true);
    setPlayhubSyncError(null);
    setPlayhubSyncSuccess(null);
    let successCount = 0;
    let failCount = 0;
    try {
      for (const item of toApply) {
        const product = products.find(p => p.id === item.productId);
        if (!product) { failCount++; continue; }

        // Build updated platformSellList with Playhub offerId set
        const updatedPlatformList = (product.platformSellList || []).map(p => {
          if (p.platform.toLowerCase() === 'playhub') {
            return { ...p, offerId: item.offerId };
          }
          return p;
        });
        // If no Playhub platform entry exists, add one
        const hasPlayhub = updatedPlatformList.some(p => p.platform.toLowerCase() === 'playhub');
        if (!hasPlayhub) {
          updatedPlatformList.push({ platform: 'Playhub', link: '', isSell: false, countSell: 0, priceSell: product.priceSell || 0, offerId: item.offerId });
        }

        try {
          const res = await fetch('/api/products', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...product, platformSellList: updatedPlatformList }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Update failed');
          setProducts(prev => prev.map(p => p.id === item.productId ? data : p));
          successCount++;
        } catch {
          failCount++;
        }
      }
      setPlayhubSyncSuccess(`✅ Updated ${successCount} product(s) with Playhub offer IDs.${failCount > 0 ? ` ${failCount} failed.` : ''}`);
      setPlayhubSyncResults([]);
      setPlayhubSyncFile(null);
      setTimeout(() => {
        setShowPlayhubSyncModal(false);
        setPlayhubSyncSuccess(null);
      }, 2500);
    } catch (err: any) {
      setPlayhubSyncError(err.message || 'Failed to apply updates.');
    } finally {
      setPlayhubSyncApplying(false);
    }
  };

  const [loadingG2GCatalog, setLoadingG2GCatalog] = useState(false);

  const [g2gServiceOptions, setG2GServiceOptions] = useState<SelectOption[]>([]);
  const [g2gBrandOptions, setG2GBrandOptions] = useState<SelectOption[]>([]);
  const [g2gProductOptions, setG2GProductOptions] = useState<SelectOption[]>([]);
  const [g2gAttributeOptions, setG2GAttributeOptions] = useState<SelectOption[]>([]);
  const [g2gAttributeGroupOptions, setG2GAttributeGroupOptions] = useState<G2GAttributeGroupOption[]>([]);
  const [loadingU7Catalog, setLoadingU7Catalog] = useState(false);
  const [loadingPlayhubCatalog, setLoadingPlayhubCatalog] = useState(false);
  const [u7SpuOptions, setU7SpuOptions] = useState<U7SpuOption[]>([]);
  const [u7DeliveryOptions, setU7DeliveryOptions] = useState<SelectOption[]>([]);
  const [u7PlatformOptions, setU7PlatformOptions] = useState<SelectOption[]>([]);
  const [u7RegionOptions, setU7RegionOptions] = useState<SelectOption[]>([]);
  const [u7ServerOptions, setU7ServerOptions] = useState<SelectOption[]>([]);
  const [u7AttributeGroupOptions, setU7AttributeGroupOptions] = useState<U7AttributeGroupOption[]>([]);
  const [playhubGames, setPlayhubGames] = useState<any[]>([]);
  const [playhubPropertiesSchema, setPlayhubPropertiesSchema] = useState<any[]>([]);
  const [loadingPlayhubProperties, setLoadingPlayhubProperties] = useState(false);
  const g2gFormPlatform = platforms.find((p) => p.platform.toLowerCase() === 'g2g');
  const u7FormPlatform = platforms.find((p) => {
    const name = p.platform.toLowerCase();
    return name === 'u7pay' || name === 'u7buy';
  });
  const playhubFormPlatform = platforms.find((p) => p.platform.toLowerCase() === 'playhub');

  const handleSyncStock = async () => {
    setSyncingStock(true);
    setError(null);
    setSuccessMsg(null);
    setRemovedSourceLinks([]);
    try {
      console.log('[Stock Sync] Manually triggering stock synchronization...');
      const res = await fetch('/api/products/sync-stock', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to synchronize stock');
      }

      // Fetch products to update UI
      const prodRes = await fetch('/api/products');
      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(prodData);
      }

      if (Array.isArray(data.removedLinks) && data.removedLinks.length > 0) {
        setRemovedSourceLinks(data.removedLinks);
      }
      setSuccessMsg(`Stock sync completed. Checked ${data.totalChecked} links, updated ${data.totalUpdated} products.`);
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to sync stock levels.');
    } finally {
      setSyncingStock(false);
    }
  };

  const handleListCurrentProductToG2G = async () => {
    if (editingProductId === null) {
      setError('Save this product first, then list it to G2G.');
      return;
    }

    setAutoListingG2G(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const formG2G = platforms.find((p) => p.platform.toLowerCase() === 'g2g');
      const selectedAttributes = formG2G?.g2gOfferAttributes || [];
      const missingRequiredAttributes = g2gAttributeGroupOptions
        .filter((group) => isSingleGroupActive(group.groupId, selectedAttributes))
        .filter((group) => group.isRequired)
        .filter((group) => !selectedAttributes.some((attr) => attr.attribute_group_id === group.groupId && attr.attribute_id !== undefined && attr.attribute_id !== null && attr.attribute_id !== ''))
        .map((group) => group.label.replace('Apex Legends_', '').replace(' (V2)', ''));

      if (missingRequiredAttributes.length > 0) {
        setError(`Select required G2G attributes: ${missingRequiredAttributes.join(', ')}.`);
        return;
      }

      const activeOfferAttributes = selectedAttributes.filter(attr => {
        // If options are not loaded yet, preserve all existing selections
        if (g2gAttributeGroupOptions.length === 0) {
          return attr.attribute_id !== undefined && attr.attribute_id !== null && attr.attribute_id !== '';
        }
        return isSingleGroupActive(attr.attribute_group_id, selectedAttributes);
      });

      const g2gPayload = {
        productId: editingProductId,
        link: formG2G?.link || '',
        offerId: formG2G?.offerId || '',
        priceSell: Number(formG2G?.priceSell || priceSell),
        countSell: Number(formG2G?.countSell || count || 1),
        g2gProductId: formG2G?.g2gProductId || '',
        g2gAttributeGroupId: formG2G?.g2gAttributeGroupId || '',
        g2gAttributeId: formG2G?.g2gAttributeId || '',
        g2gOfferAttributes: activeOfferAttributes.length > 0 ? activeOfferAttributes : null,
        g2gDeliveryTime: formG2G?.g2gDeliveryTime || '1',
        g2gCurrency: formG2G?.g2gCurrency || 'USD',
        overwriteExisting: true,
      };

      const res = await fetch('/api/platforms/g2g/auto-list', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(g2gPayload),
      });

      const data = await res.json();
      if (!res.ok) {
        console.error('[G2G Auto-list Error 400] Payload:', g2gPayload);
        console.error('[G2G Auto-list Error 400] Response:', data);
        throw new Error(data.error || 'Failed to auto list products on G2G');
      }

      const prodRes = await fetch('/api/products');
      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(prodData);
        const updatedProduct = prodData.find((product: Product) => product.id === editingProductId);
        if (updatedProduct?.platformSellList) {
          setPlatforms(updatedProduct.platformSellList);
        }
      }

      setSuccessMsg(data.message || 'G2G listing saved locally.');
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to auto list products on G2G.');
    } finally {
      setAutoListingG2G(false);
    }
  };

  const handleListCurrentProductToU7Pay = async () => {
    if (editingProductId === null) {
      setError('Save this product first, then list it to U7Pay.');
      return;
    }

    const formU7 = platforms.find((p) => {
      const name = p.platform.toLowerCase();
      return name === 'u7pay' || name === 'u7buy';
    });
    const missing = [
      !formU7?.u7SpuId ? 'SPU ID' : '',
      !formU7?.u7EntityId ? 'Entity/Game ID' : '',
      !formU7?.u7BusinessId ? 'Business ID' : '',
      !formU7?.u7DeliveryType ? 'Delivery Type ID' : '',
    ].filter(Boolean);

    if (missing.length > 0) {
      setError(`Fill required U7Pay fields: ${missing.join(', ')}.`);
      return;
    }

    setAutoListingU7Pay(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/platforms/u7pay/auto-list', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          productId: editingProductId,
          priceSell: Number(formU7?.priceSell || priceSell),
          countSell: Number(formU7?.countSell || count || 1),
          u7SpuId: formU7?.u7SpuId || '',
          u7EntityId: formU7?.u7EntityId || '',
          u7BusinessId: formU7?.u7BusinessId || '',
          u7PlatId: formU7?.u7PlatId || '',
          u7RegionId: formU7?.u7RegionId || '',
          u7ServerId: formU7?.u7ServerId || '',
          u7DeliveryType: formU7?.u7DeliveryType || '',
          u7DeliveryTime: formU7?.u7DeliveryTime || '300',
          u7SpuAttrList: formU7?.u7SpuAttrList || [],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to auto list product on U7Pay');
      }

      if (data.product?.platformSellList) {
        setPlatforms(data.product.platformSellList);
        setProducts((prev) => prev.map((product) => (product.id === data.product.id ? data.product : product)));
      } else if (data.offerId || data.listingLink) {
        setPlatforms((prev) =>
          prev.map((platform) => {
            const name = platform.platform.toLowerCase();
            if (name !== 'u7pay' && name !== 'u7buy') return platform;
            return {
              ...platform,
              platform: 'U7Pay',
              link: data.listingLink || platform.link,
              offerId: data.offerId || platform.offerId,
              isSell: true,
            };
          })
        );
      }

      const prodRes = await fetch('/api/products');
      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(prodData);
        const updatedProduct = prodData.find((product: Product) => product.id === editingProductId);
        if (updatedProduct?.platformSellList) {
          setPlatforms(updatedProduct.platformSellList);
        }
      }

      setSuccessMsg(data.message || 'Product listed on U7Pay.');
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to auto list product on U7Pay.');
    } finally {
      setAutoListingU7Pay(false);
    }
  };

  const handleListCurrentProductToPlayhub = async () => {
    if (editingProductId === null) {
      setError('Save this product first, then list it to Playhub.');
      return;
    }

    const formPlayhub = platforms.find((p) => p.platform.toLowerCase() === 'playhub');
    if (!formPlayhub?.playhubCategoryId) {
      setError('Select a Playhub category first.');
      return;
    }

    setAutoListingPlayhub(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch('/api/platforms/playhub/auto-list', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          productId: editingProductId,
          playhubCategoryId: Number(formPlayhub.playhubCategoryId),
          playhubGameId: formPlayhub.playhubGameId ? Number(formPlayhub.playhubGameId) : undefined,
          playhubGameProperties: formPlayhub.playhubGameProperties || '{}',
          playhubIsAutoDelivery: !!formPlayhub.playhubIsAutoDelivery,
          priceSell: Number(formPlayhub.priceSell || priceSell),
          countSell: Number(formPlayhub.countSell || count || 1),
          title: title,
          description: description,
          publish: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to auto list product on Playhub');
      }

      if (data.product?.platformSellList) {
        setPlatforms(data.product.platformSellList);
        setProducts((prev) => prev.map((product) => (product.id === data.product.id ? data.product : product)));
      } else if (data.offerId || data.listingLink) {
        setPlatforms((prev) =>
          prev.map((platform) => {
            const name = platform.platform.toLowerCase();
            if (name !== 'playhub') return platform;
            return {
              ...platform,
              link: data.listingLink || platform.link,
              offerId: data.offerId || platform.offerId,
              isSell: true,
            };
          })
        );
      }

      const prodRes = await fetch('/api/products');
      if (prodRes.ok) {
        const prodData = await prodRes.json();
        setProducts(prodData);
        const updatedProduct = prodData.find((product: Product) => product.id === editingProductId);
        if (updatedProduct?.platformSellList) {
          setPlatforms(updatedProduct.platformSellList);
        }
      }

      setSuccessMsg(data.message || 'Product listed on Playhub.');
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to auto list product on Playhub.');
    } finally {
      setAutoListingPlayhub(false);
    }
  };

  const handlePlayhubFieldChange = (field: keyof PlatformSell, value: any) => {
    setPlatforms((prev) => {
      const existingIndex = prev.findIndex((p) => p.platform.toLowerCase() === 'playhub');

      if (existingIndex === -1) {
        return [
          ...prev,
          {
            platform: 'Playhub',
            link: '',
            isSell: false,
            countSell: 0,
            priceSell: priceSell || 0,
            offerId: '',
            [field]: value,
          },
        ];
      }

      return prev.map((platform, index) =>
        index === existingIndex
          ? {
            ...platform,
            [field]: value,
          }
          : platform
      );
    });
  };

  const handleMarkSourceNotPublished = async (productId: number) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    try {
      setError(null);
      const updatedProduct = {
        ...product,
        isPublished: false,
      };
      const res = await fetch('/api/products', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedProduct),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update published status');
      }

      setProducts((prev) => prev.map((p) => (p.id === productId ? data : p)));
      setRemovedSourceLinks((prev) => prev.filter((item) => item.id !== productId));
      setSuccessMsg(`Source URL marked as not published for "${data.title}".`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to update published status.');
    }
  };

  // Automated stock check every 10 minutes
  useEffect(() => {
    const interval = setInterval(async () => {
      console.log('[Auto Sync] Running background 10m stock sync...');
      try {
        const res = await fetch('/api/products/sync-stock', { method: 'POST' });
        if (res.ok) {
          const data = await res.json();
          if (data.totalUpdated > 0) {
            console.log(`[Auto Sync] Stock sync updated ${data.totalUpdated} products.`);
            const prodRes = await fetch('/api/products');
            if (prodRes.ok) {
              const prodData = await prodRes.json();
              setProducts(prodData);
            }
          }
        }
      } catch (err) {
        console.error('[Auto Sync] Background stock sync failed:', err);
      }
    }, 600000); // 10 minutes

    return () => clearInterval(interval);
  }, []);

  const isFormOpen = showAddForm || editingProductId !== null;

  useEffect(() => {
    if (!isFormOpen || g2gServiceOptions.length > 0) return;
    loadG2GServices();
  }, [isFormOpen]);

  useEffect(() => {
    if (!isFormOpen || !g2gFormPlatform?.g2gServiceId) return;
    loadG2GBrands(g2gFormPlatform.g2gServiceId);
  }, [isFormOpen, g2gFormPlatform?.g2gServiceId]);

  useEffect(() => {
    if (!isFormOpen || !g2gFormPlatform?.g2gServiceId || !g2gFormPlatform?.g2gBrandId) return;
    loadG2GProducts(
      g2gFormPlatform.g2gServiceId,
      g2gFormPlatform.g2gBrandId,
      g2gFormPlatform.g2gCategoryId
    );
  }, [isFormOpen, g2gFormPlatform?.g2gServiceId, g2gFormPlatform?.g2gBrandId, g2gFormPlatform?.g2gCategoryId]);

  useEffect(() => {
    if (!isFormOpen || !g2gFormPlatform?.g2gProductId) return;
    loadG2GAttributes(g2gFormPlatform.g2gProductId);
  }, [isFormOpen, g2gFormPlatform?.g2gProductId]);

  useEffect(() => {
    if (!isFormOpen || u7SpuOptions.length > 0) return;
    loadU7SpuList();
  }, [isFormOpen]);

  useEffect(() => {
    if (!isFormOpen || !u7FormPlatform?.u7SpuId || !u7FormPlatform?.u7EntityId || !u7FormPlatform?.u7BusinessId) return;
    loadU7SpuDetail(u7FormPlatform.u7SpuId, u7FormPlatform.u7EntityId, u7FormPlatform.u7BusinessId);
  }, [isFormOpen, u7FormPlatform?.u7SpuId, u7FormPlatform?.u7EntityId, u7FormPlatform?.u7BusinessId]);

  useEffect(() => {
    if (!isFormOpen || playhubGames.length > 0) return;
    loadPlayhubGames();
  }, [isFormOpen, playhubGames.length]);

  const handleResetFilters = () => {
    setSearchTerm('');
    setSelectedCategoryFilter('all');
    setStockFilter('all');
    setSellingFilter('all');
    setBuyLinkFilter('all');
    setInProdFilter('all');
    setListedFilter('all');
  };

  // Load filters from localStorage on mount (client-side only)
  useEffect(() => {
    try {
      const savedFilters = localStorage.getItem('products_page_filters');
      if (savedFilters) {
        const parsed = JSON.parse(savedFilters);
        if (typeof parsed.searchTerm === 'string') setSearchTerm(parsed.searchTerm);
        if (parsed.selectedCategoryFilter !== undefined) setSelectedCategoryFilter(parsed.selectedCategoryFilter);
        if (parsed.stockFilter) setStockFilter(parsed.stockFilter);
        if (parsed.sellingFilter) setSellingFilter(parsed.sellingFilter);
        if (parsed.buyLinkFilter) setBuyLinkFilter(parsed.buyLinkFilter);
        if (parsed.inProdFilter) setInProdFilter(parsed.inProdFilter);
        if (parsed.listedFilter) setListedFilter(parsed.listedFilter);
      }
    } catch (e) {
      console.error('Failed to load filters from localStorage:', e);
    }
  }, []);

  // Save filters to localStorage when they change
  useEffect(() => {
    try {
      const filters = {
        searchTerm,
        selectedCategoryFilter,
        stockFilter,
        sellingFilter,
        buyLinkFilter,
        inProdFilter,
        listedFilter
      };
      localStorage.setItem('products_page_filters', JSON.stringify(filters));
    } catch (e) {
      console.error('Failed to save filters to localStorage:', e);
    }
  }, [searchTerm, selectedCategoryFilter, stockFilter, sellingFilter, buyLinkFilter, inProdFilter, listedFilter]);

  // Reset page to 1 on any filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedCategoryFilter, stockFilter, sellingFilter, buyLinkFilter, inProdFilter, listedFilter]);

  // Fetch initial data
  useEffect(() => {
    async function fetchData() {
      try {
        const [productsRes, categoriesRes] = await Promise.all([
          fetch('/api/products'),
          fetch('/api/categories')
        ]);

        if (!productsRes.ok || !categoriesRes.ok) {
          throw new Error('Failed to load data');
        }

        const productsData = await productsRes.json();
        const categoriesData = await categoriesRes.json();

        setProducts(productsData);
        setCategories(categoriesData);

        if (categoriesData.length > 0) {
          setCategoryId(categoriesData[0].id);
        }
      } catch (err: unknown) {
        console.error(err);
        setError('Could not load catalog. Please check API server.');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);


  // Clipboard paste event listener for screenshot uploading
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (!showAddForm || uploadingImage) return;

      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (!file) continue;

          setUploadingImage(true);
          setError(null);

          const formData = new FormData();
          formData.append('file', file, `pasted-screenshot-${Date.now()}.png`);

          try {
            const res = await fetch('/api/upload', {
              method: 'POST',
              body: formData,
            });

            const data = await res.json();
            if (!res.ok) {
              throw new Error(data.error || 'Failed to upload pasted image');
            }

            setImages(prev => [...prev, data.path]);
          } catch (err: any) {
            console.error(err);
            setError(err.message || 'Clipboard upload failed.');
          } finally {
            setUploadingImage(false);
          }
          break; // Stop after first image
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, [showAddForm, uploadingImage]);

  // Image upload handler
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingImage(true);
    setError(null);

    try {
      const uploadPromises = files.map(async (file) => {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Failed to upload image ${file.name}`);
        }
        return data.path;
      });

      const paths = await Promise.all(uploadPromises);
      setImages(prev => [...prev, ...paths]);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  // Handle Drag & Drop image files
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files || []);
    const imageFiles = files.filter(file => file.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    setUploadingImage(true);
    setError(null);

    try {
      const uploadPromises = imageFiles.map(async (file) => {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Failed to upload image ${file.name}`);
        }
        return data.path;
      });

      const paths = await Promise.all(uploadPromises);
      setImages(prev => [...prev, ...paths]);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const getU7SpuIdFromLink = (value: string) => {
    try {
      return new URL(value, 'https://www.u7buy.com').searchParams.get('spuId') || '';
    } catch {
      return '';
    }
  };

  // Handle dynamic platform row updates
  const handlePlatformChange = (index: number, field: keyof PlatformSell, value: any) => {
    const updated = [...platforms];
    const platformName = updated[index].platform.toLowerCase();
    const u7SpuIdFromLink =
      field === 'link' && (platformName === 'u7pay' || platformName === 'u7buy') && typeof value === 'string'
        ? getU7SpuIdFromLink(value)
        : '';
    updated[index] = {
      ...updated[index],
      [field]: value,
      offerId: u7SpuIdFromLink || updated[index].offerId,
      isSell: field === 'isSell' ? Boolean(value) : Boolean(updated[index].isSell)
    };
    setPlatforms(updated);
  };

  const handleG2GFieldChange = (field: keyof PlatformSell, value: any) => {
    setPlatforms((prev) => {
      const existingIndex = prev.findIndex((p) => p.platform.toLowerCase() === 'g2g');

      if (existingIndex === -1) {
        return [
          {
            platform: 'G2G',
            link: '',
            isSell: false,
            countSell: 0,
            priceSell: priceSell || 0,
            offerId: '',
            [field]: value,
          },
          ...prev,
        ];
      }

      return prev.map((platform, index) =>
        index === existingIndex
          ? {
            ...platform,
            [field]: value,
          }
          : platform
      );
    });
  };

  const handleU7FieldChange = (field: keyof PlatformSell, value: any) => {
    setPlatforms((prev) => {
      const existingIndex = prev.findIndex((p) => {
        const name = p.platform.toLowerCase();
        return name === 'u7pay' || name === 'u7buy';
      });

      if (existingIndex === -1) {
        return [
          ...prev,
          {
            platform: 'U7Pay',
            link: '',
            isSell: false,
            countSell: 0,
            priceSell: priceSell || 0,
            offerId: '',
            [field]: value,
          },
        ];
      }

      return prev.map((platform, index) =>
        index === existingIndex
          ? {
            ...platform,
            [field]: value,
          }
          : platform
      );
    });
  };

  const handleG2GOfferAttributeChange = (groupId: string, attributeId: string) => {
    const existing = g2gFormPlatform?.g2gOfferAttributes || [];
    const next = existing.filter((attr) => attr.attribute_group_id !== groupId);
    if (attributeId !== undefined && attributeId !== null && attributeId !== '') {
      next.push({ attribute_group_id: groupId, attribute_id: String(attributeId) });
    }

    handleG2GFieldChange('g2gOfferAttributes', next);
    const firstSelected = next[0];
    handleG2GFieldChange('g2gAttributeGroupId', firstSelected?.attribute_group_id || '');
    handleG2GFieldChange('g2gAttributeId', firstSelected?.attribute_id || '');
  };

  const fetchG2GCatalog = async (params: Record<string, string>) => {
    const query = new URLSearchParams(params);
    const res = await fetch(`/api/platforms/g2g/catalog?${query.toString()}`);
    const data = await res.json();

    if (!res.ok || (data.code && data.code !== 20000001)) {
      throw new Error(data.error || data.message || data.warning || 'Failed to load G2G catalog data.');
    }

    return data.payload || {};
  };

  const loadG2GServices = async () => {
    setLoadingG2GCatalog(true);
    setError(null);
    try {
      const payload = await fetchG2GCatalog({ type: 'services' });
      const options: SelectOption[] = [];

      (payload.service_list || []).forEach((service: any) => {
        if (service.service_name !== 'Accounts') return;

        (service.categories || []).forEach((category: any) => {
          if (category.category_id) {
            options.push({
              value: service.service_id,
              label: `${service.service_name} - ${category.category_name}`,
              categoryId: category.category_id,
            });
          }

          (category.sub_categories || []).forEach((subCategory: any) => {
            options.push({
              value: service.service_id,
              label: `${service.service_name} - ${subCategory.category_name}`,
              categoryId: subCategory.category_id,
            });
          });
        });
      });

      setG2GServiceOptions(options);

      const accountsOption = options.find((option) => option.label.toLowerCase().includes('accounts'));
      if (accountsOption && !g2gFormPlatform?.g2gServiceId) {
        handleG2GFieldChange('g2gServiceId', accountsOption.value);
        handleG2GFieldChange('g2gCategoryId', accountsOption.categoryId || '');
        loadG2GBrands(accountsOption.value);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load G2G services.');
    } finally {
      setLoadingG2GCatalog(false);
    }
  };

  const loadG2GBrands = async (serviceId: string, q = '') => {
    if (!serviceId) return;
    setLoadingG2GCatalog(true);
    setError(null);
    try {
      const payload = await fetchG2GCatalog({ type: 'brands', serviceId, ...(q ? { q } : {}) });
      setG2GBrandOptions((payload.brand_list || []).map((brand: any) => ({
        value: brand.brand_id,
        label: brand.brand_name,
      })));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load G2G brands.');
    } finally {
      setLoadingG2GCatalog(false);
    }
  };

  const loadG2GProducts = async (serviceId: string, brandId: string, categoryId?: string, q = '') => {
    if (!serviceId || !brandId) return;
    setLoadingG2GCatalog(true);
    setError(null);
    try {
      const payload = await fetchG2GCatalog({
        type: 'products',
        serviceId,
        brandId,
        ...(categoryId ? { categoryId } : {}),
        ...(q ? { q } : {}),
      });
      setG2GProductOptions((payload.product_list || []).map((product: any) => ({
        value: product.product_id,
        label: product.product_name,
      })));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load G2G products.');
    } finally {
      setLoadingG2GCatalog(false);
    }
  };

  const collectG2GAttributeOptions = (attributeList: G2GAttributeNode[], groupId: string): SelectOption[] => {
    return attributeList
      .filter((attribute) => attribute.attribute_id && attribute.attribute_name)
      .map((attribute) => ({
        value: attribute.attribute_id!,
        label: attribute.attribute_name!,
        groupId,
      }));
  };

  const collectG2GAttributeGroups = (
    groupList: G2GAttributeGroupNode[],
    parentLabel = '',
    parentAttributeId = ''
  ): G2GAttributeGroupOption[] => {
    const groups: G2GAttributeGroupOption[] = [];

    groupList.forEach((group) => {
      if (!group.attribute_group_id) return;

      const label = parentLabel
        ? `${parentLabel} > ${group.attribute_group_name || group.attribute_group_id}`
        : group.attribute_group_name || group.attribute_group_id;
      const attributes = group.attribute_list || [];

      groups.push({
        groupId: group.attribute_group_id,
        label,
        isRequired: Boolean(group.is_required),
        options: collectG2GAttributeOptions(attributes, group.attribute_group_id),
        parentAttributeId: parentAttributeId || undefined,
      });

      attributes.forEach((attribute) => {
        if (attribute.sub_attribute_group_list?.length) {
          groups.push(...collectG2GAttributeGroups(
            attribute.sub_attribute_group_list,
            attribute.attribute_name || label,
            attribute.attribute_id || ''
          ));
        }
      });
    });

    return groups;
  };

  const loadG2GAttributes = async (productId: string) => {
    if (!productId) return;
    setLoadingG2GCatalog(true);
    setError(null);
    try {
      const payload = await fetchG2GCatalog({ type: 'attributes', productId });
      const attributeGroupOptions = collectG2GAttributeGroups(payload.attribute_group_list || []);
      const attributeOptions = attributeGroupOptions.flatMap((group) => group.options);

      setG2GAttributeOptions(attributeOptions);
      setG2GAttributeGroupOptions(attributeGroupOptions);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load G2G attributes.');
    } finally {
      setLoadingG2GCatalog(false);
    }
  };

  const fetchU7Catalog = async (params: Record<string, string>) => {
    const query = new URLSearchParams(params);
    const res = await fetch(`/api/platforms/u7pay/catalog?${query.toString()}`);
    const data = await res.json();

    if (!res.ok || (data.code && data.code !== 200)) {
      throw new Error(data.error || data.msg || data.message || 'Failed to load U7Pay catalog data.');
    }

    return data.data || {};
  };

  const loadU7SpuList = async (keyword = '') => {
    setLoadingU7Catalog(true);
    setError(null);
    try {
      const data = await fetchU7Catalog({
        type: 'spu_list',
        pageNum: '1',
        pageSize: '200',
        ...(keyword ? { keyword } : {}),
      });
      const rows = Array.isArray(data) ? data : data.records || data.rows || data.list || [];
      const options: U7SpuOption[] = [];

      rows.forEach((row: any) => {
        const entityId = String(row.entityId || row.entity_id || row.gameId || row.game_id || '');
        const businessId = String(row.businessId || row.business_id || '');
        const rowSpuList = row.spuList || row.spu_list || (row.spuId ? [row] : []);

        rowSpuList.forEach((spu: any) => {
          const value = String(spu.spuId || spu.spu_id || spu.id || '');
          if (!value) return;
          options.push({
            value,
            label: `${spu.spuName || spu.spu_name || spu.name || value}${row.entityName ? ` - ${row.entityName}` : ''}`,
            entityId: String(spu.entityId || spu.entity_id || entityId),
            businessId: String(spu.businessId || spu.business_id || businessId),
          });
        });
      });

      setU7SpuOptions(options);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load U7Pay SPU list.');
    } finally {
      setLoadingU7Catalog(false);
    }
  };

  const collectU7AreaOptions = (areaList: any[] = [], typeName = ''): SelectOption[] => {
    const options: SelectOption[] = [];

    areaList.forEach((area) => {
      const id = String(area.id || area.areaId || area.area_id || area.platId || area.regionId || area.serverId || '');
      const label = String(area.name || area.areaName || area.area_name || id);
      const currentType = String(area.type || area.areaType || area.area_type || typeName || '').toLowerCase();
      if (id) options.push({ value: id, label, groupId: currentType });
      options.push(...collectU7AreaOptions(area.children || area.childList || area.areaList || [], currentType));
    });

    return options;
  };

  const collectU7AttributeGroups = (attributeList: any[] = []): U7AttributeGroupOption[] => {
    return attributeList
      .map((group) => {
        const groupId = String(group.spuAttributeId || group.id || group.attributeId || '');
        const values = group.attributeValueList || group.spuAttributeValueList || group.children || [];
        return {
          groupId,
          label: String(group.spuAttributeName || group.name || group.attributeName || groupId),
          options: values
            .map((value: any) => ({
              value: String(value.spuAttributeId || value.id || value.attributeValueId || ''),
              label: String(value.spuAttributeName || value.name || value.attributeValueName || value.id || ''),
              groupId,
            }))
            .filter((option: SelectOption) => option.value),
        };
      })
      .filter((group) => group.groupId && group.options.length > 0);
  };

  const loadU7SpuDetail = async (spuId: string, entityId: string, businessId: string) => {
    if (!spuId || !entityId || !businessId) return;
    setLoadingU7Catalog(true);
    setError(null);
    try {
      const data = await fetchU7Catalog({ type: 'spu_detail', spuId, entityId, businessId });
      const deliveryList = data.deliveryVoList || data.deliveryList || data.delivery_type_list || [];
      const areaOptions = collectU7AreaOptions(data.areaTree || data.areaList || []);
      const deliveryOptions = deliveryList
        .map((delivery: any) => ({
          value: String(delivery.deliveryId || delivery.id || delivery.deliveryType || ''),
          label: String(delivery.deliveryName || delivery.name || delivery.deliveryTypeName || delivery.id || ''),
        }))
        .filter((option: SelectOption) => option.value);

      setU7DeliveryOptions(deliveryOptions);
      setU7PlatformOptions(areaOptions.filter((option) => option.groupId?.includes('plat') || option.groupId?.includes('platform')));
      setU7RegionOptions(areaOptions.filter((option) => option.groupId?.includes('region')));
      setU7ServerOptions(areaOptions.filter((option) => option.groupId?.includes('server')));
      setU7AttributeGroupOptions(collectU7AttributeGroups(data.attributeList || data.spuAttributeList || []));

      const manualDelivery = deliveryOptions.find((option: SelectOption) => option.label.toLowerCase().includes('manual')) || deliveryOptions[0];
      if (manualDelivery && !u7FormPlatform?.u7DeliveryType) {
        handleU7FieldChange('u7DeliveryType', manualDelivery.value);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load U7Pay SPU detail.');
    } finally {
      setLoadingU7Catalog(false);
    }
  };

  const loadPlayhubGames = async () => {
    setLoadingPlayhubCatalog(true);
    setError(null);
    try {
      const res = await fetch('/api/platforms/playhub/catalog');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load Playhub catalog');
      }
      setPlayhubGames(data.data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load Playhub catalog.');
    } finally {
      setLoadingPlayhubCatalog(false);
    }
  };

  const loadPlayhubOfferDetails = async (offerId: string) => {
    setLoadingPlayhubProperties(true);
    try {
      const res = await fetch(`/api/platforms/playhub/auto-list?offerId=${encodeURIComponent(offerId)}`);
      if (!res.ok) {
        throw new Error('Failed to fetch Playhub offer details.');
      }
      const data = await res.json();

      if (data.category && Array.isArray(data.category.gameProperties)) {
        setPlayhubPropertiesSchema(data.category.gameProperties);
      } else {
        setPlayhubPropertiesSchema([]);
      }

      if (data.game_properties) {
        handlePlayhubFieldChange('playhubGameProperties', JSON.stringify(data.game_properties));
      }

      if (data.price !== undefined) {
        handlePlayhubFieldChange('priceSell', data.price);
      }
      if (data.in_stock !== undefined) {
        handlePlayhubFieldChange('countSell', data.in_stock);
      }
      if (data.is_auto_delivery !== undefined) {
        handlePlayhubFieldChange('playhubIsAutoDelivery', !!data.is_auto_delivery);
      }
    } catch (err: any) {
      console.error('Failed to load Playhub offer details:', err);
      setPlayhubPropertiesSchema([]);
    } finally {
      setLoadingPlayhubProperties(false);
    }
  };

  const handleLoadPlayhubCategoryProperties = async () => {
    if (editingProductId === null) {
      setError('Save this product first to load Playhub properties.');
      return;
    }

    const formPlayhub = platforms.find((p) => p.platform.toLowerCase() === 'playhub');
    if (!formPlayhub?.playhubCategoryId) {
      setError('Select a Playhub category first.');
      return;
    }

    setLoadingPlayhubProperties(true);
    setError(null);
    try {
      let currentOfferId = formPlayhub.offerId;
      if (!currentOfferId) {
        const res = await fetch('/api/platforms/playhub/auto-list', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            productId: editingProductId,
            playhubCategoryId: Number(formPlayhub.playhubCategoryId),
            playhubGameId: formPlayhub.playhubGameId ? Number(formPlayhub.playhubGameId) : undefined,
            playhubGameProperties: '{}',
            playhubIsAutoDelivery: !!formPlayhub.playhubIsAutoDelivery,
            priceSell: Number(formPlayhub.priceSell || priceSell),
            countSell: Number(formPlayhub.countSell || count || 1),
            title: title,
            description: description,
            publish: false,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to create Playhub draft');
        }

        currentOfferId = data.offerId;

        if (data.product?.platformSellList) {
          setPlatforms(data.product.platformSellList);
          setProducts((prev) => prev.map((product) => (product.id === data.product.id ? data.product : product)));
        }
      }

      if (currentOfferId) {
        await loadPlayhubOfferDetails(currentOfferId);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to load Playhub category properties.');
    } finally {
      setLoadingPlayhubProperties(false);
    }
  };

  const addPlatformRow = () => {
    setPlatforms([...platforms, { platform: '', link: '', isSell: false, countSell: 1, priceSell: priceSell || 0, offerId: '' }]);
  };

  const removePlatformRow = (index: number) => {
    if (platforms.length === 1) return;
    setPlatforms(platforms.filter((_, i) => i !== index));
  };

  const handleRemovePlatformRow = (index: number) => {
    const p = platforms[index];
    const platLower = p.platform.toLowerCase();
    const isPlayhub = platLower === 'playhub';
    const isU7 = platLower === 'u7pay' || platLower === 'u7buy';

    const confirmMessage = isPlayhub || isU7
      ? `Are you sure you want to mark ${p.platform} as inactive (not selling) locally?`
      : `Are you sure you want to remove ${p.platform} from this listing?`;

    const confirmDelete = window.confirm(confirmMessage);
    if (!confirmDelete) return;

    if (isPlayhub || isU7) {
      const updated = [...platforms];
      updated[index] = {
        ...updated[index],
        isSell: false,
        countSell: 0
      };
      setPlatforms(updated);
    } else {
      removePlatformRow(index);
    }
  };

  const handlePublishOfferDirect = async (productId: number, plat: PlatformSell) => {
    if (!plat.offerId) return;
    const platName = plat.platform;
    const isPlayhub = platName.toLowerCase() === 'playhub';
    const isU7 = platName.toLowerCase() === 'u7pay' || platName.toLowerCase() === 'u7buy';

    const confirmPublish = window.confirm(
      isPlayhub || isU7
        ? `Activate ${platName} Offer ID: ${plat.offerId} (set to active on the platform)?`
        : `Mark ${platName} Offer ID: ${plat.offerId} as active (selling) locally?`
    );
    if (!confirmPublish) return;

    try {
      setError(null);
      const product = products.find(p => p.id === productId);
      if (!product) return;

      if (isPlayhub || isU7) {
        const publishParams = new URLSearchParams({
          offerId: plat.offerId,
          platform: plat.platform,
        });
        const publishRes = await fetch(`/api/platforms/update-offer-status?${publishParams.toString()}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status: 'active',
          }),
        });

        const publishData = await publishRes.json();
        if (!publishRes.ok) {
          throw new Error(publishData.error || `Failed to activate ${platName} offer`);
        }
      }

      // Update local database
      const updatedPlatformSellList = (product.platformSellList || []).map(p => {
        if (p.platform.toLowerCase() === platName.toLowerCase()) {
          return { ...p, isSell: true };
        }
        return p;
      });

      const updatedProduct = {
        ...product,
        platformSellList: updatedPlatformSellList,
      };

      const saveRes = await fetch('/api/products', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedProduct),
      });

      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        throw new Error(saveData.error || 'Failed to update product details');
      }

      setProducts(prev => prev.map(p => p.id === productId ? saveData : p));
      setSuccessMsg(
        isPlayhub || isU7
          ? `${platName} Offer ${plat.offerId} activated on platform and locally.`
          : `${platName} Offer ${plat.offerId} marked as active locally.`
      );
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error(err);
      setError(`Failed to activate: ${err.message || 'Error'}`);
    }
  };

  const handleDeleteOfferDirect = async (productId: number, plat: PlatformSell) => {
    if (!plat.offerId) return;
    const platName = plat.platform;
    const isG2G = platName.toLowerCase() === 'g2g';
    const isPlayhub = platName.toLowerCase() === 'playhub';
    const isU7 = platName.toLowerCase() === 'u7pay' || platName.toLowerCase() === 'u7buy';
    const shouldDeactivateLocal = isG2G || isPlayhub || isU7;

    const confirmMessage = isG2G
      ? `Delist ${platName} Offer ID: ${plat.offerId} and set quantity to 0?`
      : (isPlayhub || isU7)
        ? `Deactivate ${platName} Offer ID: ${plat.offerId} (set to inactive on the platform and set quantity to 0)?`
        : `Remove ${platName} Offer ID: ${plat.offerId} from this product locally?`;

    const confirmDelete = window.confirm(confirmMessage);
    if (!confirmDelete) return;

    try {
      setError(null);

      // Update local database only — manage the platform side manually
      const product = products.find(p => p.id === productId);
      if (!product) return;

      if (isG2G) {
        const delistParams = new URLSearchParams({
          offerId: plat.offerId,
          platform: plat.platform,
        });
        const delistRes = await fetch(`/api/platforms/update-offer-status?${delistParams.toString()}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            api_qty: 0,
          }),
        });

        const delistData = await delistRes.json();
        if (!delistRes.ok) {
          throw new Error(delistData.error || 'Failed to delist G2G offer');
        }
      } else if (isPlayhub || isU7) {
        const delistParams = new URLSearchParams({
          offerId: plat.offerId,
          platform: plat.platform,
        });
        const delistRes = await fetch(`/api/platforms/update-offer-status?${delistParams.toString()}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status: 'inactive',
          }),
        });

        const delistData = await delistRes.json();
        if (!delistRes.ok) {
          throw new Error(delistData.error || `Failed to deactivate ${platName} offer`);
        }
      }

      const updatedPlatformSellList = shouldDeactivateLocal
        ? (product.platformSellList || []).map(p =>
          p.platform.toLowerCase() === platName.toLowerCase()
            ? { ...p, isSell: false, countSell: 0 }
            : p
        )
        : (product.platformSellList || []).filter(p => p.platform.toLowerCase() !== platName.toLowerCase());

      const updatedProduct = {
        ...product,
        platformSellList: updatedPlatformSellList,
      };

      const saveRes = await fetch('/api/products', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updatedProduct),
      });

      const saveVal = await saveRes.json();
      if (!saveRes.ok) {
        throw new Error(saveVal.error || 'Failed to update product details');
      }

      setProducts(prev => prev.map(p => p.id === productId ? saveVal : p));
      const successMessage = isG2G
        ? `${platName} Offer ${plat.offerId} delisted and quantity set to 0.`
        : (isPlayhub || isU7)
          ? `${platName} Offer ${plat.offerId} deactivated on platform and set to inactive locally.`
          : `${platName} Offer ${plat.offerId} removed from product locally.`;
      setSuccessMsg(successMessage);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error(err);
      setError(`Failed to update: ${err.message || 'Error'}`);
    }
  };

  // Start Editing Game
  const handleStartEdit = (product: Product) => {
    setEditingProductId(product.id);
    setTitle(product.title);
    setDescription(product.description);
    setPriceSell(product.priceSell);
    setPriceBuy(product.priceBuy);
    setCategoryId(product.categoryId);
    setImages(product.images || (product.image ? [product.image] : []));
    setBuyLink(product.buyLink || '');
    setSellInfo(product.sellInfo || '');
    setIsPublished(product.isPublished !== false);
    setIsCheckAllTime(product.isCheckAllTime === true);
    setIsBuyLinkBroken(product.isBuyLinkBroken === true);
    setIsInProd(product.isInProd === true);
    setIsInProdG2G(product.isInProdG2G === true);
    setIsInProdZ2U(product.isInProdZ2U === true);
    setIsInProdEldorado(product.isInProdEldorado === true);
    setIsInProdPlayhub(product.isInProdPlayhub === true);

    const defaultPlatforms = [
      { platform: 'G2G', link: '', isSell: false, countSell: 0, priceSell: product.priceSell || 0, offerId: '' },
      { platform: 'Z2U', link: '', isSell: false, countSell: 0, priceSell: product.priceSell || 0, offerId: '' },
      { platform: 'Eldorado', link: '', isSell: false, countSell: 0, priceSell: product.priceSell || 0, offerId: '' },
      { platform: 'U7Pay', link: '', isSell: false, countSell: 0, priceSell: product.priceSell || 0, offerId: '' },
      { platform: 'Playhub', link: '', isSell: false, countSell: 0, priceSell: product.priceSell || 0, offerId: '' }
    ];

    const merged = defaultPlatforms.map(def => {
      const existing = (product.platformSellList || []).find(p => p.platform.toLowerCase() === def.platform.toLowerCase());
      return existing ? { ...existing } : def;
    });

    const extra = (product.platformSellList || []).filter(
      p => !defaultPlatforms.some(def => def.platform.toLowerCase() === p.platform.toLowerCase())
    );

    setPlatforms([...merged, ...extra]);
    setCount(product.count !== undefined ? product.count : 1);
    setActiveProductFormTab('info');
    setShowAddForm(true);
    setError(null);

    const playhubPlat = (product.platformSellList || []).find(p => p.platform.toLowerCase() === 'playhub');
    if (playhubPlat?.offerId) {
      loadPlayhubOfferDetails(playhubPlat.offerId);
    } else {
      setPlayhubPropertiesSchema([]);
    }
  };

  // Cancel form
  const handleCancelForm = () => {
    setShowAddForm(false);
    setActiveProductFormTab('info');
    setEditingProductId(null);
    setTitle('');
    setDescription('');
    setPriceSell(0);
    setPriceBuy(0);
    if (categories.length > 0) {
      setCategoryId(categories[0].id);
    }
    setImages([]);
    setBuyLink('');
    setSellInfo('');
    setIsPublished(true);
    setIsCheckAllTime(false);
    setPlayhubPropertiesSchema([]);
    setIsBuyLinkBroken(false);
    setIsInProd(false);
    setIsInProdG2G(false);
    setIsInProdZ2U(false);
    setIsInProdEldorado(false);
    setIsInProdPlayhub(false);
    setPlatforms([
      { platform: 'G2G', link: '', isSell: false, countSell: 0, priceSell: 0, offerId: '' },
      { platform: 'Z2U', link: '', isSell: false, countSell: 0, priceSell: 0, offerId: '' },
      { platform: 'Eldorado', link: '', isSell: false, countSell: 0, priceSell: 0, offerId: '' },
      { platform: 'U7Pay', link: '', isSell: false, countSell: 0, priceSell: 0, offerId: '' },
      { platform: 'Playhub', link: '', isSell: false, countSell: 0, priceSell: 0, offerId: '' }
    ]);
    setCount(1);
    setError(null);
  };

  useEffect(() => {
    const productId = Number(new URLSearchParams(window.location.search).get('openProduct'));
    if (!Number.isFinite(productId)) return;

    const product = products.find((item) => item.id === productId);
    if (!product) return;

    handleStartEdit(product);
    router.replace('/');
  }, [products, router]);
  const triggerDeleteConfirm = (product: Product) => {
    setProductToDelete(product);
    setShowDeleteConfirm(true);
  };

  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    const productId = productToDelete.id;

    try {
      const res = await fetch('/api/products', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: productId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete product');
      }

      setProducts((prev) => prev.filter((p) => p.id !== productId));
      setSuccessMsg('Product listing deleted successfully.');
      setTimeout(() => setSuccessMsg(null), 3000);
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to delete listing.');
    } finally {
      setShowDeleteConfirm(false);
      setProductToDelete(null);
    }
  };

  const handleTriggerDeleteAll = (target: 'all' | number) => {
    setDeleteAllTarget(target);
    setShowDeleteAllModal(true);
  };

  const handleConfirmDeleteAll = async () => {
    setDeletingProducts(true);
    try {
      const payload = deleteAllTarget === 'all'
        ? { deleteAll: true }
        : { categoryId: deleteAllTarget };

      const res = await fetch('/api/products', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete products');

      if (deleteAllTarget === 'all') {
        setProducts([]);
      } else {
        setProducts(prev => prev.filter(p => p.categoryId !== deleteAllTarget));
      }
      setSelectedProductIds(new Set());
      setShowDeleteAllModal(false);
      const targetName = deleteAllTarget === 'all' ? 'All products' : getCategoryName(deleteAllTarget);
      setSuccessMsg(data.message || `${targetName} deleted successfully from data file.`);
      setTimeout(() => setSuccessMsg(null), 3000);
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to delete products.');
    } finally {
      setDeletingProducts(false);
    }
  };

  const handleConfirmDeleteSelected = async () => {
    if (selectedProductIds.size === 0) return;
    const countToDelete = selectedProductIds.size;
    if (!window.confirm(`Are you sure you want to delete ${countToDelete} selected product listing(s) from data.json?`)) {
      return;
    }
    setDeletingProducts(true);
    try {
      const res = await fetch('/api/products', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selectedProductIds) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete selected products');

      setProducts(prev => prev.filter(p => !selectedProductIds.has(p.id)));
      setSelectedProductIds(new Set());
      setSuccessMsg(`${countToDelete} selected product(s) deleted successfully from data file.`);
      setTimeout(() => setSuccessMsg(null), 3000);
      setError(null);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to delete selected products.');
    } finally {
      setDeletingProducts(false);
    }
  };

  // Form submit handler (POST to Add, PUT to Edit)
  const handleGenerateListing = async () => {
    if (!rawListingDetails.trim()) {
      setError('Paste the raw account details first.');
      return;
    }
    setGeneratingListing(true);
    setError(null);
    try {
      const response = await fetch('/api/ai/generate-listing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawDetails: rawListingDetails }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to generate listing.');
      setTitle(data.title);
      setDescription(data.description);
      setActiveProductFormTab('info');
      setSuccessMsg('Title and description generated. Review them before saving.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate listing.');
    } finally {
      setGeneratingListing(false);
    }
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setError('Product title is required.');
      return;
    }
    if (categoryId === 0) {
      setError('Please select a game category. Create one first if none exist.');
      return;
    }

    // Filter out empty platforms if any, or validate
    const validPlatforms = platforms.filter(p => p.platform.trim() !== '');
    if (validPlatforms.length === 0) {
      setError('Please add at least one selling platform.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    const isEdit = editingProductId !== null;
    const payload = {
      id: isEdit ? editingProductId : undefined,
      title,
      description,
      priceSell: Number(priceSell),
      priceBuy: Number(priceBuy),
      categoryId: Number(categoryId),
      count: Number(count),
      platformSellList: validPlatforms.map(p => {
        if (p.platform.toLowerCase() === 'g2g') {
          const selectedAttributes = p.g2gOfferAttributes || [];
          const activeOfferAttributes = selectedAttributes.filter(attr => {
            if (g2gAttributeGroupOptions.length === 0) {
              return attr.attribute_id !== undefined && attr.attribute_id !== null && attr.attribute_id !== '';
            }
            return isSingleGroupActive(attr.attribute_group_id, selectedAttributes);
          });
          return {
            ...p,
            link: p.link ? p.link.trim() : '',
            countSell: Number(p.countSell),
            priceSell: Number(p.priceSell),
            isSell: Boolean(p.isSell),
            g2gOfferAttributes: activeOfferAttributes.length > 0 ? activeOfferAttributes : [],
          };
        }
        return {
          ...p,
          link: p.link ? p.link.trim() : '',
          countSell: Number(p.countSell),
          priceSell: Number(p.priceSell),
          isSell: Boolean(p.isSell)
        };
      }),
      image: images[0] || undefined,
      images: images,
      buyLink: buyLink.trim() || undefined,
      sellInfo: sellInfo.trim() || undefined,
      isPublished,
      isCheckAllTime,
      isBuyLinkBroken,
      isInProd,
      isInProdG2G,
      isInProdZ2U,
      isInProdEldorado,
      isInProdPlayhub
    };

    try {
      const res = await fetch('/api/products', {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Failed to ${isEdit ? 'update' : 'add'} product`);
      }

      if (isEdit) {
        setProducts((prev) => prev.map((p) => p.id === editingProductId ? data : p));
        setSuccessMsg(`Account "${data.title}" updated successfully!`);
      } else {
        setProducts((prev) => [...prev, data]);
        setSuccessMsg(`Account "${data.title}" added successfully!`);
      }

      // Reset Form
      handleCancelForm();

      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Failed to persist product data.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleInProd = async (product: Product) => {
    try {
      const response = await fetch('/api/products', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...product, isInProd: !product.isInProd }),
      });
      const updated = await response.json();
      if (!response.ok) throw new Error(updated.error || 'Failed to update production status');
      setProducts((prev) => prev.map((item) => item.id === updated.id ? updated : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update production status.');
    }
  };

  const handleTogglePlatformInProd = async (product: Product, platform: 'G2G' | 'Z2U' | 'Eldorado' | 'Playhub') => {
    try {
      const fieldName = `isInProd${platform}` as 'isInProdG2G' | 'isInProdZ2U' | 'isInProdEldorado' | 'isInProdPlayhub';
      const updatedValue = !product[fieldName];
      const response = await fetch('/api/products', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...product, [fieldName]: updatedValue }),
      });
      const updated = await response.json();
      if (!response.ok) throw new Error(updated.error || `Failed to update ${platform} production status`);
      setProducts((prev) => prev.map((item) => item.id === updated.id ? updated : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to update ${platform} production status.`);
    }
  };
  // Helper to map category ID to name
  const getCategoryName = (catId: number) => {
    const found = categories.find((c) => c.id === catId);
    return found ? found.name : 'Unknown Game';
  };

  // Filter products
  const filteredProducts = products.filter((product) => {
    const matchesSearch = product.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategoryFilter === 'all' || product.categoryId === Number(selectedCategoryFilter);

    // Stock filter
    const totalStock = (product.platformSellList || []).reduce((acc, p) => acc + (p.countSell || 0), 0);
    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'in_stock' && (product.count !== undefined ? product.count > 0 : totalStock > 0)) ||
      (stockFilter === 'out_of_stock' && (product.count !== undefined ? product.count === 0 : totalStock === 0));

    // Selling filter
    const matchesSelling =
      sellingFilter === 'all' ||
      (sellingFilter === 'selling' && (product.platformSellList || []).some(p => (p.countSell || 0) > 0)) ||
      (sellingFilter === 'not_selling' && !(product.platformSellList || []).some(p => (p.countSell || 0) > 0));

    const matchesBuyLink = buyLinkFilter === 'all' || (buyLinkFilter === 'broken' && product.isBuyLinkBroken === true) || (buyLinkFilter === 'working' && product.isBuyLinkBroken !== true);
    const matchesInProd =
      inProdFilter === 'all' ||
      (inProdFilter === 'in_production' && (
        product.isInProd === true ||
        product.isInProdG2G === true ||
        product.isInProdZ2U === true ||
        product.isInProdEldorado === true ||
        product.isInProdPlayhub === true
      )) ||
      (inProdFilter === 'not_in_production' &&
        product.isInProd !== true &&
        product.isInProdG2G !== true &&
        product.isInProdZ2U !== true &&
        product.isInProdEldorado !== true &&
        product.isInProdPlayhub !== true
      );

    const matchesListed =
      listedFilter === 'all' ||
      (listedFilter === 'has_g2g' && product.isInProdG2G === true) ||
      (listedFilter === 'no_g2g' && product.isInProdG2G !== true) ||
      (listedFilter === 'has_playhub' && product.isInProdPlayhub === true) ||
      (listedFilter === 'no_playhub' && product.isInProdPlayhub !== true) ||
      (listedFilter === 'has_g2g_or_playhub' && (product.isInProdG2G === true || product.isInProdPlayhub === true)) ||
      (listedFilter === 'no_g2g_nor_playhub' && product.isInProdG2G !== true && product.isInProdPlayhub !== true);

    return matchesSearch && matchesCategory && matchesStock && matchesSelling && matchesBuyLink && matchesInProd && matchesListed;
  });

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <div className={`space-y-6 transition-all ${selectedProductIds.size > 0 ? 'pb-40' : ''}`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Products & Accounts
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Monitor and list game account inventories, stock levels, and resale prices.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 self-start sm:self-center">
          <button
            onClick={handleSyncStock}
            disabled={syncingStock}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none"
            title="Fetches all source links (buy links) and updates game counts automatically. Auto-runs in background every 10m."
          >
            {syncingStock ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Syncing Stock...</span>
              </>
            ) : (
              <>
                <span>🔄</span>
                <span>Sync Stock</span>
                <span className="relative flex h-2 w-2 items-center justify-center shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                </span>
              </>
            )}
          </button>

          <button
            onClick={() => {
              setShowPlayhubSyncModal(true);
              setPlayhubSyncFile(null);
              setPlayhubSyncResults([]);
              setPlayhubSyncError(null);
              setPlayhubSyncSuccess(null);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 transition-all cursor-pointer select-none"
            title="Import a Playhub CSV export and match offer IDs to products by title"
          >
            <span>🔗</span>
            <span>Sync Playhub IDs</span>
          </button>

          <button
            onClick={() => {
              if (showAddForm) {
                handleCancelForm();
              } else {
                setActiveProductFormTab('ai');
                setShowAddForm(true);
              }
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 transition-all cursor-pointer"
          >
            <span>➕</span>
            Add New Account
          </button>
        </div>
      </div>

      {/* Playhub ID Sync Modal */}
      {showPlayhubSyncModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-xl border border-violet-100 bg-white shadow-2xl flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">🔗</span>
                <div>
                  <h2 className="text-base font-bold text-slate-800">Sync Playhub Offer IDs</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Upload a Playhub CSV export — offer IDs will be matched to products by title</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPlayhubSyncModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
              {/* File input */}
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">CSV File (Playhub Export)</label>
                <div className="flex items-center gap-3">
                  <label className="flex-1 flex items-center gap-3 cursor-pointer rounded-lg border-2 border-dashed border-violet-200 bg-violet-50/50 px-4 py-3 hover:border-violet-400 hover:bg-violet-50 transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-violet-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                    <span className="text-sm text-slate-600 truncate">{playhubSyncFile ? playhubSyncFile.name : 'Click to select CSV file…'}</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={e => {
                        const f = e.target.files?.[0] || null;
                        setPlayhubSyncFile(f);
                        setPlayhubSyncResults([]);
                        setPlayhubSyncError(null);
                        setPlayhubSyncSuccess(null);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handlePlayhubSyncParse}
                    disabled={!playhubSyncFile || playhubSyncLoading}
                    className="shrink-0 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {playhubSyncLoading ? 'Parsing…' : 'Parse'}
                  </button>
                </div>
              </div>

              {/* Error */}
              {playhubSyncError && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium flex items-start gap-2">
                  <span className="shrink-0">⚠️</span>
                  <span>{playhubSyncError}</span>
                </div>
              )}

              {/* Success */}
              {playhubSyncSuccess && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700 font-semibold">
                  {playhubSyncSuccess}
                </div>
              )}

              {/* Results table */}
              {playhubSyncResults.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Results — {playhubSyncResults.filter(r => r.matched).length} matched / {playhubSyncResults.filter(r => !r.matched).length} unmatched
                    </p>
                    <div className="flex gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
                        {playhubSyncResults.filter(r => r.matched).length} matched
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-600">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-400 inline-block"></span>
                        {playhubSyncResults.filter(r => !r.matched).length} unmatched
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                    <div className="max-h-64 overflow-y-auto">
                      <table className="min-w-full divide-y divide-slate-100 text-xs">
                        <thead className="bg-slate-50 sticky top-0">
                          <tr>
                            <th className="py-2 px-3 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</th>
                            <th className="py-2 px-3 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">CSV Title</th>
                            <th className="py-2 px-3 text-left text-[10px] font-bold text-slate-500 uppercase tracking-wider">Offer ID</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {playhubSyncResults.map((r, i) => (
                            <tr key={i} className={r.matched ? 'bg-emerald-50/40' : 'bg-red-50/30'}>
                              <td className="py-2 px-3 shrink-0">
                                {r.matched
                                  ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">✓ Matched</span>
                                  : <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-600">✗ No match</span>
                                }
                              </td>
                              <td className="py-2 px-3 text-slate-700 max-w-xs">
                                <span className="line-clamp-2">{r.title}</span>
                              </td>
                              <td className="py-2 px-3 font-mono text-violet-700 text-[10px]">{r.offerId}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4 shrink-0 bg-slate-50/70 rounded-b-xl">
              <p className="text-xs text-slate-400">
                {playhubSyncResults.filter(r => r.matched).length > 0
                  ? `${playhubSyncResults.filter(r => r.matched).length} product(s) will be updated`
                  : 'Parse a CSV to preview matches'}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowPlayhubSyncModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePlayhubSyncApply}
                  disabled={playhubSyncApplying || playhubSyncResults.filter(r => r.matched).length === 0}
                  className="rounded-lg bg-violet-600 px-5 py-2 text-sm font-bold text-white hover:bg-violet-500 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {playhubSyncApplying ? 'Applying…' : `Apply ${playhubSyncResults.filter(r => r.matched).length > 0 ? `(${playhubSyncResults.filter(r => r.matched).length})` : ''} Updates`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {error && !showAddForm && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700 font-semibold flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button onClick={() => setError(null)} className="text-red-500 hover:text-red-750 font-bold cursor-pointer">✕</button>
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-700">
          ✅ {successMsg}
        </div>
      )}

      {removedSourceLinks.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-lg font-bold text-slate-800">Buy Link / Source URL Not Working</h2>
              <button
                type="button"
                onClick={() => setRemovedSourceLinks([])}
                className="rounded-md px-2 py-1 text-lg font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                x
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-5 space-y-3">
              {removedSourceLinks.map((item) => (
                <div key={`${item.id}-${item.url}`} className="rounded-lg border border-red-100 bg-red-50 p-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-bold text-slate-800">{item.title}</p>
                      {item.status && (
                        <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-red-600 border border-red-100">
                          HTTP {item.status}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-red-700">{item.reason}</p>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all text-xs font-medium text-slate-600 hover:text-emerald-700 underline"
                    >
                      {item.url}
                    </a>
                    <label className="mt-2 flex w-fit items-center gap-2 rounded-md border border-amber-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={products.find((product) => product.id === item.id)?.isPublished !== false}
                        onChange={(event) => {
                          if (!event.target.checked) {
                            handleMarkSourceNotPublished(item.id);
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      Published
                    </label>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end border-t border-slate-200 px-5 py-4">
              <button
                type="button"
                onClick={() => setRemovedSourceLinks([])}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Form Modal */}
      {showAddForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 w-full max-w-4xl rounded-lg p-6 max-h-[90vh] overflow-y-auto relative flex flex-col justify-between">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-6">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <span>{editingProductId !== null ? '✏️' : '➕'}</span>
                {editingProductId !== null ? 'Edit Game Account Details' : 'List a New Game Account'}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelForm}
                  className="text-slate-400 hover:text-slate-650 font-bold text-lg p-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="flex items-center gap-2 border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveProductFormTab('info')}
                  className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${activeProductFormTab === 'info'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                  Info
                </button>
                <button
                  type="button"
                  onClick={() => setActiveProductFormTab('ai')}
                  className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${activeProductFormTab === 'ai' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                  AI Generate
                </button>                <button
                  type="button"
                  onClick={() => setActiveProductFormTab('platforms')}
                  className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${activeProductFormTab === 'platforms'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                  Selling Platforms
                </button>
                <button
                  type="button"
                  onClick={() => setActiveProductFormTab('auto_list')}
                  className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${activeProductFormTab === 'auto_list'
                    ? 'border-emerald-600 text-emerald-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                >
                  Auto List Product
                </button>
              </div>

              {activeProductFormTab === 'info' && (
                <>
                  {/* Core Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div>
                        <label htmlFor="p-title" className="block text-sm font-medium text-slate-700">
                          Product Title
                        </label>
                        <input
                          type="text"
                          id="p-title"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="e.g. TH14 Max Account"
                          required
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none sm:text-sm"
                        />
                      </div>

                      <div>
                        <label htmlFor="p-desc" className="block text-sm font-medium text-slate-700">
                          Description / Base Details
                        </label>
                        <textarea
                          id="p-desc"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="e.g. Full max base, heroes 80+, local ranking..."
                          rows={14}
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none sm:text-sm"
                        />
                      </div>

                      <div>
                        <label htmlFor="p-cat" className="block text-sm font-medium text-slate-700">
                          Game Category
                        </label>
                        <Select
                          id="p-cat"
                          options={categories.length === 0
                            ? [{ value: 0, label: '⚠️ No categories found - Create one first!' }]
                            : categories.map((c) => ({ value: c.id, label: c.name }))}
                          value={categories.length === 0
                            ? { value: 0, label: '⚠️ No categories found - Create one first!' }
                            : categories.map((c) => ({ value: c.id, label: c.name })).find(opt => opt.value === categoryId) || null}
                          onChange={(val: any) => setCategoryId(val ? val.value : 0)}
                          placeholder="Select Game Category..."
                          styles={customSelectStyles}
                          menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                          className="mt-1"
                        />
                      </div>

                      <div>
                        <label htmlFor="p-buy-link" className="block text-sm font-medium text-slate-700">
                          Buy Link / Source URL
                        </label>
                        <input
                          type="url"
                          id="p-buy-link"
                          value={buyLink}
                          onChange={(e) => setBuyLink(e.target.value)}
                          placeholder="e.g. https://z2u.com/item/bought-listing"
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none sm:text-sm"
                        />
                        <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-600">
                          <input
                            type="checkbox"
                            checked={isPublished}
                            onChange={(e) => setIsPublished(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          Source URL is published and should be checked by Sync Stock
                        </label>                    <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-600">
                          <input
                            type="checkbox"
                            checked={isCheckAllTime}
                            onChange={(e) => setIsCheckAllTime(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          Check this Buy Link every 5 minutes and notify me if it is unavailable
                        </label>
                        <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-red-700">
                          <input
                            type="checkbox"
                            checked={isBuyLinkBroken}
                            onChange={(e) => setIsBuyLinkBroken(e.target.checked)}
                            className="h-4 w-4 rounded border-red-300 text-red-600 focus:ring-red-500"
                          />
                          Buy Link is broken - do not check it again
                        </label>
                        <div className="mt-3 p-3 bg-violet-50/50 rounded-xl border border-violet-100/50 space-y-2">
                          <label className="flex items-center gap-2 text-xs font-bold text-violet-800">
                            <input
                              type="checkbox"
                              checked={isInProd}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setIsInProd(checked);
                                if (checked) {
                                  setIsInProdG2G(true);
                                  setIsInProdZ2U(true);
                                  setIsInProdEldorado(true);
                                  setIsInProdPlayhub(true);
                                }
                              }}
                              className="h-4 w-4 rounded border-violet-300 text-violet-650 focus:ring-violet-500"
                            />
                            Product is in production (General)
                          </label>
                          <div className="grid grid-cols-2 gap-2 pl-6 pt-1 border-t border-violet-100">
                            <label className="flex items-center gap-2 text-xs font-semibold text-violet-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isInProdG2G}
                                onChange={(e) => setIsInProdG2G(e.target.checked)}
                                className="h-3.5 w-3.5 rounded border-violet-300 text-violet-650 focus:ring-violet-500"
                              />
                              In Prod G2G
                            </label>
                            <label className="flex items-center gap-2 text-xs font-semibold text-violet-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isInProdZ2U}
                                onChange={(e) => setIsInProdZ2U(e.target.checked)}
                                className="h-3.5 w-3.5 rounded border-violet-300 text-violet-650 focus:ring-violet-500"
                              />
                              In Prod Z2U
                            </label>
                            <label className="flex items-center gap-2 text-xs font-semibold text-violet-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isInProdEldorado}
                                onChange={(e) => setIsInProdEldorado(e.target.checked)}
                                className="h-3.5 w-3.5 rounded border-violet-300 text-violet-650 focus:ring-violet-500"
                              />
                              In Prod Eldorado
                            </label>
                            <label className="flex items-center gap-2 text-xs font-semibold text-violet-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={isInProdPlayhub}
                                onChange={(e) => setIsInProdPlayhub(e.target.checked)}
                                className="h-3.5 w-3.5 rounded border-violet-300 text-violet-650 focus:ring-violet-500"
                              />
                              In Prod Playhub
                            </label>
                          </div>
                        </div>
                      </div>

                      <div className="hidden">
                        <div>
                          <h3 className="text-sm font-bold text-slate-800">G2G Required Fields</h3>
                          <p className="mt-1 text-xs text-slate-500">
                            Fill these before using List to G2G.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-slate-600">
                              G2G Service / Category
                            </label>
                            <Select
                              options={g2gServiceOptions}
                              value={g2gServiceOptions.find((option) =>
                                option.value === g2gFormPlatform?.g2gServiceId &&
                                option.categoryId === g2gFormPlatform?.g2gCategoryId
                              ) || null}
                              onChange={(option: any) => {
                                handleG2GFieldChange('g2gServiceId', option?.value || '');
                                handleG2GFieldChange('g2gCategoryId', option?.categoryId || '');
                                handleG2GFieldChange('g2gBrandId', '');
                                handleG2GFieldChange('g2gProductId', '');
                                handleG2GFieldChange('g2gAttributeGroupId', '');
                                handleG2GFieldChange('g2gAttributeId', '');
                                handleG2GFieldChange('g2gOfferAttributes', []);
                                setG2GBrandOptions([]);
                                setG2GProductOptions([]);
                                setG2GAttributeOptions([]);
                                setG2GAttributeGroupOptions([]);
                                if (option?.value) loadG2GBrands(option.value);
                              }}
                              placeholder={loadingG2GCatalog ? 'Loading...' : 'Select service/category...'}
                              styles={customSelectStyles}
                              menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                              className="mt-1 text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-slate-600">
                              G2G Brand
                            </label>
                            <Select
                              options={g2gBrandOptions}
                              value={g2gBrandOptions.find((option) => option.value === g2gFormPlatform?.g2gBrandId) || null}
                              onChange={(option: any) => {
                                handleG2GFieldChange('g2gBrandId', option?.value || '');
                                handleG2GFieldChange('g2gProductId', '');
                                handleG2GFieldChange('g2gAttributeGroupId', '');
                                handleG2GFieldChange('g2gAttributeId', '');
                                handleG2GFieldChange('g2gOfferAttributes', []);
                                setG2GProductOptions([]);
                                setG2GAttributeOptions([]);
                                setG2GAttributeGroupOptions([]);
                                if (option?.value && g2gFormPlatform?.g2gServiceId) {
                                  loadG2GProducts(g2gFormPlatform.g2gServiceId, option.value, g2gFormPlatform.g2gCategoryId);
                                }
                              }}
                              placeholder="Select brand..."
                              styles={customSelectStyles}
                              menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                              className="mt-1 text-xs"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-slate-600">
                              G2G Product
                            </label>
                            <Select
                              options={g2gProductOptions}
                              value={g2gProductOptions.find((option) => option.value === g2gFormPlatform?.g2gProductId) || null}
                              onChange={(option: any) => {
                                handleG2GFieldChange('g2gProductId', option?.value || '');
                                handleG2GFieldChange('g2gAttributeGroupId', '');
                                handleG2GFieldChange('g2gAttributeId', '');
                                handleG2GFieldChange('g2gOfferAttributes', []);
                                setG2GAttributeOptions([]);
                                setG2GAttributeGroupOptions([]);
                                if (option?.value) loadG2GAttributes(option.value);
                              }}
                              placeholder="Select product..."
                              styles={customSelectStyles}
                              menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                              className="mt-1 text-xs"
                            />
                          </div>

                          {g2gAttributeGroupOptions
                            .filter((group) => isSingleGroupActive(group.groupId, g2gFormPlatform?.g2gOfferAttributes || []))
                            .map((group) => (
                              <div key={group.groupId}>
                                <label className="block text-xs font-medium text-slate-600">
                                  {group.label.replace('Apex Legends_', '').replace(' (V2)', '')}
                                  {group.isRequired ? ' *' : ''}
                                </label>
                                {group.options && group.options.length > 0 ? (
                                  <Select
                                    options={group.options}
                                    value={group.options.find((option) =>
                                      option.value === g2gFormPlatform?.g2gOfferAttributes?.find((attr) => attr.attribute_group_id === group.groupId)?.attribute_id
                                    ) || null}
                                    onChange={(option: any) => handleG2GOfferAttributeChange(group.groupId, option?.value || '')}
                                    placeholder="Select value..."
                                    styles={customSelectStyles}
                                    menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                                    className="mt-1 text-xs"
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    value={g2gFormPlatform?.g2gOfferAttributes?.find((attr) => attr.attribute_group_id === group.groupId)?.attribute_id || ''}
                                    onChange={(e) => handleG2GOfferAttributeChange(group.groupId, e.target.value)}
                                    placeholder="Enter value..."
                                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                                  />
                                )}
                              </div>
                            ))}

                          <div>
                            <label htmlFor="g2g-delivery-time" className="block text-xs font-medium text-slate-600">
                              G2G Delivery Time (hours)
                            </label>
                            <input
                              id="g2g-delivery-time"
                              type="number"
                              min="1"
                              step="1"
                              value={g2gFormPlatform?.g2gDeliveryTime || '1'}
                              onChange={(e) => handleG2GFieldChange('g2gDeliveryTime', e.target.value)}
                              placeholder="1"
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                            />
                          </div>

                          <div>
                            <label htmlFor="g2g-currency" className="block text-xs font-medium text-slate-600">
                              G2G Currency
                            </label>
                            <input
                              id="g2g-currency"
                              type="text"
                              value={g2gFormPlatform?.g2gCurrency || 'USD'}
                              onChange={(e) => handleG2GFieldChange('g2gCurrency', e.target.value.toUpperCase())}
                              placeholder="USD"
                              maxLength={3}
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 uppercase text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Pricing & Image Upload */}
                    <div className="space-y-4">
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label htmlFor="p-buy" className="block text-sm font-medium text-slate-700">
                            Price Bought ($)
                          </label>
                          <input
                            type="number"
                            id="p-buy"
                            step="any"
                            value={priceBuy || ''}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setPriceBuy(val);
                              setPriceSell(val * 3);
                            }}
                            placeholder="30"
                            min="0"
                            required
                            className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none sm:text-sm"
                          />
                        </div>

                        <div>
                          <label htmlFor="p-sell" className="block text-sm font-medium text-slate-700">
                            Price Sell ($)
                          </label>
                          <input
                            type="number"
                            id="p-sell"
                            step="any"
                            value={priceSell || ''}
                            onChange={(e) => setPriceSell(Number(e.target.value))}
                            placeholder="50"
                            min="0"
                            required
                            className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none sm:text-sm"
                          />
                        </div>

                        <div>
                          <label htmlFor="p-count" className="block text-sm font-medium text-slate-700">
                            Count / Qty
                          </label>
                          <input
                            type="number"
                            id="p-count"
                            value={count || ''}
                            onChange={(e) => setCount(Number(e.target.value))}
                            placeholder="1"
                            min="0"
                            required
                            className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none sm:text-sm"
                          />
                        </div>
                      </div>

                      <div className="rounded-lg bg-slate-50 p-4 border border-slate-200 flex items-center justify-between">
                        <div>
                          <p className="text-xs text-slate-500">Estimated Gross Margin (Total)</p>
                          <p className="text-xl font-bold text-emerald-600">
                            ${Math.max(0, Number(((priceSell - priceBuy) * count).toFixed(2)))}
                          </p>
                        </div>
                        <span className="text-xs font-semibold px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-150 rounded-lg">
                          {priceSell > 0 ? Math.round(((priceSell - priceBuy) / priceSell) * 100) : 0}% ROI
                        </span>
                      </div>

                      {/* Upload Image Section (Supports multiple images: drag-and-drop / select / paste) */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <label className="block text-sm font-medium text-slate-700">
                            Product Images / Screenshots
                          </label>
                          <button
                            type="button"
                            onClick={() => document.getElementById('cover-upload-input')?.click()}
                            disabled={uploadingImage}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                          >
                            {uploadingImage ? 'Uploading...' : 'Upload Images'}
                          </button>
                        </div>

                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageUpload}
                          className="hidden"
                          id="cover-upload-input"
                        />

                        {images.length > 0 ? (
                          <div className="space-y-3">
                            <div
                              onDragOver={handleDragOver}
                              onDrop={handleDrop}
                              className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-2 bg-slate-100/50 border border-slate-200 rounded-lg min-h-[120px]"
                            >
                              {images.map((path, idx) => (
                                <div key={idx} className="relative aspect-square w-full rounded-lg overflow-hidden border border-slate-250 bg-slate-100 group/thumb">
                                  <img src={path} alt={`Upload preview ${idx + 1}`} className="w-full h-full object-cover" />
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setImages(prev => prev.filter((_, i) => i !== idx));
                                    }}
                                    className="absolute top-1.5 right-1.5 bg-red-650 hover:bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center font-bold shadow-sm transition-colors cursor-pointer"
                                    title="Remove Image"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ))}

                              {/* Trailing dashed square to add more files */}
                              <div
                                onClick={() => document.getElementById('cover-upload-input')?.click()}
                                className="relative aspect-square w-full border-2 border-slate-300 border-dashed rounded-lg cursor-pointer bg-slate-50 hover:bg-emerald-50/20 hover:border-emerald-500 transition-all flex flex-col items-center justify-center text-center p-2 group"
                              >
                                {uploadingImage ? (
                                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent"></div>
                                ) : (
                                  <>
                                    <span className="text-xl mb-0.5 group-hover:scale-110 transition-transform">➕</span>
                                    <span className="text-xs font-semibold text-slate-600">Add More</span>
                                    <span className="text-[9px] text-slate-400 mt-0.5">Drag or Paste</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div
                            onDragOver={handleDragOver}
                            onDrop={handleDrop}
                            onClick={() => document.getElementById('cover-upload-input')?.click()}
                            className="mt-1 flex flex-col justify-center items-center h-48 w-full border-2 border-slate-300 border-dashed rounded-lg cursor-pointer bg-slate-50 hover:bg-emerald-50/20 hover:border-emerald-500 transition-all relative overflow-hidden group"
                          >
                            <div className="flex flex-col items-center justify-center w-full h-full py-6 px-4 cursor-pointer select-none">
                              {uploadingImage ? (
                                <>
                                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent mb-2"></div>
                                  <p className="text-sm font-semibold text-emerald-600 animate-pulse">Uploading images...</p>
                                </>
                              ) : (
                                <>
                                  <span className="text-3xl mb-2 group-hover:scale-110 transition-transform">📷</span>
                                  <p className="text-sm font-semibold text-slate-700">
                                    Click or drag images here to upload
                                  </p>
                                  <p className="text-xs text-slate-400 mt-1">
                                    or press <kbd className="px-1.5 py-0.5 bg-slate-200 rounded text-slate-600 text-[10px] font-mono font-bold">Ctrl + V</kbd> to paste screenshot
                                  </p>
                                  <p className="text-[10px] text-slate-400 mt-2">
                                    PNG, JPG, GIF up to 5MB (multiple allowed)
                                  </p>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Account Sell Info Details Area */}
                      <div className="pt-2">
                        <label htmlFor="p-sell-info" className="block text-sm font-medium text-slate-700">
                          Info Accounts Sell (Credentials / instructions)
                        </label>
                        <textarea
                          id="p-sell-info"
                          value={sellInfo}
                          onChange={(e) => setSellInfo(e.target.value)}
                          placeholder="e.g. Username: ..., Password: ..., Email: ..., recovery info..."
                          rows={5}
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none sm:text-sm font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activeProductFormTab === 'ai' && (
                <div className="space-y-4">
                  <textarea value={rawListingDetails} onChange={(event) => setRawListingDetails(event.target.value)} rows={16} placeholder="Paste raw marketplace account details here..." className="block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none" />
                  <button type="button" onClick={handleGenerateListing} disabled={generatingListing} className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-50">
                    {generatingListing ? 'Generating...' : 'Generate Title & Description'}
                  </button>
                </div>
              )}
              {activeProductFormTab === 'platforms' && (
                <>
                  {/* Platform Sell List Section */}
                  <div className="border-t border-slate-200 pt-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-slate-800">
                        📱 Selling Platforms & Stock Listing
                      </h3>
                      <button
                        type="button"
                        onClick={addPlatformRow}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:text-emerald-500 transition-colors cursor-pointer"
                      >
                        ➕ Add Listing Platform
                      </button>
                    </div>

                    <div className="space-y-4">
                      {platforms.map((p, index) => (
                        <div
                          key={index}
                          className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 rounded-lg bg-slate-50 border border-slate-200 items-end"
                        >
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-600">Platform Name</label>
                            <Select
                              options={[
                                { value: 'G2G', label: 'G2G' },
                                { value: 'PlayerAuctions', label: 'PlayerAuctions' },
                                { value: 'FunPay', label: 'FunPay' },
                                { value: 'Eldorado', label: 'Eldorado' },
                                { value: 'Z2U', label: 'Z2U' },
                                { value: 'U7Pay', label: 'U7Pay' },
                                { value: 'Playhub', label: 'Playhub' }
                              ]}
                              value={p.platform ? { value: p.platform, label: p.platform } : null}
                              onChange={(val: any) => handlePlatformChange(index, 'platform', val ? val.value : '')}
                              placeholder="Select..."
                              menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                              styles={{
                                ...customSelectStyles,
                                control: (base, state) => ({
                                  ...base,
                                  backgroundColor: 'white',
                                  borderColor: state.isFocused ? '#059669' : '#cbd5e1',
                                  borderRadius: '0.5rem',
                                  boxShadow: 'none',
                                  borderWidth: '1px',
                                  '&:hover': {
                                    borderColor: state.isFocused ? '#059669' : '#94a3b8',
                                  },
                                  minHeight: '32px',
                                  fontSize: '0.75rem',
                                }),
                                valueContainer: (base) => ({
                                  ...base,
                                  padding: '0 8px',
                                }),
                                dropdownIndicator: (base) => ({
                                  ...base,
                                  padding: '2px',
                                }),
                                option: (base, state) => ({
                                  ...base,
                                  backgroundColor: state.isSelected
                                    ? '#059669'
                                    : state.isFocused
                                      ? '#ecfdf5'
                                      : 'white',
                                  color: state.isSelected ? 'white' : '#1e293b',
                                  fontSize: '0.75rem',
                                  padding: '6px 10px',
                                  cursor: 'pointer',
                                })
                              }}
                              className="mt-1 text-left"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-600">Listing Link</label>
                            <input
                              type="url"
                              value={p.link}
                              onChange={(e) => handlePlatformChange(index, 'link', e.target.value)}
                              placeholder="https://z2u.com/item/123"
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-600">Offer ID</label>
                            <input
                              type="text"
                              value={p.offerId || ''}
                              onChange={(e) => handlePlatformChange(index, 'offerId', e.target.value)}
                              placeholder="G165034163..."
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-600">Price Sell ($)</label>
                            <input
                              type="number"
                              step="any"
                              value={p.priceSell}
                              onChange={(e) => handlePlatformChange(index, 'priceSell', Number(e.target.value))}
                              min="0"
                              required
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                            />
                          </div>

                          <div className="sm:col-span-1">
                            <label className="block text-xs font-medium text-slate-600">Count Sell</label>
                            <input
                              type="number"
                              value={p.countSell}
                              onChange={(e) => handlePlatformChange(index, 'countSell', Number(e.target.value))}
                              min="0"
                              required
                              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-600">Status</label>
                            <button
                              type="button"
                              onClick={() => handlePlatformChange(index, 'isSell', !p.isSell)}
                              className={`mt-1 flex h-8 w-full items-center justify-between rounded-lg border px-2 text-xs font-semibold transition-colors ${p.isSell
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                : 'border-slate-300 bg-white text-slate-500'
                                }`}
                              aria-pressed={p.isSell}
                            >
                              <span>{p.isSell ? 'On' : 'Off'}</span>
                              <span
                                className={`relative inline-flex h-4 w-8 rounded-full transition-colors ${p.isSell ? 'bg-emerald-500' : 'bg-slate-300'
                                  }`}
                              >
                                <span
                                  className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${p.isSell ? 'translate-x-4' : 'translate-x-0.5'
                                    }`}
                                />
                              </span>
                            </button>
                          </div>

                          <div className="sm:col-span-1 flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => handleRemovePlatformRow(index)}
                              disabled={platforms.length === 1}
                              className="w-full text-red-650 hover:text-red-500 hover:bg-red-50 rounded-lg py-1.5 text-xs transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>

                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeProductFormTab === 'auto_list' && (
                <div className="space-y-6">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-800">G2G Auto List Product</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Select the G2G catalog values, then list this saved product on G2G.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleListCurrentProductToG2G}
                        disabled={autoListingG2G || editingProductId === null}
                        title={editingProductId === null ? 'Save this product first, then list it to G2G' : 'List this product to G2G'}
                        className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-750 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        {autoListingG2G ? 'Listing...' : 'List to G2G'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-600">G2G Service / Category</label>
                        <Select
                          options={g2gServiceOptions}
                          value={g2gServiceOptions.find((option) =>
                            option.value === g2gFormPlatform?.g2gServiceId &&
                            option.categoryId === g2gFormPlatform?.g2gCategoryId
                          ) || null}
                          onChange={(option: any) => {
                            handleG2GFieldChange('g2gServiceId', option?.value || '');
                            handleG2GFieldChange('g2gCategoryId', option?.categoryId || '');
                            handleG2GFieldChange('g2gBrandId', '');
                            handleG2GFieldChange('g2gProductId', '');
                            handleG2GFieldChange('g2gAttributeGroupId', '');
                            handleG2GFieldChange('g2gAttributeId', '');
                            handleG2GFieldChange('g2gOfferAttributes', []);
                            setG2GBrandOptions([]);
                            setG2GProductOptions([]);
                            setG2GAttributeOptions([]);
                            setG2GAttributeGroupOptions([]);
                            if (option?.value) loadG2GBrands(option.value);
                          }}
                          placeholder={loadingG2GCatalog ? 'Loading...' : 'Select service/category...'}
                          styles={customSelectStyles}
                          menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                          className="mt-1 text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600">G2G Brand</label>
                        <Select
                          options={g2gBrandOptions}
                          value={g2gBrandOptions.find((option) => option.value === g2gFormPlatform?.g2gBrandId) || null}
                          onChange={(option: any) => {
                            handleG2GFieldChange('g2gBrandId', option?.value || '');
                            handleG2GFieldChange('g2gProductId', '');
                            handleG2GFieldChange('g2gAttributeGroupId', '');
                            handleG2GFieldChange('g2gAttributeId', '');
                            handleG2GFieldChange('g2gOfferAttributes', []);
                            setG2GProductOptions([]);
                            setG2GAttributeOptions([]);
                            setG2GAttributeGroupOptions([]);
                            if (option?.value && g2gFormPlatform?.g2gServiceId) {
                              loadG2GProducts(g2gFormPlatform.g2gServiceId, option.value, g2gFormPlatform.g2gCategoryId);
                            }
                          }}
                          placeholder="Select brand..."
                          styles={customSelectStyles}
                          menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                          className="mt-1 text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600">G2G Product</label>
                        <Select
                          options={g2gProductOptions}
                          value={g2gProductOptions.find((option) => option.value === g2gFormPlatform?.g2gProductId) || null}
                          onChange={(option: any) => {
                            handleG2GFieldChange('g2gProductId', option?.value || '');
                            handleG2GFieldChange('g2gAttributeGroupId', '');
                            handleG2GFieldChange('g2gAttributeId', '');
                            handleG2GFieldChange('g2gOfferAttributes', []);
                            setG2GAttributeOptions([]);
                            setG2GAttributeGroupOptions([]);
                            if (option?.value) loadG2GAttributes(option.value);
                          }}
                          placeholder="Select product..."
                          styles={customSelectStyles}
                          menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                          className="mt-1 text-xs"
                        />
                      </div>

                      {g2gAttributeGroupOptions
                        .filter((group) => isSingleGroupActive(group.groupId, g2gFormPlatform?.g2gOfferAttributes || []))
                        .map((group) => (
                          <div key={group.groupId}>
                            <label className="block text-xs font-medium text-slate-600">
                              {group.label.replace('Apex Legends_', '').replace(' (V2)', '')}
                              {group.isRequired ? ' *' : ''}
                            </label>
                            {group.options && group.options.length > 0 ? (
                              <Select
                                options={group.options}
                                value={group.options.find((option) =>
                                  option.value === g2gFormPlatform?.g2gOfferAttributes?.find((attr) => attr.attribute_group_id === group.groupId)?.attribute_id
                                ) || null}
                                onChange={(option: any) => handleG2GOfferAttributeChange(group.groupId, option?.value || '')}
                                placeholder="Select value..."
                                styles={customSelectStyles}
                                menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                                className="mt-1 text-xs"
                              />
                            ) : (
                              <input
                                type="text"
                                value={g2gFormPlatform?.g2gOfferAttributes?.find((attr) => attr.attribute_group_id === group.groupId)?.attribute_id || ''}
                                onChange={(e) => handleG2GOfferAttributeChange(group.groupId, e.target.value)}
                                placeholder="Enter value..."
                                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                              />
                            )}
                          </div>
                        ))}

                      <div>
                        <label htmlFor="g2g-delivery-time-tab" className="block text-xs font-medium text-slate-600">G2G Delivery Time (hours)</label>
                        <input
                          id="g2g-delivery-time-tab"
                          type="number"
                          min="1"
                          step="1"
                          value={g2gFormPlatform?.g2gDeliveryTime || '1'}
                          onChange={(e) => handleG2GFieldChange('g2gDeliveryTime', e.target.value)}
                          placeholder="1"
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                        />
                      </div>

                      <div>
                        <label htmlFor="g2g-currency-tab" className="block text-xs font-medium text-slate-600">G2G Currency</label>
                        <input
                          id="g2g-currency-tab"
                          type="text"
                          value={g2gFormPlatform?.g2gCurrency || 'USD'}
                          onChange={(e) => handleG2GFieldChange('g2gCurrency', e.target.value.toUpperCase())}
                          placeholder="USD"
                          maxLength={3}
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 uppercase text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-800">U7Pay Auto List Product</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Use U7Buy Game Service fields from get_spu_detail, then list this saved product on U7Pay.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleListCurrentProductToU7Pay}
                        disabled={autoListingU7Pay || editingProductId === null}
                        title={editingProductId === null ? 'Save this product first, then list it to U7Pay' : 'List this product to U7Pay'}
                        className="inline-flex items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        {autoListingU7Pay ? 'Listing...' : 'List to U7Pay'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="u7-spu-id" className="block text-xs font-medium text-slate-600">U7 SPU ID *</label>
                        <Select
                          inputId="u7-spu-id"
                          options={u7SpuOptions}
                          value={u7SpuOptions.find((option) => option.value === u7FormPlatform?.u7SpuId) || null}
                          onChange={(option: any) => {
                            handleU7FieldChange('u7SpuId', option?.value || '');
                            handleU7FieldChange('u7EntityId', option?.entityId || '');
                            handleU7FieldChange('u7BusinessId', option?.businessId || '');
                            handleU7FieldChange('u7DeliveryType', '');
                            handleU7FieldChange('u7PlatId', '');
                            handleU7FieldChange('u7RegionId', '');
                            handleU7FieldChange('u7ServerId', '');
                            handleU7FieldChange('u7SpuAttrList', []);
                            setU7DeliveryOptions([]);
                            setU7PlatformOptions([]);
                            setU7RegionOptions([]);
                            setU7ServerOptions([]);
                            setU7AttributeGroupOptions([]);
                            if (option?.value && option?.entityId && option?.businessId) {
                              loadU7SpuDetail(option.value, option.entityId, option.businessId);
                            }
                          }}
                          placeholder={loadingU7Catalog ? 'Loading SPUs...' : 'Select U7 SPU...'}
                          styles={customSelectStyles}
                          menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                          className="mt-1 text-xs"
                        />
                      </div>

                      <div>
                        <label htmlFor="u7-entity-id" className="block text-xs font-medium text-slate-600">U7 Entity/Game ID *</label>
                        <input
                          id="u7-entity-id"
                          type="text"
                          value={u7FormPlatform?.u7EntityId || ''}
                          onChange={(e) => handleU7FieldChange('u7EntityId', e.target.value)}
                          placeholder="Game/Brand ID"
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                        />
                      </div>

                      <div>
                        <label htmlFor="u7-business-id" className="block text-xs font-medium text-slate-600">U7 Business ID *</label>
                        <input
                          id="u7-business-id"
                          type="text"
                          value={u7FormPlatform?.u7BusinessId || ''}
                          onChange={(e) => handleU7FieldChange('u7BusinessId', e.target.value)}
                          placeholder="Accounts business ID"
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                        />
                      </div>

                      <div>
                        <label htmlFor="u7-delivery-type" className="block text-xs font-medium text-slate-600">U7 Delivery Type ID *</label>
                        <Select
                          inputId="u7-delivery-type"
                          options={u7DeliveryOptions}
                          value={u7DeliveryOptions.find((option) => option.value === u7FormPlatform?.u7DeliveryType) || null}
                          onChange={(option: any) => handleU7FieldChange('u7DeliveryType', option?.value || '')}
                          placeholder="Select delivery type..."
                          styles={customSelectStyles}
                          menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                          className="mt-1 text-xs"
                        />
                      </div>

                      <div>
                        <label htmlFor="u7-delivery-time" className="block text-xs font-medium text-slate-600">U7 Delivery Time (minutes)</label>
                        <input
                          id="u7-delivery-time"
                          type="number"
                          min="10"
                          step="10"
                          value={u7FormPlatform?.u7DeliveryTime || '300'}
                          onChange={(e) => handleU7FieldChange('u7DeliveryTime', e.target.value)}
                          placeholder="300"
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                        />
                      </div>

                      <div>
                        <label htmlFor="u7-plat-id" className="block text-xs font-medium text-slate-600">U7 Platform ID</label>
                        <Select
                          inputId="u7-plat-id"
                          options={u7PlatformOptions}
                          value={u7PlatformOptions.find((option) => option.value === u7FormPlatform?.u7PlatId) || null}
                          onChange={(option: any) => handleU7FieldChange('u7PlatId', option?.value || '')}
                          placeholder="Select platform..."
                          styles={customSelectStyles}
                          menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                          className="mt-1 text-xs"
                        />
                      </div>

                      <div>
                        <label htmlFor="u7-region-id" className="block text-xs font-medium text-slate-600">U7 Region ID</label>
                        <Select
                          inputId="u7-region-id"
                          options={u7RegionOptions}
                          value={u7RegionOptions.find((option) => option.value === u7FormPlatform?.u7RegionId) || null}
                          onChange={(option: any) => handleU7FieldChange('u7RegionId', option?.value || '')}
                          placeholder="Select region..."
                          styles={customSelectStyles}
                          menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                          className="mt-1 text-xs"
                        />
                      </div>

                      <div>
                        <label htmlFor="u7-server-id" className="block text-xs font-medium text-slate-600">U7 Server ID</label>
                        <Select
                          inputId="u7-server-id"
                          options={u7ServerOptions}
                          value={u7ServerOptions.find((option) => option.value === u7FormPlatform?.u7ServerId) || null}
                          onChange={(option: any) => handleU7FieldChange('u7ServerId', option?.value || '')}
                          placeholder="Select server..."
                          styles={customSelectStyles}
                          menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                          className="mt-1 text-xs"
                        />
                      </div>

                      {u7AttributeGroupOptions.map((group) => (
                        <div key={group.groupId}>
                          <label className="block text-xs font-medium text-slate-600">{group.label}</label>
                          <Select
                            options={group.options}
                            value={group.options.find((option) =>
                              option.value === u7FormPlatform?.u7SpuAttrList?.find((attr) => attr.spuAttributeIdA === group.groupId)?.spuAttributeIdB
                            ) || null}
                            onChange={(option: any) => {
                              const existing = u7FormPlatform?.u7SpuAttrList || [];
                              const next = existing.filter((attr) => attr.spuAttributeIdA !== group.groupId);
                              if (option?.value) {
                                next.push({ spuAttributeIdA: group.groupId, spuAttributeIdB: option.value });
                              }
                              handleU7FieldChange('u7SpuAttrList', next);
                            }}
                            placeholder="Select value..."
                            styles={customSelectStyles}
                            menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                            className="mt-1 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Playhub Box */}
                  <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-800">Playhub Auto List Product</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Select the game and category, then list this saved product on Playhub.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleListCurrentProductToPlayhub}
                        disabled={autoListingPlayhub || editingProductId === null}
                        title={editingProductId === null ? 'Save this product first, then list it to Playhub' : 'List this product to Playhub'}
                        className="inline-flex items-center justify-center rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        {autoListingPlayhub ? 'Listing...' : 'List to Playhub'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="playhub-game-select" className="block text-xs font-medium text-slate-600">Playhub Game *</label>
                        <Select
                          inputId="playhub-game-select"
                          options={playhubGames.map((game) => ({
                            value: String(game.id),
                            label: game.title,
                          }))}
                          value={
                            playhubFormPlatform?.playhubGameId
                              ? {
                                value: String(playhubFormPlatform.playhubGameId),
                                label: playhubGames.find((g) => g.id === playhubFormPlatform.playhubGameId)?.title || String(playhubFormPlatform.playhubGameId),
                              }
                              : null
                          }
                          onChange={(option: any) => {
                            handlePlayhubFieldChange('playhubGameId', option ? Number(option.value) : undefined);
                            handlePlayhubFieldChange('playhubCategoryId', undefined);
                          }}
                          placeholder={loadingPlayhubCatalog ? 'Loading games...' : 'Select Playhub Game...'}
                          styles={customSelectStyles}
                          menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                          className="mt-1 text-xs"
                        />
                      </div>

                      <div>
                        <label htmlFor="playhub-category-select" className="block text-xs font-medium text-slate-600">Playhub Category *</label>
                        <div className="flex gap-2 items-center mt-1">
                          <div className="flex-1">
                            <Select
                              inputId="playhub-category-select"
                              options={
                                playhubFormPlatform?.playhubGameId
                                  ? (playhubGames.find((g) => g.id === playhubFormPlatform.playhubGameId)?.categories || []).map((cat: any) => ({
                                    value: String(cat.id),
                                    label: cat.title,
                                  }))
                                  : []
                              }
                              value={
                                playhubFormPlatform?.playhubCategoryId
                                  ? {
                                    value: String(playhubFormPlatform.playhubCategoryId),
                                    label:
                                      (playhubGames.find((g) => g.id === playhubFormPlatform.playhubGameId)?.categories || []).find((c: any) => c.id === playhubFormPlatform.playhubCategoryId)?.title ||
                                      String(playhubFormPlatform.playhubCategoryId),
                                  }
                                  : null
                              }
                              isDisabled={!playhubFormPlatform?.playhubGameId}
                              onChange={(option: any) => {
                                handlePlayhubFieldChange('playhubCategoryId', option ? Number(option.value) : undefined);
                                setPlayhubPropertiesSchema([]);
                              }}
                              placeholder="Select Playhub Category..."
                              styles={customSelectStyles}
                              menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                              className="text-xs"
                            />
                          </div>
                          {playhubFormPlatform?.playhubCategoryId && (
                            <button
                              type="button"
                              onClick={handleLoadPlayhubCategoryProperties}
                              disabled={loadingPlayhubProperties}
                              className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 hover:text-indigo-850 font-bold border border-indigo-200 rounded-lg text-xs transition-all flex items-center gap-1.5 shrink-0 select-none cursor-pointer"
                              title="Fetch available game properties fields from Playhub"
                            >
                              {loadingPlayhubProperties ? (
                                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-700 border-t-transparent" />
                              ) : (
                                <span>⚡</span>
                              )}
                              <span>Properties</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Dynamic Playhub Game Properties Fields */}
                      {playhubPropertiesSchema.length > 0 && (
                        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
                          <h4 className="md:col-span-2 text-xs font-bold text-slate-700 uppercase tracking-wider select-none border-b border-slate-200 pb-1">
                            Game Properties Selection
                          </h4>
                          {playhubPropertiesSchema.map((prop: any) => {
                            let currentProperties: Record<string, any> = {};
                            try {
                              currentProperties = JSON.parse(playhubFormPlatform?.playhubGameProperties || '{}');
                            } catch { }

                            const currentValue = currentProperties[prop.alias];

                            if (prop.type === 'select') {
                              const options = (prop.values || []).map((v: any) => ({
                                value: String(v.id),
                                label: v.title,
                              }));
                              const selectedVal = options.find((opt: any) => opt.value === String(currentValue || '')) || null;

                              return (
                                <div key={prop.id}>
                                  <label className="block text-xs font-medium text-slate-600">
                                    {prop.title} {prop.is_required && '*'}
                                  </label>
                                  <Select
                                    options={options}
                                    value={selectedVal}
                                    onChange={(option: any) => {
                                      const updated = {
                                        ...currentProperties,
                                        [prop.alias]: option ? option.value : undefined,
                                      };
                                      handlePlayhubFieldChange('playhubGameProperties', JSON.stringify(updated));
                                    }}
                                    placeholder={`Select ${prop.title}...`}
                                    styles={customSelectStyles}
                                    menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                                    className="mt-1 text-xs"
                                  />
                                </div>
                              );
                            } else {
                              const isNumber = prop.type === 'int' || prop.type === 'number';
                              return (
                                <div key={prop.id}>
                                  <label className="block text-xs font-medium text-slate-600">
                                    {prop.title} {prop.is_required && '*'}
                                  </label>
                                  <input
                                    type={isNumber ? 'number' : 'text'}
                                    value={currentValue !== undefined && currentValue !== null ? String(currentValue) : ''}
                                    onChange={(e) => {
                                      const valStr = e.target.value;
                                      const updated = {
                                        ...currentProperties,
                                        [prop.alias]: valStr === '' ? undefined : (isNumber ? Number(valStr) : valStr),
                                      };
                                      handlePlayhubFieldChange('playhubGameProperties', JSON.stringify(updated));
                                    }}
                                    placeholder={`Enter ${prop.title}...`}
                                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs"
                                  />
                                </div>
                              );
                            }
                          })}
                        </div>
                      )}

                      <div className="md:col-span-2">
                        <label htmlFor="playhub-properties-input" className="block text-xs font-medium text-slate-600">Game Properties (JSON Format)</label>
                        <textarea
                          id="playhub-properties-input"
                          rows={3}
                          value={playhubFormPlatform?.playhubGameProperties || '{}'}
                          onChange={(e) => handlePlayhubFieldChange('playhubGameProperties', e.target.value)}
                          placeholder='{ "server": "Stormrage", "level": 80 }'
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none text-xs font-mono"
                        />
                      </div>

                      <div className="md:col-span-2 flex items-center gap-2">
                        <input
                          id="playhub-autodelivery-check"
                          type="checkbox"
                          checked={!!playhubFormPlatform?.playhubIsAutoDelivery}
                          onChange={(e) => handlePlayhubFieldChange('playhubIsAutoDelivery', e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <label htmlFor="playhub-autodelivery-check" className="text-xs font-medium text-slate-600 cursor-pointer select-none">
                          Support Automatic Delivery
                        </label>
                      </div>
                    </div>
                  </div>

                  {editingProductId === null && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm font-semibold text-amber-800">
                      Save the product first before listing it on G2G, U7Pay, or Playhub.
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-655 font-semibold">
                  ⚠️ {error}
                </div>
              )}

              {/* Form Actions */}
              {activeProductFormTab === 'info' && (
                <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={handleCancelForm}
                    className="rounded-lg border border-slate-350 px-4 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    {submitting ? 'Saving Updates...' : (editingProductId !== null ? 'Save Changes' : 'Publish Product')}
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Catalog Search & Filtering Toolbar */}
      <div className="flex flex-col gap-4 bg-white p-4 rounded-lg border border-slate-200">
        <div className="flex gap-2">
          <div className="flex-1">
            <input
              type="text"
              placeholder="🔍 Search products by title or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none sm:text-sm"
            />
          </div>
          <button
            onClick={handleResetFilters}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg text-slate-650 hover:text-slate-800 text-sm font-bold flex items-center gap-1.5 transition-colors cursor-pointer select-none shrink-0"
            title="Reset all filters"
          >
            🧹 Reset
          </button>

          <button
            type="button"
            onClick={() => handleTriggerDeleteAll(selectedCategoryFilter === 'all' ? 'all' : Number(selectedCategoryFilter))}
            disabled={deletingProducts || (selectedCategoryFilter === 'all' ? products.length === 0 : products.filter(p => p.categoryId === Number(selectedCategoryFilter)).length === 0)}
            className="px-4 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed border border-red-700 rounded-lg text-white text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer select-none shrink-0 shadow-sm"
            title={
              selectedCategoryFilter === 'all'
                ? `Delete all ${products.length} game products from data.json`
                : `Delete all products in "${getCategoryName(Number(selectedCategoryFilter))}" from data.json`
            }
          >
            <span>🗑️</span>
            <span>
              {selectedCategoryFilter === 'all'
                ? `Delete All Products (${products.length})`
                : `Delete All (${getCategoryName(Number(selectedCategoryFilter))})`}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3 w-full">
          <div>
            <Select
              options={[
                { value: 'all', label: '📂 All Categories' },
                ...categories.map((c) => ({ value: c.id, label: c.name }))
              ]}
              value={[
                { value: 'all', label: '📂 All Categories' },
                ...categories.map((c) => ({ value: c.id, label: c.name }))
              ].find(opt => opt.value === selectedCategoryFilter) || null}
              onChange={(val: any) => setSelectedCategoryFilter(val ? val.value : 'all')}
              styles={customSelectStyles}
              placeholder="📂 Select Category..."
              className="text-left font-medium"
            />
          </div>

          <div>
            <Select
              options={[
                { value: 'all', label: '📦 All Stock Levels' },
                { value: 'in_stock', label: '🟢 In Stock' },
                { value: 'out_of_stock', label: '🔴 Out of Stock' }
              ]}
              value={[
                { value: 'all', label: '📦 All Stock Levels' },
                { value: 'in_stock', label: '🟢 In Stock' },
                { value: 'out_of_stock', label: '🔴 Out of Stock' }
              ].find(opt => opt.value === stockFilter) || null}
              onChange={(val: any) => setStockFilter(val ? val.value : 'all')}
              styles={customSelectStyles}
              placeholder="📦 Select Stock Level..."
              className="text-left font-medium"
            />
          </div>

          <div>
            <Select
              options={[
                { value: 'all', label: '🔔 All Selling Statuses' },
                { value: 'selling', label: '⚡ Selling' },
                { value: 'not_selling', label: '💤 Not Selling' }
              ]}
              value={[
                { value: 'all', label: '🔔 All Selling Statuses' },
                { value: 'selling', label: '⚡ Selling' },
                { value: 'not_selling', label: '💤 Not Selling' }
              ].find(opt => opt.value === sellingFilter) || null}
              onChange={(val: any) => setSellingFilter(val ? val.value : 'all')}
              styles={customSelectStyles}
              placeholder="🔔 Select Selling Status..."
              className="text-left font-medium"
            />
          </div>

          <div className="w-full">
            <Select
              options={[{ value: 'all', label: 'All Buy Links' }, { value: 'working', label: 'Working Buy Links' }, { value: 'broken', label: 'Broken Buy Links' }]}
              value={[{ value: 'all', label: 'All Buy Links' }, { value: 'working', label: 'Working Buy Links' }, { value: 'broken', label: 'Broken Buy Links' }].find(opt => opt.value === buyLinkFilter) || null}
              onChange={(val: any) => setBuyLinkFilter(val ? val.value as 'all' | 'working' | 'broken' : 'all')}
              styles={customSelectStyles}
              className="text-left font-medium"
            />
          </div>
          <div className="w-full">
            <Select
              options={[{ value: 'all', label: 'All Production Statuses' }, { value: 'in_production', label: 'In Production' }, { value: 'not_in_production', label: 'Not In Production' }]}
              value={[{ value: 'all', label: 'All Production Statuses' }, { value: 'in_production', label: 'In Production' }, { value: 'not_in_production', label: 'Not In Production' }].find(opt => opt.value === inProdFilter) || null}
              onChange={(val: any) => setInProdFilter(val ? val.value as 'all' | 'in_production' | 'not_in_production' : 'all')}
              styles={customSelectStyles}
              className="text-left font-medium"
            />
          </div>
          <div className="w-full">
            <Select
              options={[
                { value: 'all', label: '🌐 All Listed Statuses' },
                { value: 'has_g2g', label: '🎮 G2G In Production' },
                { value: 'no_g2g', label: '💤 G2G Not In Production' },
                { value: 'has_playhub', label: '🎮 Playhub In Production' },
                { value: 'no_playhub', label: '💤 Playhub Not In Production' },
                { value: 'has_g2g_or_playhub', label: '🎮 G2G or Playhub In Production' },
                { value: 'no_g2g_nor_playhub', label: '💤 Neither G2G nor Playhub In Production' }
              ]}
              value={[
                { value: 'all', label: '🌐 All Listed Statuses' },
                { value: 'has_g2g', label: '🎮 G2G In Production' },
                { value: 'no_g2g', label: '💤 G2G Not In Production' },
                { value: 'has_playhub', label: '🎮 Playhub In Production' },
                { value: 'no_playhub', label: '💤 Playhub Not In Production' },
                { value: 'has_g2g_or_playhub', label: '🎮 G2G or Playhub In Production' },
                { value: 'no_g2g_nor_playhub', label: '💤 Neither G2G nor Playhub In Production' }
              ].find(opt => opt.value === listedFilter) || null}
              onChange={(val: any) => setListedFilter(val ? val.value as any : 'all')}
              styles={customSelectStyles}
              placeholder="🌐 Listed Status..."
              className="text-left font-medium"
            />
          </div>
        </div>
      </div>
      {/* Products Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent"></div>
          <p className="text-slate-500 text-sm">Loading catalog items...</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-slate-200 rounded-lg bg-white">
          <span className="text-4xl">🔎</span>
          <p className="mt-3 text-base font-semibold text-slate-700">No products found</p>
          <p className="text-sm text-slate-400 mt-1">Try resetting search filters or list a new account.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {paginatedProducts.map((product) => {
              // Calculate totals
              const totalStock = (product.platformSellList || []).reduce((acc, p) => acc + (p.countSell || 0), 0);
              const profit = product.priceSell - product.priceBuy;

              // Find first active sell link
              const activePlat = (product.platformSellList || []).find(p => p.isSell && p.link) || (product.platformSellList || []).find(p => p.link);
              const sellLink = activePlat ? activePlat.link : null;


              const isSelected = selectedProductIds.has(product.id);
              return (
                <div
                  key={product.id}
                  className={`flex flex-col justify-between rounded-lg border bg-white hover:shadow-sm transition-all duration-200 group relative p-5 space-y-4 ${isSelected
                    ? 'border-violet-400 shadow-md shadow-violet-100 ring-2 ring-violet-300/40'
                    : 'border-slate-200/70 hover:border-emerald-500'
                    }`}
                >
                  {/* Header Row: Category Badge & Stock Status */}
                  <div className="flex justify-between items-center gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {/* Broken link warning status circle */}
                      {product.isBuyLinkBroken && (
                        <div className="relative flex h-2.5 w-2.5 items-center justify-center cursor-help group/tooltip shrink-0">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-600"></span>
                          <div className="hidden group-hover/tooltip:block absolute left-5 top-1/2 -translate-y-1/2 bg-slate-900 text-white text-[10px] py-0.5 px-2 rounded-lg whitespace-nowrap z-30 font-semibold border border-slate-700">
                            ⚠️ Listing Link Broken (404)
                          </div>
                        </div>
                      )}
                      <span className="inline-flex items-center rounded-lg bg-slate-50 border border-slate-150 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500 truncate select-none">
                        {getCategoryName(product.categoryId)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold uppercase tracking-wider select-none ${(product.count !== undefined ? product.count : totalStock) > 0 ? 'text-emerald-600' : 'text-red-500'
                        }`}>
                        {(product.count !== undefined ? product.count : totalStock) > 0 ? `Qty: ${product.count !== undefined ? product.count : totalStock} (Listed: x${totalStock})` : 'Out of Stock'}
                      </span>
                    </div>
                  </div>

                  {/* Title & Description Block */}
                  <div className="space-y-1">
                    <h3 className="text-base font-extrabold text-slate-800 group-hover:text-emerald-600 transition-colors line-clamp-1">
                      {product.title}
                    </h3>
                    {product.isPublished === false && (
                      <span className="inline-flex w-fit rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700">
                        Source not published
                      </span>
                    )}
                    {product.isCheckAllTime === true && (
                      <span className="inline-flex w-fit rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-700">
                        5 min buy-link check
                      </span>
                    )}
                    <p className="text-xs text-slate-450 line-clamp-2 min-h-8 leading-relaxed">
                      {product.description || 'No description provided.'}
                    </p>
                  </div>

                  {/* Simple & Modern Pricing Dashboard */}
                  <div className="flex items-center justify-between py-2 border-t border-b border-slate-100 text-xs select-none">
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">Buy:</span>
                      <span className="font-semibold text-slate-650 flex items-center gap-0.5">
                        ${product.priceBuy}
                        {product.buyLink && (
                          <a
                            href={product.buyLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-600 hover:text-emerald-500 underline text-[10px] font-bold"
                            title="View source listing"
                          >
                            ↗
                          </a>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-400">Sell:</span>
                      <span className="font-bold text-slate-800">${product.priceSell}</span>
                    </div>
                    <div className="flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-100/50">
                      <span className="text-[10px] font-extrabold text-emerald-700">+${profit}</span>
                    </div>
                  </div>

                  {/* Simple Horizontal Markets List */}
                  <div className="space-y-1.5">
                    <span className="block text-[9px] uppercase font-bold text-slate-400 tracking-wider select-none">Market Listings</span>
                    {!product.platformSellList || product.platformSellList.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No platforms configured</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {(product.platformSellList || []).map((plat, idx) => {
                          const isG2G = plat.platform.toLowerCase() === 'g2g';
                          const hasOfferId = !!plat.offerId;

                          return (
                            <div key={idx} className="inline-flex items-center gap-1">
                              <a
                                href={plat.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50/20 hover:border-emerald-500/30 transition-all text-slate-600 hover:text-emerald-700 font-medium cursor-pointer"
                              >
                                <span className={`w-1 h-1 rounded-full ${plat.isSell ? 'bg-emerald-500' : 'bg-amber-400'
                                  }`}></span>
                                <span>{plat.platform}</span>
                                <span className="text-[9px] text-slate-400">x{plat.countSell} @ ${plat.priceSell}</span>
                              </a>
                              {(isG2G || plat.platform.toLowerCase() === 'playhub' || plat.platform.toLowerCase() === 'u7pay' || plat.platform.toLowerCase() === 'u7buy') && hasOfferId && (
                                <div className="flex gap-0.5">
                                  {(plat.platform.toLowerCase() === 'playhub' || plat.platform.toLowerCase() === 'u7pay' || plat.platform.toLowerCase() === 'u7buy') && (
                                    <button
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        handlePublishOfferDirect(product.id, plat);
                                      }}
                                      title={`Publish ${plat.platform} Offer ${plat.offerId}`}
                                      className="w-5 h-5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-650 flex items-center justify-center border border-emerald-200 text-[10px] cursor-pointer font-bold transition-colors"
                                    >
                                      🚀
                                    </button>
                                  )}
                                  <button
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      handleDeleteOfferDirect(product.id, plat);
                                    }}
                                    title={`${isG2G ? 'Delist' : 'Deactivate'} ${plat.platform} Offer ${plat.offerId}`}
                                    className="w-5 h-5 rounded-md bg-red-50 hover:bg-red-100 text-red-650 flex items-center justify-center border border-red-200 text-[10px] cursor-pointer font-bold transition-colors"
                                  >
                                    🗑️
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Platform In-Production Toggles */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2.5 pb-1.5 border-t border-slate-100/50">
                    <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider select-none w-full mb-0.5">Production Status</span>

                    {/* G2G Switch */}
                    <label className="flex items-center gap-1.5 cursor-pointer group">
                      <div className="relative">
                        <input
                          type="checkbox"
                          checked={product.isInProdG2G === true}
                          onChange={() => handleTogglePlatformInProd(product, 'G2G')}
                          className="sr-only"
                        />
                        <div className={`w-8 h-4 rounded-full transition-colors duration-200 ${product.isInProdG2G ? 'bg-violet-600' : 'bg-slate-200'
                          }`}></div>
                        <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform duration-200 shadow-sm ${product.isInProdG2G ? 'transform translate-x-4' : ''
                          }`}></div>
                      </div>
                      <span className="text-[10px] font-extrabold text-slate-500 group-hover:text-slate-700 transition-colors">G2G</span>
                    </label>

                    {/* Z2U Switch */}
                    <label className="flex items-center gap-1.5 cursor-pointer group">
                      <div className="relative">
                        <input
                          type="checkbox"
                          checked={product.isInProdZ2U === true}
                          onChange={() => handleTogglePlatformInProd(product, 'Z2U')}
                          className="sr-only"
                        />
                        <div className={`w-8 h-4 rounded-full transition-colors duration-200 ${product.isInProdZ2U ? 'bg-violet-600' : 'bg-slate-200'
                          }`}></div>
                        <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform duration-200 shadow-sm ${product.isInProdZ2U ? 'transform translate-x-4' : ''
                          }`}></div>
                      </div>
                      <span className="text-[10px] font-extrabold text-slate-500 group-hover:text-slate-700 transition-colors">Z2U</span>
                    </label>

                    {/* Eldorado Switch */}
                    <label className="flex items-center gap-1.5 cursor-pointer group">
                      <div className="relative">
                        <input
                          type="checkbox"
                          checked={product.isInProdEldorado === true}
                          onChange={() => handleTogglePlatformInProd(product, 'Eldorado')}
                          className="sr-only"
                        />
                        <div className={`w-8 h-4 rounded-full transition-colors duration-200 ${product.isInProdEldorado ? 'bg-violet-600' : 'bg-slate-200'
                          }`}></div>
                        <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform duration-200 shadow-sm ${product.isInProdEldorado ? 'transform translate-x-4' : ''
                          }`}></div>
                      </div>
                      <span className="text-[10px] font-extrabold text-slate-500 group-hover:text-slate-700 transition-colors">ELD</span>
                    </label>

                    {/* Playhub Switch */}
                    <label className="flex items-center gap-1.5 cursor-pointer group">
                      <div className="relative">
                        <input
                          type="checkbox"
                          checked={product.isInProdPlayhub === true}
                          onChange={() => handleTogglePlatformInProd(product, 'Playhub')}
                          className="sr-only"
                        />
                        <div className={`w-8 h-4 rounded-full transition-colors duration-200 ${product.isInProdPlayhub ? 'bg-violet-600' : 'bg-slate-200'
                          }`}></div>
                        <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform duration-200 shadow-sm ${product.isInProdPlayhub ? 'transform translate-x-4' : ''
                          }`}></div>
                      </div>
                      <span className="text-[10px] font-extrabold text-slate-500 group-hover:text-slate-700 transition-colors">PH</span>
                    </label>
                  </div>

                  {/* Card footer: Action Buttons */}
                  <div className="flex items-center justify-between gap-1.5 pt-2.5 border-t border-slate-50">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleProductSelection(product.id);
                        }}
                        title="Select for Excel generation"
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs rounded-lg border font-bold transition-all cursor-pointer select-none ${
                          isSelected
                            ? 'bg-violet-50 border-violet-200 text-violet-750 hover:bg-violet-100'
                            : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => {}} // handled by button onClick
                          className="h-4 w-4 rounded border-slate-350 text-violet-650 focus:ring-violet-500 pointer-events-none accent-violet-650"
                        />
                        <span>Select</span>
                      </button>

                      {/* Copy Title Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigator.clipboard.writeText(product.title);
                          (window as any).showToast('Title copied to clipboard!');
                        }}
                        title="Copy Title"
                        className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-violet-50 hover:text-violet-600 border border-slate-200/80 flex items-center justify-center text-slate-550 transition-colors cursor-pointer font-bold text-xs"
                      >
                        T
                      </button>

                      {/* Copy Description Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigator.clipboard.writeText(product.description || '');
                          (window as any).showToast('Description copied to clipboard!');
                        }}
                        title="Copy Description"
                        className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-violet-50 hover:text-violet-600 border border-slate-200/80 flex items-center justify-center text-slate-550 transition-colors cursor-pointer font-bold text-xs"
                      >
                        D
                      </button>

                      {/* Copy Price Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigator.clipboard.writeText(String(product.priceSell));
                          (window as any).showToast('Price copied to clipboard!');
                        }}
                        title="Copy Price"
                        className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-violet-50 hover:text-violet-600 border border-slate-200/80 flex items-center justify-center text-slate-550 transition-colors cursor-pointer font-bold text-xs"
                      >
                        P
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {product.sellInfo && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard.writeText(product.sellInfo || '');
                            (window as any).showToast('Credentials copied to clipboard!');
                          }}
                          title="Copy Sell Credentials"
                          className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-600 border border-slate-200/80 flex items-center justify-center text-slate-500 transition-colors cursor-pointer font-bold text-[10px]"
                        >
                          🔑
                        </button>
                      )}
                      {((product.images && product.images.length > 0) || product.image) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedGalleryProduct(product);
                          }}
                          title="View Gallery"
                          className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-600 border border-slate-200/80 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartEdit(product);
                        }}
                        title="Edit Account"
                        className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-slate-100 hover:text-slate-800 border border-slate-200/80 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerDeleteConfirm(product);
                        }}
                        title="Delete Account"
                        className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-red-50 hover:text-red-650 border border-slate-200/80 flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200 bg-white px-4 py-3 sm:px-6 rounded-lg gap-4 shadow-sm select-none">
              <div className="text-xs text-slate-500">
                Showing <span className="font-semibold text-slate-700">{Math.min(filteredProducts.length, (currentPage - 1) * itemsPerPage + 1)}</span> to{' '}
                <span className="font-semibold text-slate-700">{Math.min(filteredProducts.length, currentPage * itemsPerPage)}</span> of{' '}
                <span className="font-semibold text-slate-700">{filteredProducts.length}</span> accounts
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-350 px-3 py-1.5 text-xs font-semibold text-slate-650 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  ◀ Prev
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${currentPage === page
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-350 text-slate-650 hover:bg-slate-50'
                      }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-350 px-3 py-1.5 text-xs font-semibold text-slate-650 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  Next ▶
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== Fixed Bottom Excel Generation Panel ===== */}
      {selectedProductIds.size > 0 && (
        <div
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-violet-200 bg-white/95 backdrop-blur-md shadow-2xl shadow-violet-100/80"
          style={{ boxShadow: '0 -8px 32px rgba(124, 58, 237, 0.12)' }}
        >
          <div className="max-w-7xl mx-auto px-4 py-4">
            {/* Panel Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-violet-600 text-white text-sm font-bold">
                  {selectedProductIds.size}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Generate Excel from Template</h3>
                  <p className="text-xs text-slate-500">{selectedProductIds.size} product{selectedProductIds.size > 1 ? 's' : ''} selected — Upload a template and let DeepSeek fill it</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProductIds(new Set())}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold transition-colors cursor-pointer px-2 py-1 rounded-lg hover:bg-slate-100"
                title="Clear selection"
              >
                ✕ Clear
              </button>
            </div>

            {/* G2G Upload & Bulk Delete button row */}
            <div className="mb-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenG2GBulkModal}
                className="inline-flex items-center gap-2 rounded-lg bg-orange-500 hover:bg-orange-400 px-4 py-2 text-sm font-bold text-white transition-all cursor-pointer shadow-md shadow-orange-200 select-none"
                title="Bulk-list selected products on G2G using AI auto-fill"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                🚀 Upload to G2G
              </button>

              <button
                type="button"
                onClick={handleConfirmDeleteSelected}
                disabled={deletingProducts}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-sm font-bold text-white transition-all cursor-pointer shadow-md shadow-red-200 select-none"
                title={`Delete ${selectedProductIds.size} selected products from data.json`}
              >
                <span>🗑️</span>
                <span>Delete Selected ({selectedProductIds.size})</span>
              </button>
            </div>

            {/* Panel Body */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              {/* Template Upload */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">📎 Excel Template (.xlsx)</label>
                <label
                  htmlFor="excel-template-upload"
                  className={`flex items-center gap-2 w-full cursor-pointer rounded-lg border-2 border-dashed px-3 py-2 text-xs font-medium transition-all ${excelTemplate
                    ? 'border-violet-400 bg-violet-50 text-violet-700'
                    : 'border-slate-300 bg-slate-50 text-slate-500 hover:border-violet-400 hover:bg-violet-50/50 hover:text-violet-600'
                    }`}
                >
                  <span className="text-base">{excelTemplate ? '✅' : '📂'}</span>
                  <span className="truncate">
                    {excelTemplate ? excelTemplate.name : 'Click to upload template'}
                  </span>
                  <input
                    id="excel-template-upload"
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setExcelTemplate(f);
                      setExcelError(null);
                    }}
                  />
                </label>
              </div>

              {/* Conditions File Upload (Optional) */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">📋 Conditions Excel (Optional)</label>
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="excel-conditions-upload"
                    className={`flex items-center gap-2 flex-1 cursor-pointer rounded-lg border-2 border-dashed px-3 py-2 text-xs font-medium transition-all ${excelConditions
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                      : 'border-slate-300 bg-slate-50 text-slate-500 hover:border-emerald-400 hover:bg-emerald-50/50 hover:text-emerald-600'
                      }`}
                  >
                    <span className="text-base">{excelConditions ? '✅' : '📂'}</span>
                    <span className="truncate">
                      {excelConditions ? excelConditions.name : 'Upload conditions'}
                    </span>
                    <input
                      id="excel-conditions-upload"
                      type="file"
                      accept=".xlsx,.xls"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        setExcelConditions(f);
                        setExcelError(null);
                      }}
                    />
                  </label>
                  {excelConditions && (
                    <button
                      type="button"
                      onClick={() => setExcelConditions(null)}
                      className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-100 transition-all cursor-pointer text-xs font-bold"
                      title="Clear conditions file"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Game Name Select */}
              <div>
                <label htmlFor="excel-game-name" className="block text-xs font-semibold text-slate-600 mb-1">🎮 Game Name</label>
                <select
                  id="excel-game-name"
                  value={excelGameName}
                  onChange={(e) => setExcelGameName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 focus:outline-none cursor-pointer"
                >
                  <option value="">-- Select game --</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>{cat.name}</option>
                  ))}
                </select>
              </div>

              {/* Additional Info Textarea */}
              <div className="md:col-span-1">
                <label htmlFor="excel-extra-info" className="block text-xs font-semibold text-slate-600 mb-1">💬 Extra Instructions for AI</label>
                <textarea
                  id="excel-extra-info"
                  value={excelAdditionalInfo}
                  onChange={(e) => setExcelAdditionalInfo(e.target.value)}
                  rows={2}
                  placeholder="e.g. Include accounts with rank Diamond+, price range $20-50, add 'Unranked' type..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-violet-500 focus:ring-1 focus:ring-violet-500 focus:outline-none resize-none"
                />
              </div>

              {/* Generate Button */}
              <div className="flex flex-col gap-2">
                {excelError && (
                  <p className="text-[10px] text-red-600 font-semibold">⚠️ {excelError}</p>
                )}
                <button
                  type="button"
                  onClick={handleGenerateExcel}
                  disabled={generatingExcel || !excelTemplate}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-bold text-white transition-all cursor-pointer shadow-md shadow-violet-200"
                >
                  {generatingExcel ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <span>🤖</span>
                      <span>Generate Excel</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ===== G2G Bulk Upload Modal ===== */}
      {showG2GBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl rounded-2xl border border-orange-100 bg-white shadow-2xl flex flex-col max-h-[92vh]">

            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-orange-500 flex items-center justify-center text-white font-bold text-base">🚀</div>
                <div>
                  <h2 className="text-base font-bold text-slate-800">Bulk Upload to G2G</h2>
                  <p className="text-xs text-slate-500">{selectedProductIds.size} product{selectedProductIds.size > 1 ? 's' : ''} selected — Select game, product type, and list on G2G</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {/* AI Auto-fill button */}
                <button
                  type="button"
                  onClick={handleG2GBulkAutoFill}
                  disabled={g2gBulkAutoFilling || g2gBulkLoadingBrands || g2gBulkBrands.length === 0 || g2gBulkSubmitting || !g2gBulkG2GProductId}
                  className="inline-flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed px-3 py-2 text-xs font-bold text-white transition-all cursor-pointer shadow-sm"
                  title="Let DeepSeek AI suggest attributes (Server, Rank, etc.) for each product"
                >
                  {g2gBulkAutoFilling ? (
                    <><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" /><span>Auto-filling...</span></>
                  ) : (
                    <><span>🤖</span><span>Auto-fill with AI</span></>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowG2GBulkModal(false)}
                  className="rounded-lg p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">

              {/* Errors */}
              {g2gBulkError && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-sm text-red-700 font-medium flex gap-2">
                  <span>⚠️</span><span>{g2gBulkError}</span>
                </div>
              )}

              {/* Global Brand & Product controls at the top */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">💼 G2G Service</label>
                  <Select
                    options={g2gBulkServices.map(s => ({ value: s.id, label: s.name }))}
                    value={g2gBulkServices.map(s => ({ value: s.id, label: s.name })).find(opt => opt.value === g2gBulkAccountsServiceId) || null}
                    onChange={(opt: any) => handleG2GBulkServiceChange(opt ? opt.value : '')}
                    isDisabled={g2gBulkLoadingServices || g2gBulkSubmitting}
                    isLoading={g2gBulkLoadingServices}
                    placeholder={g2gBulkLoadingServices ? 'Loading services...' : '-- Select Service --'}
                    isClearable
                    styles={g2gSelectStyles}
                    menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">🎮 Game / Brand</label>
                  <div>
                    <Select
                      options={g2gBulkBrands.map(b => ({ value: b.id, label: b.name }))}
                      value={g2gBulkBrands.map(b => ({ value: b.id, label: b.name })).find(opt => opt.value === g2gBulkBrandId) || null}
                      onChange={(opt: any) => {
                        handleG2GBulkBrandChange(opt ? opt.value : '', opt ? opt.label : '');
                      }}
                      isDisabled={g2gBulkLoadingBrands || g2gBulkSubmitting}
                      isLoading={g2gBulkLoadingBrands}
                      placeholder={g2gBulkLoadingBrands ? 'Loading brands...' : '-- Select Game --'}
                      isClearable
                      styles={g2gSelectStyles}
                      menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">📦 G2G Product Type</label>
                  <div>
                    <Select
                      options={g2gBulkG2GProducts.map(p => ({ value: p.id, label: p.name }))}
                      value={g2gBulkG2GProducts.map(p => ({ value: p.id, label: p.name })).find(opt => opt.value === g2gBulkG2GProductId) || null}
                      onChange={(opt: any) => handleG2GBulkProductChange(opt ? opt.value : '')}
                      isDisabled={!g2gBulkBrandId || g2gBulkLoadingProducts || g2gBulkSubmitting}
                      isLoading={g2gBulkLoadingProducts}
                      placeholder={
                        g2gBulkLoadingProducts
                          ? 'Loading products...'
                          : g2gBulkG2GProducts.length === 0
                            ? '-- No product type found --'
                            : '-- Select Product Type --'
                      }
                      isClearable
                      styles={g2gSelectStyles}
                      menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                    />
                  </div>
                </div>
              </div>

              {/* Loading Attributes indicator */}
              {g2gBulkLoadingAttrs && (
                <div className="flex items-center gap-2 text-xs text-slate-500 font-medium py-2">
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
                  Loading dynamic game attributes...
                </div>
              )}

              {/* Product rows */}
              <div className="space-y-3">
                {Array.from(selectedProductIds).map((productId) => {
                  const prod = products.find(p => p.id === productId);
                  if (!prod) return null;
                  const cfg = g2gBulkConfigs[productId] || defaultBulkConfig();
                  return (
                    <div key={productId} className={`rounded-xl border p-4 transition-colors ${cfg.status === 'success' ? 'border-emerald-200 bg-emerald-50/40' :
                      cfg.status === 'error' ? 'border-red-200 bg-red-50/30' :
                        'border-slate-200 bg-white'
                      }`}>
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">

                          {/* Thumbnail + title */}
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className="w-10 h-10 rounded-lg bg-slate-100 shrink-0 overflow-hidden border border-slate-200 flex items-center justify-center">
                              {(prod.images?.[0] || prod.image) ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={prod.images?.[0] || prod.image} alt={prod.title} className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-slate-300 text-sm">🎮</span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-800 truncate">{prod.title}</p>
                              <p className="text-xs text-slate-400">${prod.priceSell} &bull; {prod.count ?? 0} in stock</p>
                            </div>
                          </div>

                          {/* Status/AI fill info */}
                          <div className="flex items-center gap-2 shrink-0">
                            {cfg.aiLoading && (
                              <span className="inline-flex items-center gap-1.5 text-xs text-violet-600 font-semibold bg-violet-50 px-2 py-1 rounded-lg">
                                <span className="h-3 w-3 animate-spin rounded-full border-2 border-violet-600 border-t-transparent" />
                                AI suggesting...
                              </span>
                            )}
                            {cfg.status === 'success' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-700 shrink-0">
                                ✓ {cfg.statusMessage}
                              </span>
                            )}
                            {cfg.status === 'error' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-bold text-red-600 shrink-0 max-w-[200px] truncate" title={cfg.statusMessage}>
                                ✗ {cfg.statusMessage}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Dynamic Attribute Dropdowns */}
                        {g2gBulkAttrGroups.length > 0 ? (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 bg-slate-50/60 p-3 rounded-lg border border-slate-100">
                            {g2gBulkAttrGroups
                              .filter(group => isG2GBulkGroupActive(group.groupId, g2gBulkAttrGroups, cfg?.attributeSelections || {}))
                              .map(group => {
                                const val = cfg.attributeSelections?.[group.groupId] || '';
                                return (
                                  <div key={group.groupId} className="flex flex-col">
                                    <label className="text-[10px] font-bold text-slate-450 uppercase mb-1 truncate" title={group.groupName}>
                                      {group.groupName}
                                    </label>
                                    {group.options && group.options.length > 0 ? (
                                      <Select
                                        options={group.options.map(opt => ({ value: opt.id, label: opt.name }))}
                                        value={group.options.map(opt => ({ value: opt.id, label: opt.name })).find(opt => opt.value === val) || null}
                                        onChange={(opt: any) => {
                                          setG2GBulkConfigs(prev => ({
                                            ...prev,
                                            [productId]: {
                                              ...prev[productId],
                                              attributeSelections: {
                                                ...prev[productId].attributeSelections,
                                                [group.groupId]: opt ? opt.value : ''
                                              }
                                            }
                                          }));
                                        }}
                                        isDisabled={g2gBulkSubmitting || cfg.aiLoading}
                                        placeholder={`-- Select ${group.groupName} --`}
                                        isClearable
                                        styles={g2gSelectStyles}
                                        menuPortalTarget={typeof window !== 'undefined' ? document.body : undefined}
                                      />
                                    ) : (
                                      <input
                                        type="text"
                                        value={val}
                                        onChange={(e) => {
                                          const textVal = e.target.value;
                                          setG2GBulkConfigs(prev => ({
                                            ...prev,
                                            [productId]: {
                                              ...prev[productId],
                                              attributeSelections: {
                                                ...prev[productId].attributeSelections,
                                                [group.groupId]: textVal
                                              }
                                            }
                                          }));
                                        }}
                                        disabled={g2gBulkSubmitting || cfg.aiLoading}
                                        placeholder={`Enter ${group.groupName}...`}
                                        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-900 placeholder-slate-400 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 focus:outline-none text-xs h-[32px]"
                                      />
                                    )}
                                  </div>
                                );
                              })}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400 italic">Select a Game &amp; Product Type above to customize attributes.</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4 shrink-0 bg-slate-50/70 rounded-b-2xl">
              <p className="text-xs text-slate-400">
                {Array.from(selectedProductIds).filter(id => g2gBulkConfigs[id]?.status === 'success').length} / {selectedProductIds.size} products listed successfully
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowG2GBulkModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleG2GBulkSubmit}
                  disabled={g2gBulkSubmitting || g2gBulkAutoFilling || !g2gBulkG2GProductId}
                  className="inline-flex items-center gap-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2 text-sm font-bold text-white transition-all cursor-pointer"
                >
                  {g2gBulkSubmitting ? (
                    <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" /><span>Listing...</span></>
                  ) : (
                    <><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg><span>List All on G2G</span></>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal */}
      {showDeleteConfirm && productToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white border border-slate-200 w-full max-w-md rounded-lg p-6 flex flex-col justify-between">
            <div className="flex items-start gap-3">
              <span className="text-2xl">⚠️</span>
              <div>
                <h3 className="text-lg font-bold text-slate-800">Delete Product Listing</h3>
                <p className="text-sm text-slate-500 mt-2">
                  Are you sure you want to delete <strong className="text-slate-700 font-semibold">"{productToDelete.title}"</strong>?
                  This action is permanent and cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setProductToDelete(null);
                }}
                className="rounded-lg border border-slate-350 px-4 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-700 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-650 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 transition-all cursor-pointer"
              >
                Delete Listing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal for Delete All / Delete Category Products */}
      {showDeleteAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
          <div className="bg-white border border-red-200 w-full max-w-md rounded-xl p-6 shadow-2xl flex flex-col justify-between">
            <div className="flex items-start gap-3">
              <span className="text-3xl">⚠️</span>
              <div>
                <h3 className="text-lg font-extrabold text-red-650">
                  {deleteAllTarget === 'all'
                    ? 'Delete All Products'
                    : `Delete All "${getCategoryName(deleteAllTarget)}" Products`}
                </h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Are you sure you want to permanently delete{' '}
                  <strong className="text-red-700 font-bold">
                    {deleteAllTarget === 'all'
                      ? `ALL ${products.length} product listing(s)`
                      : `all ${products.filter(p => p.categoryId === deleteAllTarget).length} product listing(s) for ${getCategoryName(deleteAllTarget)}`}
                  </strong>{' '}
                  from the data file (<code className="bg-slate-100 px-1 py-0.5 rounded text-xs font-mono text-slate-800">data/data.json</code>)?
                </p>
                <p className="text-xs text-red-500 font-semibold mt-2">
                  ⚠️ This operation cannot be undone!
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowDeleteAllModal(false)}
                disabled={deletingProducts}
                className="rounded-lg border border-slate-350 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAll}
                disabled={deletingProducts}
                className="rounded-lg bg-red-650 px-5 py-2 text-sm font-bold text-white hover:bg-red-500 disabled:opacity-50 transition-all cursor-pointer shadow-md shadow-red-200 flex items-center gap-2"
              >
                {deletingProducts ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <span>🗑️</span>
                    <span>Confirm Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Premium Lightbox Gallery Modal */}
      {selectedGalleryProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4"
          onClick={() => setSelectedGalleryProduct(null)}
        >
          <div
            className="bg-slate-950 border border-slate-800 w-full max-w-3xl rounded-lg overflow-hidden flex flex-col justify-between relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex justify-between items-center px-4 py-3 border-b border-slate-900 bg-slate-900/90 select-none">
              <h3 className="text-sm font-bold text-slate-200 truncate pr-8">
                📷 {selectedGalleryProduct.title} - Screenshot Gallery
              </h3>
              <button
                type="button"
                onClick={() => setSelectedGalleryProduct(null)}
                className="text-slate-400 hover:text-white text-lg font-bold transition-colors cursor-pointer w-6 h-6 flex items-center justify-center rounded-full hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            {/* Main Image View */}
            <div className="relative flex-1 flex items-center justify-center min-h-[350px] max-h-[500px] p-4 select-none">
              {(() => {
                const prodImages = selectedGalleryProduct.images || (selectedGalleryProduct.image ? [selectedGalleryProduct.image] : []);
                const currentImg = prodImages[activeImageIndex];
                if (!currentImg) return <p className="text-slate-500 text-sm">No images uploaded.</p>;

                return (
                  <>
                    <img
                      src={currentImg}
                      alt={`Gallery view ${activeImageIndex + 1}`}
                      className="max-w-full max-h-[460px] object-contain rounded-lg border border-slate-850 shadow-lg"
                    />

                    {/* Navigation arrows */}
                    {prodImages.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveImageIndex((prev) => (prev === 0 ? prodImages.length - 1 : prev - 1))}
                          className="absolute left-4 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-850 text-white flex items-center justify-center text-xs font-bold transition-colors shadow cursor-pointer hover:border-emerald-500"
                        >
                          ◀
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveImageIndex((prev) => (prev === prodImages.length - 1 ? 0 : prev + 1))}
                          className="absolute right-4 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-850 text-white flex items-center justify-center text-xs font-bold transition-colors shadow cursor-pointer hover:border-emerald-500"
                        >
                          ▶
                        </button>
                      </>
                    )}

                    {/* Counter */}
                    <div className="absolute bottom-6 bg-slate-900/95 border border-slate-850 px-3 py-1 rounded-lg text-xs font-semibold text-slate-300 shadow">
                      {activeImageIndex + 1} / {prodImages.length}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Thumbnails list at bottom */}
            {(() => {
              const prodImages = selectedGalleryProduct.images || (selectedGalleryProduct.image ? [selectedGalleryProduct.image] : []);
              if (prodImages.length <= 1) return null;

              return (
                <div className="flex gap-2 p-3 bg-slate-900/95 border-t border-slate-900 overflow-x-auto justify-center">
                  {prodImages.map((img, index) => (
                    <button
                      key={index}
                      onClick={() => setActiveImageIndex(index)}
                      className={`w-14 h-14 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${activeImageIndex === index ? 'border-emerald-500 scale-105 shadow-md' : 'border-slate-800 opacity-60 hover:opacity-100 hover:border-slate-700'
                        }`}
                    >
                      <img src={img} alt={`Thumbnail ${index + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
