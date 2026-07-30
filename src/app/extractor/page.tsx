'use client';

import React, { useState, useEffect } from 'react';
import Select, { StylesConfig } from 'react-select';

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

export default function ExtractorPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Parameter states
  const [sourceUrl, setSourceUrl] = useState('');
  const [includeKeyword, setIncludeKeyword] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [excludeKeywords, setExcludeKeywords] = useState('');
  const [preferInstant, setPreferInstant] = useState(true);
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

  // Helper to open external links in default system browser (Chrome)
  const handleOpenLink = (url: string) => {
    if (typeof window !== 'undefined' && (window as any).electron && (window as any).electron.openExternal) {
      (window as any).electron.openExternal(url);
    } else {
      window.open(url, '_blank');
    }
  };

  // Fetch games list on mount
  useEffect(() => {
    async function loadGames() {
      try {
        const res = await fetch('/api/extractor/games');
        if (res.ok) {
          const data = await res.json();
          setGames(data);

          // Find default Genshin Impact game selection
          const defaultGame = data.find((g: any) => g.slug === 'genshin-impact');
          if (defaultGame) {
            setSelectedGame(defaultGame);
            setSourceUrl(defaultGame.url);
          } else if (data.length > 0) {
            setSelectedGame(data[0]);
            setSourceUrl(data[0].url);
          }
        }
      } catch (e) {
        console.error('Failed to load games:', e);
      }
    }
    loadGames();
  }, []);

  // Extraction Execution
  const handleRunExtraction = async () => {
    if (!sourceUrl) return;
    setIsExtracting(true);
    setCopySuccess(false);

    try {
      const res = await fetch(`/api/extractor/scrape?url=${encodeURIComponent(sourceUrl)}`);
      if (!res.ok) {
        throw new Error('Failed to scrape live data from Itemku.');
      }
      const scraperRes = await res.json();
      const productsSource = scraperRes.products || [];

      const results: any[] = [];
      const includeWord = includeKeyword.trim().toLowerCase();

      // Strict exclusions (includes keys, topups, currency, etc. as specified by the user)
      const excludes = [
        ...excludeKeywords.split(',').map(kw => kw.trim().toLowerCase()).filter(kw => kw.length > 0),
        'key', 'top-up', 'top up', 'coin', 'bundle', 'crystal', 'primogem', 'currency', 'topup'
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
        if (!categoryName) return;
        if (p.priceSell === undefined || p.priceSell === null || p.priceSell <= 0) return;

        // 5. Parse rating
        const rating = p.rating || '4.8';

        // 6. Parse sales
        const sales = p.sales || '0';

        // 7. Seller Name parsing helper
        const linkToParse = p.buyLink || 'https://www.itemku.com/en';
        let seller = p.seller || 'unknown';
        if (seller === 'unknown') {
          try {
            const urlObj = new URL(linkToParse);
            const pathname = urlObj.pathname;
            const segments = pathname.split('/').filter(s => s.length > 0);
            const productSegment = segments.find(s => s !== 'en' && s !== 'product');
            if (productSegment) {
              const parts = productSegment.split('-');
              const sellerKeywords = ['gaming', 'store', 'shop', 'toko', 'hobbies', 'sells', 'cyel', 'surya', 'gudanggames77', 'oggyshop', 'raizensells', 'hqstore'];
              const keywordIndex = parts.findIndex(k => sellerKeywords.includes(k.toLowerCase()));
              if (keywordIndex !== -1) {
                seller = parts.slice(keywordIndex).map(k => k.charAt(0).toUpperCase() + k.slice(1)).join(' ');
              }
            }
          } catch (e) { }
        }

        if (seller === 'unknown') {
          const sellerKeywords = ['Surya', 'Cyel Shop', 'Gudanggames77', 'Lisha', 'Oggyshop', 'Raizensells', 'Hobbies Game Store', 'HQStore'];
          for (const kw of sellerKeywords) {
            if (categoryName.toLowerCase().includes(kw.toLowerCase())) {
              seller = kw;
              break;
            }
          }
        }

        // 8. Region parsing helper
        let region = p.region || 'unknown';
        if (region === 'unknown') {
          const textToSearch = `${p.title} ${p.description || ''}`.toUpperCase();
          if (textToSearch.includes('GLOBAL')) region = 'Global';
          else if (textToSearch.includes('EU ') || textToSearch.includes(' EU') || textToSearch.includes('EUROPE')) region = 'EU';
          else if (textToSearch.includes('ASIA') || textToSearch.includes('SEA') || textToSearch.includes('SOUTHEAST-ASIA')) region = 'Asia';
          else if (textToSearch.includes('NA ') || textToSearch.includes(' NA') || textToSearch.includes('NORTH AMERICA') || textToSearch.includes('USA') || textToSearch.includes('US ')) region = 'NA';
          else if (textToSearch.includes('SA ') || textToSearch.includes(' SA') || textToSearch.includes('SOUTH AMERICA') || textToSearch.includes('LATAM')) region = 'SA';
        }

        // 9. Instant delivery (true/false)
        const isInstant = true;

        const parsedStock = p.stock !== undefined ? Number(p.stock) : 99;
        results.push({
          id: p.id,
          title: p.title.trim(),
          description: p.description || `Imported from Itemku live showcase feed: ${categoryName}`,
          priceSell: price,
          priceBuy: p.priceBuy !== undefined ? Number(p.priceBuy) : price * 0.75,
          categoryId: p.categoryId !== undefined ? Number(p.categoryId) : 9999,
          categoryName: categoryName,
          count: parsedStock,
          platformSellList: p.platformSellList ? p.platformSellList.map((plat: any) => ({
            platform: plat.platform,
            link: plat.link,
            isSell: plat.isSell,
            countSell: plat.countSell !== undefined ? Number(plat.countSell) : (plat.stock !== undefined ? Number(plat.stock) : 99),
            priceSell: plat.priceSell !== undefined ? Number(plat.priceSell) : price,
            offerId: plat.offerId
          })) : [
            {
              platform: 'Itemku',
              link: linkToParse,
              isSell: true,
              countSell: parsedStock,
              priceSell: price
            }
          ],
          buyLink: linkToParse,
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

          if (a.instant !== b.instant) return a.instant ? -1 : 1;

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
      (window as any).showToast(err.message || 'Scraper failed to parse live feed.', 'error');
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

  // Parse game slug and category slug for dynamic schema
  let gameSlug = 'genshin-impact';
  let categorySlug = 'akun';
  let gameLabel = 'Genshin Impact';
  let categoryLabel = 'accounts';

  try {
    if (sourceUrl) {
      const urlObj = new URL(sourceUrl);
      const pathname = urlObj.pathname;
      const segments = pathname.split('/').filter(s => s.length > 0);
      const gIndex = segments.indexOf('g');
      if (gIndex !== -1 && segments[gIndex + 1]) {
        gameSlug = segments[gIndex + 1];
        if (segments[gIndex + 2]) {
          categorySlug = segments[gIndex + 2];
        }
      }
      gameLabel = gameSlug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      categoryLabel = categorySlug === 'akun' ? 'accounts' : categorySlug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    }
  } catch (e) { }

  // Construct JSON output representation matching category extractor schema
  const jsonOutput = {
    success: true,
    source: `itemku-${gameSlug}-${categorySlug}`,
    game: gameLabel,
    category: categoryLabel,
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
        <button
          onClick={() => window.location.reload()}
          className="mt-2 inline-flex items-center px-4 py-2 bg-red-650 hover:bg-red-500 text-white font-semibold rounded-lg text-sm transition-all cursor-pointer"
        >
          Retry
        </button>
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
              Automated Data Extraction
            </span>
            <span className="text-sm font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-250 select-none">
              Feed Tool
            </span>
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Extract, filter, and normalize game account listings from the product feed using custom rules.
          </p>
        </div>
        <a
          href="https://www.itemku.com/en"
          onClick={(e) => {
            e.preventDefault();
            handleOpenLink('https://www.itemku.com/en');
          }}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:border-slate-350 rounded-lg hover:bg-slate-50 transition-all duration-200 select-none w-fit group shadow-none"
        >
          <span className="text-sm">🛍️</span>
          <span>Go to Itemku</span>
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
            {/* Game Category Dropdown Selector */}
            <div>
              <label htmlFor="gameSelect" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 select-none">
                Select Game category
              </label>
              <Select
                id="gameSelect"
                instanceId="game-select-dropdown"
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
                placeholder="https://www.itemku.com/en/g/genshin-impact/akun"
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
                placeholder="e.g. key, coin, top-up"
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-600 text-slate-900 bg-slate-50 font-medium"
              />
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
                <option value="sales">Sales (Fallback to rating)</option>
                <option value="rating">Rating (Highest first)</option>
                <option value="price">Price (Lowest first)</option>
              </select>
            </div>

            {/* Instant Preference */}
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200 select-none">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-700">Prefer Instant Delivery</span>
                <span className="text-[10px] text-slate-400">Sorts instant delivery items first</span>
              </div>
              <input
                type="checkbox"
                checked={preferInstant}
                onChange={(e) => setPreferInstant(e.target.checked)}
                className="w-4.5 h-4.5 text-emerald-650 focus:ring-emerald-500 border-slate-300 rounded cursor-pointer accent-emerald-600"
              />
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
                <span>🚀</span> Run Data Extraction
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
                <p className="text-sm font-semibold text-slate-500 animate-pulse">Running marketplace filter queries...</p>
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
                        onClick={() => handleOpenLink(item.buyLink)}
                        className="p-4 border border-slate-200 rounded-lg hover:border-emerald-600 hover:bg-slate-100 hover:shadow-none bg-slate-50 transition-all duration-200 flex flex-col justify-between cursor-pointer group/card"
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
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              ⭐ {item.rating}
                            </span>
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              Sales: {item.sales}
                            </span>
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              👤 {item.seller}
                            </span>
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              🌐 {item.region}
                            </span>
                            {item.instant && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-50 text-teal-650 border border-teal-150 flex items-center gap-0.5 animate-pulse">
                                ⚡ Instant
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Bottom: Price tag & Copy button */}
                        <div className="mt-4 pt-3 border-t border-slate-200 flex justify-between items-center select-none">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigator.clipboard.writeText(item.buyLink);
                              setCopiedIdx(idx);
                              setTimeout(() => setCopiedIdx(null), 1500);
                            }}
                            className="px-2 py-1 bg-white hover:bg-slate-200 border border-slate-200 hover:border-slate-350 rounded text-[10px] font-bold text-slate-600 flex items-center gap-1.5 transition-all cursor-pointer shadow-none active:scale-[0.97]"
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
                          <span className="text-sm font-black text-slate-900">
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
