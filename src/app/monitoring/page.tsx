'use client';

import React, { useState, useEffect } from 'react';

interface Site {
  id: string;
  name: string;
  url: string;
}

const INITIAL_SITES: Site[] = [
  { id: 'z2u', name: 'Z2U Marketplace', url: 'https://www.z2u.com/' },
  { id: 'g2g', name: 'G2G Marketplace', url: 'https://www.g2g.com/' },
  { id: 'eldorado', name: 'Eldorado.gg', url: 'https://www.eldorado.gg/' },
  { id: 'u7buy', name: 'U7BUY', url: 'https://www.u7buy.com/' },
  { id: 'playhub', name: 'Playhub', url: 'https://www.playhub.com/' },
];

export default function MonitoringPage() {
  const [viewMode, setViewMode] = useState<'iframe' | 'tabs'>('iframe');
  const [refreshInterval, setRefreshInterval] = useState(10); // default 10 seconds
  const [countdown, setCountdown] = useState(10);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [tabsOpened, setTabsOpened] = useState(false);
  const [logMessages, setLogMessages] = useState<string[]>([]);
  
  // Track reload count keys to force iframe re-rendering
  const [reloadKeys, setReloadKeys] = useState<Record<string, number>>({
    z2u: 0,
    g2g: 0,
    eldorado: 0,
    u7buy: 0,
    playhub: 0,
  });

  const addLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setLogMessages(prev => [`[${time}] ${msg}`, ...prev.slice(0, 19)]);
  };

  const handleRefreshAll = () => {
    if (viewMode === 'iframe') {
      setReloadKeys(prev => ({
        z2u: prev.z2u + 1,
        g2g: prev.g2g + 1,
        eldorado: prev.eldorado + 1,
        u7buy: prev.u7buy + 1,
        playhub: prev.playhub + 1,
      }));
      addLog('Triggered iframe refresh for all viewports.');
    } else {
      // Reload named tabs by calling window.open again with same target names
      INITIAL_SITES.forEach(site => {
        window.open(site.url, `${site.id}_win`);
      });
      addLog('Triggered background tab reloads.');
    }
    setCountdown(refreshInterval);
  };

  const handleOpenTabs = () => {
    INITIAL_SITES.forEach(site => {
      window.open(site.url, `${site.id}_win`);
    });
    setTabsOpened(true);
    addLog(`Opened/Attached to ${INITIAL_SITES.length} named marketplace tabs.`);
  };

  const handleRefreshSingle = (id: string) => {
    if (viewMode === 'iframe') {
      setReloadKeys(prev => ({
        ...prev,
        [id]: prev[id] + 1,
      }));
      addLog(`Reloaded iframe for ${id.toUpperCase()}`);
    } else {
      const site = INITIAL_SITES.find(s => s.id === id);
      if (site) {
        window.open(site.url, `${site.id}_win`);
        addLog(`Reloaded tab for ${site.name}`);
      }
    }
  };

  // Auto-refresh countdown trigger logic
  useEffect(() => {
    if (!autoRefresh) return;

    setCountdown(refreshInterval);

    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          // Trigger reload
          if (viewMode === 'iframe') {
            setReloadKeys(keys => {
              const nextKeys = { ...keys };
              Object.keys(nextKeys).forEach(k => {
                nextKeys[k] = nextKeys[k] + 1;
              });
              return nextKeys;
            });
            addLog('Auto-refresh: Reloaded all iframes.');
          } else if (tabsOpened) {
            INITIAL_SITES.forEach(site => {
              window.open(site.url, `${site.id}_win`);
            });
            addLog('Auto-refresh: Reloaded all attached tabs.');
          }
          return refreshInterval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [autoRefresh, refreshInterval, viewMode, tabsOpened]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-slate-900 flex flex-wrap items-center gap-3">
            <span className="bg-gradient-to-r from-emerald-600 to-teal-500 bg-clip-text text-transparent">
              Marketplace Multi-Viewer
            </span>
            <span className="text-sm font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-250 select-none">
              Monitor
            </span>
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Monitor live marketplace dashboards across Z2U, G2G, Eldorado, U7BUY, and Playhub.
          </p>
        </div>

        {/* View Mode & Interval Controls */}
        <div className="flex flex-wrap items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm w-fit">
          {/* Mode Selector */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 select-none">
            <button
              onClick={() => {
                setViewMode('iframe');
                addLog('Switched view mode to Embedded (iFrames).');
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'iframe' 
                  ? 'bg-white text-slate-900 shadow-sm border border-slate-200/50' 
                  : 'text-slate-550 hover:text-slate-800'
              }`}
            >
              🖥️ Embedded Grid
            </button>
            <button
              onClick={() => {
                setViewMode('tabs');
                addLog('Switched view mode to Background Tabs.');
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'tabs' 
                  ? 'bg-white text-slate-900 shadow-sm border border-slate-200/50' 
                  : 'text-slate-550 hover:text-slate-800'
              }`}
            >
              📂 Background Tabs
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200" />

          {/* Interval */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Interval:</span>
            <select
              value={refreshInterval}
              onChange={(e) => {
                const val = Number(e.target.value);
                setRefreshInterval(val);
                setCountdown(val);
                addLog(`Changed refresh interval to ${val} seconds.`);
              }}
              className="text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-slate-50 font-bold focus:outline-none focus:border-emerald-600 text-slate-800 cursor-pointer"
            >
              <option value={5}>5 seconds</option>
              <option value={10}>10 seconds</option>
              <option value={20}>20 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={60}>60 seconds</option>
            </select>
          </div>

          <div className="h-5 w-px bg-slate-200" />

          {/* Toggle button */}
          <button
            onClick={() => {
              setAutoRefresh(!autoRefresh);
              addLog(`Auto-refresh turned ${!autoRefresh ? 'ON' : 'OFF'}.`);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              autoRefresh 
                ? 'bg-emerald-50 text-emerald-650 border border-emerald-200' 
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-650 animate-pulse' : 'bg-slate-450'}`} />
            {autoRefresh ? `Auto-Refresh ON (${countdown}s)` : 'Auto-Refresh OFF'}
          </button>

          {/* Refresh all */}
          <button
            onClick={handleRefreshAll}
            className="px-3.5 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-lg text-xs transition-all cursor-pointer shadow-none flex items-center gap-1"
          >
            <span>🔄</span> Refresh Now
          </button>
        </div>
      </div>

      {viewMode === 'iframe' ? (
        <>
          {/* iFrame bypass instructions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch select-none">
            <div className="md:col-span-2 rounded-xl bg-amber-50 border border-amber-200 p-5 text-amber-900 flex items-start gap-3.5 text-sm leading-relaxed shadow-sm">
              <span className="text-2xl mt-0.5">⚠️</span>
              <div className="space-y-1.5">
                <h4 className="font-bold text-amber-950 text-base">Why do viewports show "Refused to Connect"?</h4>
                <p className="text-xs text-amber-850">
                  These marketplaces send security headers (like <code>X-Frame-Options: SAMEORIGIN</code>) to block third-party embedding. To unblock them, you can switch to <strong>Background Tabs Mode</strong> above, OR install a free browser extension to bypass the headers.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <a 
                    href="https://chromewebstore.google.com/search/ignore%20x-frame" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-200 hover:bg-amber-300 text-amber-950 rounded-lg text-xs font-bold transition-all border border-amber-300"
                  >
                    🔍 Find Chrome Extension ➔
                  </a>
                  <button
                    onClick={() => {
                      setViewMode('tabs');
                      addLog('Switched view mode to Background Tabs.');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-950 hover:bg-amber-900 text-amber-50 rounded-lg text-xs font-bold transition-all"
                  >
                    📂 Switch to Tabs Mode
                  </button>
                </div>
              </div>
            </div>

            {/* Quick unblock instructions */}
            <div className="bg-slate-50 border border-slate-250 p-5 rounded-xl flex flex-col justify-center space-y-2.5 text-xs text-slate-600 shadow-sm leading-relaxed">
              <h5 className="font-bold text-slate-800 text-sm flex items-center gap-1">
                <span>⚡</span> Quick iFrame Unblock Guide:
              </h5>
              <ol className="list-decimal pl-4 space-y-1">
                <li>Install <strong>"Ignore X-Frame-Headers"</strong> or <strong>"CORS Unblock"</strong> in Chrome.</li>
                <li>Turn on the extension.</li>
                <li>Refresh this page, and the grid below will load the live sites immediately!</li>
              </ol>
            </div>
          </div>

          {/* Embedded iFrame grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {INITIAL_SITES.map((site) => {
              const reloadVal = reloadKeys[site.id];
              return (
                <div key={site.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm flex flex-col h-[520px]">
                  {/* Card header */}
                  <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 flex items-center justify-between select-none">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse" />
                      <span className="font-bold text-sm text-slate-800">{site.name}</span>
                      <span className="text-[10px] bg-slate-200 text-slate-500 border border-slate-300 px-1.5 py-0.5 rounded font-mono font-bold">
                        REFRESH: {reloadVal}
                      </span>
                    </div>
                    
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleRefreshSingle(site.id)}
                        className="p-1.5 hover:bg-slate-200 text-slate-500 hover:text-slate-800 rounded-lg transition-colors cursor-pointer"
                        title="Reload viewport"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 7.89M9 11l3-3m0 0l3 3m-3-3v12" />
                        </svg>
                      </button>

                      <a
                        href={site.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 hover:bg-slate-200 text-slate-500 hover:text-slate-800 rounded-lg transition-colors flex items-center justify-center cursor-pointer"
                        title="Open in new tab"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </a>
                    </div>
                  </div>

                  {/* Frame */}
                  <div className="flex-1 bg-slate-50 relative">
                    <iframe
                      key={`${site.id}-${reloadVal}`}
                      src={site.url}
                      className="w-full h-full border-none bg-white"
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* Background tab mode controls */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Main control panel */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold text-slate-850">Background Tabs Control Panel</h3>
              <p className="text-xs text-slate-400 mt-1">
                Open {INITIAL_SITES.length} dedicated browser windows. They will reload in the background every {refreshInterval} seconds without triggering iframe security blocking.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="space-y-1 text-center sm:text-left">
                <span className="text-xs font-bold text-slate-450 uppercase tracking-wider block">Attachment Status</span>
                <span className={`text-sm font-extrabold flex items-center justify-center sm:justify-start gap-1.5 ${
                  tabsOpened ? 'text-emerald-600' : 'text-amber-600'
                }`}>
                  <span className={`w-2.5 h-2.5 rounded-full ${tabsOpened ? 'bg-emerald-600 animate-pulse' : 'bg-amber-600'}`} />
                  {tabsOpened ? 'TABS LAUNCHED & SYNCED' : 'TABS DISCONNECTED'}
                </span>
              </div>

              <button
                onClick={handleOpenTabs}
                className="w-full sm:w-auto px-5 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-lg text-sm transition-all shadow-none cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.98]"
              >
                <span>📂</span> Launch Marketplace Tabs
              </button>
            </div>

            {/* List of target tabs */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider select-none">Target Marketplaces</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {INITIAL_SITES.map(site => (
                  <div key={site.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50 flex items-center justify-between group hover:border-slate-350 transition-all">
                    <div className="space-y-1">
                      <span className="text-sm font-bold text-slate-800">{site.name}</span>
                      <a 
                        href={site.url} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="text-[10px] text-slate-400 font-medium hover:underline block truncate max-w-[160px]"
                      >
                        {site.url}
                      </a>
                    </div>
                    <button
                      onClick={() => handleRefreshSingle(site.id)}
                      className="px-2.5 py-1.5 border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-100 rounded-lg text-xs font-bold text-slate-700 cursor-pointer shadow-none flex items-center gap-1"
                      title="Reload tab"
                    >
                      <span>🔄</span> Reload
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Logs console */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col h-[480px]">
            <div className="border-b border-slate-800 pb-3 mb-4 select-none">
              <h4 className="text-xs font-bold text-slate-450 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync Console Log
              </h4>
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-1.5 font-mono text-[11px] text-slate-450 leading-relaxed scrollbar-thin select-all">
              {logMessages.length === 0 ? (
                <div className="text-slate-600 italic text-center py-20">Console idle. Waiting for reloads...</div>
              ) : (
                logMessages.map((log, idx) => (
                  <div 
                    key={idx} 
                    className={`${idx === 0 ? 'text-emerald-450 font-bold' : 'text-slate-500'}`}
                  >
                    {log}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
