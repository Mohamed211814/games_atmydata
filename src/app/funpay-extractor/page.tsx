'use client';

import React, { useState, useEffect } from 'react';
import Select, { StylesConfig } from 'react-select';
import type { AppSettings } from '@/types';
import { suggestSellPrice } from '@/lib/pricing';

// Custom react-select styling to match the flat emerald design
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
  singleValue: (base) => ({
    ...base,
    color: '#0f172a',
  }),
  placeholder: (base) => ({
    ...base,
    color: '#94a3b8',
  })
};

type Source = 'funpay' | 'eldorado';

const SOURCES: Record<Source, {
  label: string;
  platform: string;
  home: string;
  gamesApi: string;
  scrapeApi: string;
  urlPlaceholder: string;
  isDefaultGame: (g: any) => boolean;
}> = {
  funpay: {
    label: 'FunPay',
    platform: 'FunPay',
    home: 'https://funpay.com/en/',
    gamesApi: '/api/funpay-extractor/games',
    scrapeApi: '/api/funpay-extractor/scrape',
    urlPlaceholder: 'https://funpay.com/en/lots/696/',
    isDefaultGame: (g) => g.lotId === '696' || g.slug === 'genshin-impact',
  },
  eldorado: {
    label: 'Eldorado',
    platform: 'Eldorado',
    home: 'https://www.eldorado.gg/',
    gamesApi: '/api/eldorado-extractor/games',
    scrapeApi: '/api/eldorado-extractor/scrape',
    urlPlaceholder: 'https://www.eldorado.gg/genshin-impact-accounts/a/39-0-0',
    isDefaultGame: (g) => g.gameId === '39',
  },
};

// Identifies a supplier listing across sources, from its buy link.
const listingKey = (url?: string): string | null => {
  if (!url) return null;
  const eld = url.match(/eldorado\.gg\/[^?#]*\/oa\/([0-9a-f-]{36})/i);
  if (eld) return `eldorado:${eld[1].toLowerCase()}`;
  if (/funpay/i.test(url)) {
    const fp = url.match(/id=(\d+)/) || url.match(/lots\/(\d+)/);
    if (fp) return `funpay:${fp[1]}`;
  }
  return null;
};

export default function FunPayExtractorPage() {
  const [source, setSource] = useState<Source>('funpay');
  const src = SOURCES[source];
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Parameter states
  const [sourceUrl, setSourceUrl] = useState('');
  const [includeKeyword, setIncludeKeyword] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [excludeKeywords, setExcludeKeywords] = useState('');
  const [preferInstant, setPreferInstant] = useState(false); // FunPay is peer-to-peer manual delivery by default
  const [minSales, setMinSales] = useState('');
  const [minRating, setMinRating] = useState('');
  const [sortBy, setSortBy] = useState<'sales' | 'rating' | 'price'>('sales');

  // Extraction games/categories list
  const [games, setGames] = useState<any[]>([]);
  const [selectedGame, setSelectedGame] = useState<any>(null);

  // Extraction results state
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedData, setExtractedData] = useState<any[]>([]);
  const [copySuccess, setCopySuccess] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  // Pricing / fee settings (used for the sell price of created products)
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);

  // Local categories database
  const [localCategories, setLocalCategories] = useState<any[]>([]);

  // Product creation states
  const [creatingProductIdx, setCreatingProductIdx] = useState<number | null>(null);
  const [productCreationStatus, setProductCreationStatus] = useState<string>('');

  // Clicked/selected card tracking state
  const [clickedCardIds, setClickedCardIds] = useState<Set<any>>(new Set());

  // Supplier listings that already exist as products (see listingKey)
  const [existingListingKeys, setExistingListingKeys] = useState<Set<string>>(new Set());

  // Helper to open external links in default system browser (Chrome)
  const handleOpenLink = (url: string) => {
    if (typeof window !== 'undefined' && (window as any).electron && (window as any).electron.openExternal) {
      (window as any).electron.openExternal(url);
    } else {
      window.open(url, '_blank');
    }
  };

  // Toggle card click selection state and open the external link
  const handleCardClick = (item: any) => {
    setClickedCardIds(prev => {
      const next = new Set(prev);
      if (next.has(item.id)) {
        next.delete(item.id);
      } else {
        next.add(item.id);
      }
      return next;
    });
    handleOpenLink(item.buyLink);
  };

  // Load the selected source's game list whenever the source changes
  useEffect(() => {
    let cancelled = false;
    async function loadGames() {
      setLoading(true);
      setGames([]);
      setSelectedGame(null);
      setSourceUrl('');
      setExtractedData([]);
      setHasRun(false);
      try {
        const res = await fetch(SOURCES[source].gamesApi);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Failed to fetch game list from ${SOURCES[source].label}.`);
        if (cancelled) return;
        setGames(data);
        const defaultGame = data.find(SOURCES[source].isDefaultGame) || data[0];
        if (defaultGame) {
          setSelectedGame(defaultGame);
          setSourceUrl(defaultGame.url);
        }
      } catch (e: any) {
        console.error('Failed to load games:', e);
        if (!cancelled) setError(e.message || 'Failed to load game list.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    setError(null);
    loadGames();
    return () => { cancelled = true; };
  }, [source]);

  // Fetch local categories and existing products on mount
  useEffect(() => {
    async function loadLocalCategories() {
      try {
        const res = await fetch('/api/categories');
        if (res.ok) {
          const data = await res.json();
          setLocalCategories(data);
        }
      } catch (e) {
        console.error('Failed to load local categories:', e);
      }
    }

    async function loadExistingProducts() {
      try {
        const res = await fetch('/api/products');
        if (res.ok) {
          const productsList = await res.json();
          const keys = new Set<string>();
          productsList.forEach((prod: any) => {
            const key = listingKey(prod.buyLink);
            if (key) keys.add(key);
          });
          setExistingListingKeys(keys);
        }
      } catch (e) {
        console.error('Failed to load existing products:', e);
      }
    }

    loadLocalCategories();
    loadExistingProducts();
    fetch('/api/settings').then((r) => (r.ok ? r.json() : null)).then(setAppSettings).catch(() => setAppSettings(null));
  }, []);

  // Create a local product in the database from a scraped item using DeepSeek AI
  const handleCreateProduct = async (item: any, idx: number) => {
    setCreatingProductIdx(idx);
    setProductCreationStatus('Scraping...');

    try {
      // 1. Listing details: Eldorado results already carry them; FunPay needs the offer page
      let rawDetailsText: string = item.rawDetails || '';
      if (!rawDetailsText) {
        const detailsRes = await fetch(`/api/funpay-extractor/details?url=${encodeURIComponent(item.buyLink)}`);
        if (!detailsRes.ok) {
          throw new Error(`Failed to fetch offer details from ${item.sourcePlatform || 'FunPay'}.`);
        }
        const detailsData = await detailsRes.json();
        rawDetailsText = detailsData.rawDetails || item.title;
      }

      // 2. Call AI Listing generator using DeepSeek
      setProductCreationStatus('AI Details...');
      const aiRes = await fetch('/api/ai/generate-listing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawDetails: rawDetailsText,
          gameName: selectedGame?.name || item.categoryName || ''
        }),
      });
      if (!aiRes.ok) {
        const errData = await aiRes.json();
        throw new Error(errData.error || 'DeepSeek listing generation failed.');
      }
      const aiData = await aiRes.json();
      const generatedTitle = aiData.title || item.title;
      const generatedDescription = aiData.description || `Imported from ${item.sourcePlatform || 'FunPay'}: ${item.categoryName}`;

      // 3. Resolve category ID (case-insensitive game name lookup)
      setProductCreationStatus('Category...');
      const gameName = selectedGame?.name || item.categoryName || 'General';
      let foundCategory = localCategories.find(
        (cat) => cat.name.toLowerCase() === gameName.toLowerCase()
      );

      let targetCategoryId: number;
      if (foundCategory) {
        targetCategoryId = foundCategory.id;
      } else {
        // Create new category dynamically
        const catCreateRes = await fetch('/api/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: gameName }),
        });
        if (!catCreateRes.ok) {
          throw new Error(`Failed to create category for "${gameName}".`);
        }
        const newCat = await catCreateRes.json();
        targetCategoryId = newCat.id;

        // Update local state categories list so we don't recreate it next time
        setLocalCategories(prev => [...prev, newCat]);
      }

      // 4. Call POST `/api/products` to save product details to DB
      setProductCreationStatus('Saving...');
      const productPayload = {
        title: generatedTitle,
        description: generatedDescription,
        // Sell price from the pricing rule in Settings (falls back to the old 3x)
        priceSell: appSettings
          ? suggestSellPrice(Number(item.priceSell), appSettings)
          : Number((Number(item.priceSell) * 3).toFixed(1)),
        priceBuy: Number(item.priceSell),      // BUY PRICE IS THE SUPPLIER'S PRICE
        categoryId: Number(targetCategoryId),
        count: 1, // HARDCODED QTY TO 1
        // FunPay keeps its existing supplier row. Eldorado is also one of your *selling*
        // platforms, so an Eldorado supplier row would show up as your own Eldorado
        // listing; for Eldorado the supplier is recorded in buyLink only.
        platformSellList: item.sourcePlatform === 'Eldorado' ? [] : [
          {
            platform: 'FunPay',
            link: item.buyLink,
            isSell: true,
            countSell: 1, // HARDCODED QTY TO 1
            priceSell: Number(item.priceSell)
          }
        ],
        buyLink: item.buyLink,
        supplierSource: item.sourcePlatform || src.platform,
        supplierSeller: item.seller && item.seller !== 'unknown' ? item.seller : undefined,
        sellInfo: '',
        isPublished: true,
        isCheckAllTime: false,
        isBuyLinkBroken: false,
        isInProd: false // SET INPROD FALSE AS REQUESTED
      };

      const productSaveRes = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(productPayload),
      });

      if (!productSaveRes.ok) {
        const prodErr = await productSaveRes.json();
        throw new Error(prodErr.error || 'Failed to save product in database.');
      }

      // Mark the listing as already imported immediately
      const savedKey = listingKey(item.buyLink);
      if (savedKey) {
        setExistingListingKeys(prev => {
          const next = new Set(prev);
          next.add(savedKey);
          return next;
        });
      }

      (window as any).showToast(`Successfully created product: "${generatedTitle}"`, 'success');
    } catch (err: any) {
      console.error(err);
      (window as any).showToast(err.message || 'An error occurred during product creation.', 'error');
    } finally {
      setCreatingProductIdx(null);
      setProductCreationStatus('');
    }
  };

  // Extraction Execution
  const handleRunExtraction = async () => {
    if (!sourceUrl) return;
    setIsExtracting(true);
    setCopySuccess(false);
    setClickedCardIds(new Set());

    try {
      const params = new URLSearchParams({ url: sourceUrl });
      if (source === 'eldorado') {
        // Eldorado filters on its side, so the 500 offers fetched are the relevant ones
        if (includeKeyword.trim()) params.set('q', includeKeyword.trim());
        if (minPrice.trim()) params.set('min', minPrice.trim());
        if (maxPrice.trim()) params.set('max', maxPrice.trim());
        if (preferInstant) params.set('instant', '1');
        if (sortBy === 'price') params.set('sort', 'price');
      }
      const res = await fetch(`${src.scrapeApi}?${params.toString()}`);
      const scraperRes = await res.json();
      if (!res.ok) {
        throw new Error(scraperRes.error || `Failed to load live data from ${src.label}.`);
      }
      const productsSource = scraperRes.products || [];

      const results: any[] = [];
      const includeWord = includeKeyword.trim().toLowerCase();

      // Strict exclusions. FunPay lot pages mix in keys, top-ups and currency, so those words
      // are always excluded there. Eldorado's API already returns accounts only, and account
      // titles there often mention primogems/crystals, so only rentals are excluded by default.
      const builtInExcludes = source === 'funpay'
        ? ['key', 'top-up', 'top up', 'coin', 'bundle', 'crystal', 'primogem', 'currency', 'topup', 'crystals', 'rent', 'rental', 'renting', 'аренд']
        : ['rent', 'rental', 'renting'];
      const excludes = [
        ...excludeKeywords.split(',').map(kw => kw.trim().toLowerCase()).filter(kw => kw.length > 0),
        ...builtInExcludes
      ];

      const minVal = parseFloat(minPrice);
      const maxVal = parseFloat(maxPrice);

      productsSource.forEach((p: any) => {
        const categoryName = p.categoryName || '';
        const titleLower = p.title.toLowerCase();
        const catLower = categoryName.toLowerCase();

        // 1. Keyword check (title or category must include)
        const matchesInclude = includeWord === '' || titleLower.includes(includeWord) || catLower.includes(includeWord);
        if (!matchesInclude) return;

        // 2. Strict Price Range check (strictly between min and max)
        const price = Number(p.priceSell);
        const minOk = isNaN(minVal) ? true : price > minVal;
        const maxOk = isNaN(maxVal) ? true : price < maxVal;
        if (!minOk || !maxOk) return;

        // 3. Exclusions check
        const matchesExclude = excludes.some(kw => titleLower.includes(kw) || catLower.includes(kw));
        if (matchesExclude) return;

        // 4. Incomplete or suspicious listing checks
        if (!p.title || p.title.trim().length < 5) return;
        if (p.priceSell === undefined || p.priceSell === null || p.priceSell <= 0) return;

        // 5. Parse rating
        const rating = p.rating || '5.0';
        const ratingVal = parseFloat(rating);
        const minRatingVal = parseFloat(minRating);
        if (!isNaN(minRatingVal) && ratingVal < minRatingVal) return;

        // 6. Parse sales
        const sales = p.sales || '0';
        const salesVal = parseInt(sales, 10);
        const minSalesVal = parseInt(minSales, 10);
        if (!isNaN(minSalesVal) && salesVal < minSalesVal) return;

        // 7. Seller Name
        const seller = p.seller || 'unknown';

        // 8. Region/Server
        const region = p.region || 'unknown';

        // 9. Instant delivery
        const isInstant = p.instant === true;
        if (preferInstant && !isInstant) return;

        const parsedStock = p.count !== undefined ? Number(p.count) : 99;
        results.push({
          id: p.id,
          sourcePlatform: src.platform,
          rawDetails: p.rawDetails,
          title: p.title.trim(),
          description: p.description || `Imported from ${src.label}: ${categoryName}`,
          priceSell: price,
          priceBuy: p.priceBuy !== undefined ? Number(p.priceBuy) : price * 0.75,
          categoryId: p.categoryId !== undefined ? Number(p.categoryId) : 9999,
          categoryName: categoryName,
          count: parsedStock,
          buyLink: p.buyLink,
          sales: sales,
          rating: rating,
          seller: seller,
          region: region,
          instant: isInstant
        });
      });

      // Deduplicate results by title
      const seenTitles = new Set();
      const dedupedResults = results.filter(item => {
        if (!seenTitles.has(item.title)) {
          seenTitles.add(item.title);
          return true;
        }
        return false;
      });

      // Sorting Logic (Default sales priority: Sales > Rating > Instant)
      dedupedResults.sort((a, b) => {
        if (sortBy === 'sales') {
          const salesA = Number(a.sales) || 0;
          const salesB = Number(b.sales) || 0;
          if (salesA !== salesB) return salesB - salesA;

          const ratingA = Number(a.rating) || 0;
          const ratingB = Number(b.rating) || 0;
          if (ratingA !== ratingB) return ratingB - ratingA;

          return a.priceSell - b.priceSell;
        } else if (sortBy === 'rating') {
          const ratingA = Number(a.rating) || 0;
          const ratingB = Number(b.rating) || 0;
          if (ratingA !== ratingB) return ratingB - ratingA;

          const salesA = Number(a.sales) || 0;
          const salesB = Number(b.sales) || 0;
          if (salesA !== salesB) return salesB - salesA;

          return a.priceSell - b.priceSell;
        } else if (sortBy === 'price') {
          if (a.priceSell !== b.priceSell) return a.priceSell - b.priceSell;

          const salesA = Number(a.sales) || 0;
          const salesB = Number(b.sales) || 0;
          if (salesA !== salesB) return salesB - salesA;

          return b.rating - a.rating;
        }
        return 0;
      });

      setExtractedData(dedupedResults);
      setHasRun(true);
    } catch (err: any) {
      console.error(err);
      (window as any).showToast(err.message || `Failed to load ${src.label} listings.`, 'error');
    } finally {
      setIsExtracting(false);
    }
  };

  // Run automatically on load once default URL has been set
  useEffect(() => {
    if (sourceUrl && !hasRun && selectedGame) {
      handleRunExtraction();
    }
  }, [sourceUrl, selectedGame]);

  // Construct JSON output representation matching schema
  const jsonOutput = {
    success: true,
    source: `${source}-${selectedGame?.slug || 'game'}`,
    game: selectedGame?.name || 'Game',
    category: 'Accounts',
    count: extractedData.length,
    data: extractedData.map(item => ({
      title: item.title,
      price: item.priceSell,
      sales: item.sales,
      rating: item.rating,
      seller: item.seller,
      region: item.region,
      instant_delivery: item.instant,
      link: item.buyLink
    }))
  };

  const handleCopyJSON = () => {
    navigator.clipboard.writeText(JSON.stringify(jsonOutput, null, 2));
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="space-y-3">
          <div className="h-8 bg-slate-200 rounded-lg w-1/4"></div>
          <div className="h-4 bg-slate-200 rounded-lg w-1/3"></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="bg-white border border-slate-200 p-6 rounded-lg h-96"></div>
          <div className="bg-white border border-slate-200 p-6 rounded-lg h-96 lg:col-span-2"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg bg-red-50 border border-red-200 p-6 text-center text-red-800 space-y-3 max-w-lg mx-auto mt-12">
        <span className="text-3xl">⚠️</span>
        <h3 className="text-lg font-bold">Extraction Interface Error</h3>
        <p className="text-sm font-semibold">{error}</p>
        <div className="flex justify-center gap-2">
          <button
            onClick={() => window.location.reload()}
            className="mt-2 inline-flex items-center px-4 py-2 bg-red-650 hover:bg-red-500 text-white font-semibold rounded-lg text-sm transition-all cursor-pointer"
          >
            Retry
          </button>
          <button
            onClick={() => setSource(source === 'funpay' ? 'eldorado' : 'funpay')}
            className="mt-2 inline-flex items-center px-4 py-2 bg-white border border-red-200 hover:bg-red-50 text-red-700 font-semibold rounded-lg text-sm transition-all cursor-pointer"
          >
            Switch to {source === 'funpay' ? 'Eldorado' : 'FunPay'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-slate-900 flex flex-wrap items-center gap-3">
            <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
              Supplier Data Extraction
            </span>
            <span className="text-sm font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-250 select-none">
              {src.label} Feed
            </span>
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Extract, filter, and normalize game account listings from FunPay or Eldorado using custom rules.
          </p>
        </div>
        <a
          href={src.home}
          onClick={(e) => {
            e.preventDefault();
            handleOpenLink(src.home);
          }}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:border-slate-350 rounded-lg hover:bg-slate-50 transition-all duration-200 select-none w-fit group shadow-none"
        >
          <span className="text-sm">🛍️</span>
          <span>Go to {src.label}</span>
          <span className="text-[10px] text-slate-400 group-hover:translate-x-0.5 transition-transform duration-200">➔</span>
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">

        {/* Controls Column */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <h2 className="text-base font-bold text-slate-800 border-b border-slate-100 pb-3 flex items-center gap-2 select-none">
            <span>⚙️</span> Extraction Parameters
          </h2>

          <div className="space-y-4">
            {/* Supplier source switch */}
            <div>
              <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 select-none">
                Supplier Source
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
                {(Object.keys(SOURCES) as Source[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSource(key)}
                    disabled={isExtracting}
                    className={`py-1.5 rounded-md text-sm font-bold transition-all cursor-pointer disabled:cursor-not-allowed ${source === key
                      ? 'bg-white text-emerald-700 border border-emerald-200'
                      : 'text-slate-500 hover:text-slate-800 border border-transparent'
                      }`}
                  >
                    {SOURCES[key].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Game Category Dropdown Selector */}
            <div>
              <label htmlFor="gameSelect" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 select-none">
                Select Game category
              </label>
              <Select
                id="gameSelect"
                instanceId="supplier-game-select-dropdown"
                options={games.map(g => ({
                  value: g.url,
                  label: g.name,
                  game: g
                }))}
                value={selectedGame ? { value: selectedGame.url, label: selectedGame.name, game: selectedGame } : null}
                onChange={(newValue: any) => {
                  if (newValue) {
                    setSelectedGame(newValue.game);
                    setSourceUrl(newValue.value);
                  }
                }}
                styles={customSelectStyles}
                className="react-select-container font-medium"
                classNamePrefix="react-select"
                isSearchable
                placeholder="Search game..."
              />
            </div>

            {/* Source URL (Editable link) */}
            <div>
              <label htmlFor="sourceUrl" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 select-none">
                Marketplace URL Link
              </label>
              <input
                id="sourceUrl"
                type="text"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder={src.urlPlaceholder}
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 text-slate-900 bg-slate-50 font-medium"
              />
            </div>

            {/* Target Keyword */}
            <div>
              <label htmlFor="includeKeyword" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Target Keyword (Includes)
              </label>
              <input
                id="includeKeyword"
                type="text"
                value={includeKeyword}
                onChange={(e) => setIncludeKeyword(e.target.value)}
                placeholder="e.g. account"
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 text-slate-900 bg-slate-50 font-medium"
              />
            </div>

            {/* Price Range */}
            <div>
              <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Strict Price Range ($)
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <input
                    type="number"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    placeholder="Min Price"
                    step="0.01"
                    className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 text-slate-900 bg-slate-50 font-medium"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Greater than</span>
                </div>
                <div>
                  <input
                    type="number"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder="Max Price"
                    step="0.01"
                    className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 text-slate-900 bg-slate-50 font-medium"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Less than</span>
                </div>
              </div>
            </div>

            {/* Excluded Keywords */}
            <div>
              <label htmlFor="excludeKeywords" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Exclude Keywords (comma-sep)
              </label>
              <input
                id="excludeKeywords"
                type="text"
                value={excludeKeywords}
                onChange={(e) => setExcludeKeywords(e.target.value)}
                placeholder="e.g. key, boost, topup"
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 text-slate-900 bg-slate-50 font-medium"
              />
            </div>

            {/* Min Sales and Rating */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="minSales" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 select-none">
                  Min Sales / Reviews
                </label>
                <input
                  id="minSales"
                  type="number"
                  value={minSales}
                  onChange={(e) => setMinSales(e.target.value)}
                  placeholder="e.g. 10"
                  className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 text-slate-900 bg-slate-50 font-medium"
                />
              </div>
              <div>
                <label htmlFor="minRating" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 select-none">
                  Min Rating (Stars)
                </label>
                <input
                  id="minRating"
                  type="number"
                  value={minRating}
                  onChange={(e) => setMinRating(e.target.value)}
                  placeholder="e.g. 4.8"
                  step="0.1"
                  min="0"
                  max="5"
                  className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 text-slate-900 bg-slate-50 font-medium"
                />
              </div>
            </div>

            {/* Automatic Delivery Switcher */}
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div>
                <span className="block text-sm font-semibold text-slate-700">⚡ Automatic Delivery Only</span>
                <span className="block text-[10px] text-slate-400">Filter for instant delivery listings</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferInstant}
                  onChange={(e) => setPreferInstant(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
            </div>

            {/* Sorting priority */}
            <div>
              <label htmlFor="sortBy" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Primary Sorting Mode
              </label>
              <select
                id="sortBy"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 text-slate-900 bg-slate-50 font-medium"
              >
                <option value="sales">Reviews count (Proxy for sales)</option>
                <option value="rating">Stars Rating (Highest first)</option>
                <option value="price">Price (Lowest first)</option>
              </select>
            </div>
          </div>

          {/* Trigger Button */}
          <button
            onClick={handleRunExtraction}
            disabled={isExtracting}
            className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-lg text-sm transition-all duration-200 cursor-pointer shadow-none active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isExtracting ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Extracting...
              </>
            ) : (
              <>
                <span>🚀</span> Run {src.label} Extraction
              </>
            )}
          </button>
        </div>

        {/* Results Column */}
        <div className="lg:col-span-2 space-y-6">

          {/* Section Selector */}
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4 mb-6 select-none">
              <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <span>📋</span> Raw Extraction Console ({extractedData.length} matches)
              </h2>
              {extractedData.length > 0 && (
                <button
                  onClick={handleCopyJSON}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${copySuccess
                    ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                    }`}
                >
                  {copySuccess ? (
                    <>
                      <span>✓</span> Copied JSON!
                    </>
                  ) : (
                    <>
                      <span>📋</span> Copy JSON Feed
                    </>
                  )}
                </button>
              )}
            </div>

            {isExtracting ? (
              <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                <div className="w-10 h-10 rounded-full border-4 border-slate-100 border-t-emerald-600 animate-spin" />
                <p className="text-sm font-semibold text-slate-500 animate-pulse">Running {src.label} filter queries...</p>
              </div>
            ) : extractedData.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
                <span className="text-4xl">🔍</span>
                <h3 className="text-sm font-bold text-slate-700">No Listings Extracted</h3>
                <p className="text-xs text-slate-400 max-w-xs">
                  No accounts meet the exact include keyword, price range, and exclusions. Adjust the filters on the left.
                </p>
              </div>
            ) : (
              <div className="space-y-6">

                {/* JSON Display */}
                <div className="relative">
                  <div className="absolute top-2.5 right-3 text-[10px] font-bold text-slate-400 select-none uppercase tracking-wider">
                    application/json
                  </div>
                  <pre className="bg-slate-900 text-emerald-400 p-4 rounded-lg text-xs overflow-x-auto max-h-[220px] font-mono leading-relaxed border border-slate-800 select-all scrollbar-thin">
                    {JSON.stringify(jsonOutput, null, 2)}
                  </pre>
                </div>

                {/* Visual Listings Display */}
                <div>
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 select-none">
                    Previewing Extracted Game Accounts
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {extractedData.map((item, idx) => (
                      <div
                        key={idx}
                        onClick={() => handleCardClick(item)}
                        className={`p-4 border rounded-lg hover:bg-slate-100 hover:shadow-none bg-slate-50 transition-all duration-200 flex flex-col justify-between cursor-pointer group/card ${creatingProductIdx === idx
                          ? 'border-emerald-600 ring-2 ring-emerald-500/20 bg-emerald-50/20 animate-pulse'
                          : existingListingKeys.has(listingKey(item.buyLink) || '')
                            ? 'border-red-500 ring-1 ring-red-500/30 bg-red-50/5 hover:border-red-650'
                            : clickedCardIds.has(item.id)
                              ? 'border-emerald-500 ring-1 ring-emerald-500 bg-emerald-50/10'
                              : 'border-slate-200 hover:border-emerald-600'
                          }`}
                      >
                        <div className="space-y-2">
                          {/* Title */}
                          <p className="text-xs font-bold text-slate-800 line-clamp-2 leading-snug group-hover/card:text-emerald-650 transition-colors">
                            {item.title}
                          </p>

                          {/* Details tags */}
                          <div className="flex flex-wrap gap-1.5 items-center">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-650 border border-emerald-100">
                              {item.categoryName}
                            </span>
                            {item.instant && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                                ⚡ Auto
                              </span>
                            )}
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              ⭐ {item.rating}
                            </span>
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              Reviews: {item.sales}
                            </span>
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              👤 {item.seller}
                            </span>
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              🌐 {item.region}
                            </span>
                          </div>
                        </div>

                        {/* Bottom: Price tag & Copy button & Create Product button */}
                        <div className="mt-4 pt-3 border-t border-slate-200 flex justify-between items-center select-none gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard.writeText(item.buyLink);
                                setCopiedIdx(idx);
                                setTimeout(() => setCopiedIdx(null), 1500);
                              }}
                              className="px-2 py-1 bg-white hover:bg-slate-200 border border-slate-200 hover:border-slate-350 rounded text-[10px] font-bold text-slate-600 flex items-center gap-1 transition-all cursor-pointer shadow-none active:scale-[0.97]"
                              title="Copy Link to Clipboard"
                            >
                              {copiedIdx === idx ? (
                                <>
                                  <span className="text-emerald-650">✓</span>
                                  <span className="text-emerald-650">Copied!</span>
                                </>
                              ) : (
                                <>
                                  <span>📋</span>
                                  <span>Copy Link</span>
                                </>
                              )}
                            </button>

                            <button
                              disabled={creatingProductIdx !== null}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCreateProduct(item, idx);
                              }}
                              className={`px-2 py-1 border text-[10px] font-bold rounded flex items-center gap-1 transition-all cursor-pointer shadow-none active:scale-[0.97] ${creatingProductIdx === idx
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white border-transparent disabled:opacity-50'
                                }`}
                              title="Create Product with DeepSeek AI"
                            >
                              {creatingProductIdx === idx ? (
                                <>
                                  <svg className="animate-spin h-3 w-3 text-emerald-700 shrink-0" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                  </svg>
                                  <span>{productCreationStatus}</span>
                                </>
                              ) : (
                                <>
                                  <span>✨</span>
                                  <span>Create Product</span>
                                </>
                              )}
                            </button>
                          </div>

                          <span className="text-sm font-black text-slate-900 shrink-0">
                            ${item.priceSell.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
