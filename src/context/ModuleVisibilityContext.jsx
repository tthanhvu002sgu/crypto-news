import React, { createContext, useContext, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { MODULES_CONFIG } from '../config/modulesConfig';
import { DEFAULT_MODULE_WIDTHS, isModuleWidth, sanitizeModuleWidths } from '../config/moduleWidths.js';

export { MODULES_CONFIG };

const STORAGE_KEY = 'app-hidden-modules';
const ORDER_STORAGE_KEY = 'app-module-orders';
const WIDTH_STORAGE_KEY = 'app-module-widths';
const LAYOUT_API_ENDPOINT = '/api/layout';

export const DEFAULT_MODULE_ORDERS = {
  sidebar: ['sidebar_derivatives', 'sidebar_macro', 'sidebar_onchain'],
  dash_sections: [
    'dash_sec1',
    'dash_options_regime',
    'dash_sec2',
  ],
  dash_risk_subpair: ['dash_adl_stress', 'dash_oi_baseline_90d'],
  dash_sec1: ['dash_macro', 'dash_stablecoin_supply', 'dash_correlation_matrix'],
  dash_sec2: ['dash_etf_pair', 'dash_cme_cot', 'dash_dat_mnav', 'dash_btc_supply', 'dash_macro_valuator'],
  dash_etf_pair: ['dash_etf_holdings', 'dash_etf_flows'],
  hft_main: [
    'dash_risk_cluster',
    'hft_capital_flow',
    'hft_cvd',
    'hft_vpin',
    'hft_spot_pressure',
    'hft_ls_oi_pair',
    'hft_whale_walls',
    'hft_orderbook',
    'hft_multi_funding',
    'hft_liquidations',
  ],
  hft_ls_oi_pair: ['dash_ls_chart', 'dash_oi_chart'],
};

const HORIZONTAL_GROUPS = new Set(['dash_etf_pair', 'dash_risk_subpair', 'hft_ls_oi_pair']);
const EXPAND_WHEN_ALONE = ['dash_risk_subpair', 'hft_ls_oi_pair'];

function saveWidthsToStorage(widths) {
  try {
    localStorage.setItem(WIDTH_STORAGE_KEY, JSON.stringify(widths));
  } catch (e) {
    console.error('Error saving module widths to localStorage:', e);
  }
}

const MODULE_GROUP_ALIASES = {
  hft_leverage_stress: { groupKey: 'hft_main', itemId: 'dash_risk_cluster' },
};

function filterHiddenModules(saved) {
  return Array.isArray(saved) ? saved.filter((id) => Object.hasOwn(MODULES_CONFIG, id)) : [];
}

function mergeOrdersWithDefaults(saved) {
  const merged = {};
  for (const [groupKey, defaultList] of Object.entries(DEFAULT_MODULE_ORDERS)) {
    const savedList = Array.isArray(saved?.[groupKey]) ? saved[groupKey] : [];
    const validSaved = [...new Set(savedList.map((id) =>
      groupKey === 'hft_main' && id === 'hft_heatmap_whale_pair' ? 'hft_whale_walls' : id
    ))].filter((id) => defaultList.includes(id));
    if (groupKey === 'hft_main' && !validSaved.includes('dash_risk_cluster')) {
      validSaved.unshift('dash_risk_cluster');
    }
    if (groupKey === 'dash_sec1' && validSaved.includes('dash_macro') && !validSaved.includes('dash_stablecoin_supply')) {
      validSaved.splice(validSaved.indexOf('dash_macro') + 1, 0, 'dash_stablecoin_supply');
    }
    if (groupKey === 'dash_sec2' && validSaved.includes('dash_cme_cot') && !validSaved.includes('dash_dat_mnav')) {
      validSaved.splice(validSaved.indexOf('dash_cme_cot') + 1, 0, 'dash_dat_mnav');
    }
    const missing = defaultList.filter((id) => !validSaved.includes(id));
    merged[groupKey] = [...validSaved, ...missing];
  }
  return merged;
}

export function getGroupForModule(moduleId) {
  if (!moduleId) return null;
  if (MODULE_GROUP_ALIASES[moduleId]) {
    const { groupKey, itemId } = MODULE_GROUP_ALIASES[moduleId];
    return { groupKey, itemId, isHorizontal: HORIZONTAL_GROUPS.has(groupKey) };
  }
  for (const [groupKey, list] of Object.entries(DEFAULT_MODULE_ORDERS)) {
    if (list.includes(moduleId)) {
      return { groupKey, itemId: moduleId, isHorizontal: HORIZONTAL_GROUPS.has(groupKey) };
    }
  }
  return null;
}

const ModuleVisibilityContext = createContext();

export function ModuleVisibilityProvider({ children }) {
  const [hiddenModules, setHiddenModules] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return filterHiddenModules(saved ? JSON.parse(saved) : null);
    } catch (e) {
      console.error('Error loading hidden modules from localStorage:', e);
      return [];
    }
  });

  const [moduleOrders, setModuleOrders] = useState(() => {
    try {
      const saved = localStorage.getItem(ORDER_STORAGE_KEY);
      return mergeOrdersWithDefaults(saved ? JSON.parse(saved) : null);
    } catch (e) {
      console.error('Error loading module orders from localStorage:', e);
      return mergeOrdersWithDefaults(null);
    }
  });

  const [isEditLayoutMode, setIsEditLayoutMode] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState('idle');
  const [moduleWidths, setModuleWidths] = useState(() => {
    try {
      return sanitizeModuleWidths(JSON.parse(localStorage.getItem(WIDTH_STORAGE_KEY)));
    } catch (e) {
      console.error('Error loading module widths from localStorage:', e);
      return {};
    }
  });

  const hiddenModulesRef = useRef(hiddenModules);
  const moduleOrdersRef = useRef(moduleOrders);
  const moduleWidthsRef = useRef(moduleWidths);
  const isRemoteConfiguredRef = useRef(true);
  const hasUserEditedRef = useRef(false);
  const syncTimerRef = useRef(null);
  const cloudSaveRef = useRef(Promise.resolve());

  useEffect(() => {
    hiddenModulesRef.current = hiddenModules;
  }, [hiddenModules]);

  useEffect(() => {
    moduleOrdersRef.current = moduleOrders;
  }, [moduleOrders]);

  const saveToStorage = (list) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.error('Error saving hidden modules to localStorage:', e);
    }
  };

  const saveOrdersToStorage = (orders) => {
    try {
      localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(orders));
    } catch (e) {
      console.error('Error saving module orders to localStorage:', e);
    }
  };

  const pushLayoutToCloud = useCallback(async (nextHidden, nextOrders, nextWidths) => {
    if (!isRemoteConfiguredRef.current) return;
    setCloudSyncStatus('syncing');
    try {
      const res = await fetch(LAYOUT_API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hiddenModules: nextHidden,
          moduleOrders: nextOrders,
          moduleWidths: nextWidths,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        isRemoteConfiguredRef.current = false;
        setCloudSyncStatus('local');
        return;
      }
      const data = await res.json();
      if (data?.configured === false) {
        isRemoteConfiguredRef.current = false;
        setCloudSyncStatus('local');
        return;
      }
      setCloudSyncStatus('synced');
    } catch (e) {
      console.warn('Cloud layout sync failed (falling back to localStorage):', e);
      setCloudSyncStatus('local');
    }
  }, []);

  const queueCloudSave = useCallback(() => {
    cloudSaveRef.current = cloudSaveRef.current.then(() => (
      pushLayoutToCloud(hiddenModulesRef.current, moduleOrdersRef.current, moduleWidthsRef.current)
    ));
    return cloudSaveRef.current;
  }, [pushLayoutToCloud]);

  const scheduleCloudSync = useCallback((nextHidden, nextOrders) => {
    hasUserEditedRef.current = true;
    hiddenModulesRef.current = nextHidden;
    moduleOrdersRef.current = nextOrders;
    if (!isRemoteConfiguredRef.current) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(queueCloudSave, 250);
  }, [queueCloudSave]);

  useEffect(() => {
    let cancelled = false;

    async function hydrateFromCloud() {
      try {
        const res = await fetch(LAYOUT_API_ENDPOINT, { cache: 'no-store' });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          isRemoteConfiguredRef.current = false;
          if (!cancelled) setCloudSyncStatus('local');
          return;
        }

        const data = await res.json();
        if (!data?.configured) {
          isRemoteConfiguredRef.current = false;
          if (!cancelled) setCloudSyncStatus('local');
          return;
        }

        if (cancelled || hasUserEditedRef.current) return;

        if (data.layout) {
          const remoteHidden = filterHiddenModules(data.layout.hiddenModules);
          const remoteOrders = mergeOrdersWithDefaults(data.layout.moduleOrders);
          const remoteWidths = sanitizeModuleWidths(data.layout.moduleWidths);
          hiddenModulesRef.current = remoteHidden;
          moduleOrdersRef.current = remoteOrders;
          moduleWidthsRef.current = remoteWidths;
          setHiddenModules(remoteHidden);
          setModuleOrders(remoteOrders);
          setModuleWidths(remoteWidths);
          saveToStorage(remoteHidden);
          saveOrdersToStorage(remoteOrders);
          saveWidthsToStorage(remoteWidths);
          setCloudSyncStatus('synced');
        } else {
          // Seed cloud DB on first run if current device already has local customizations
          const localHasHidden = hiddenModulesRef.current.length > 0;
          const localHasCustomOrder = Object.entries(DEFAULT_MODULE_ORDERS).some(
            ([groupKey, defaultList]) => {
              const current = moduleOrdersRef.current[groupKey] || defaultList;
              return current.length !== defaultList.length || current.some((id, idx) => id !== defaultList[idx]);
            }
          );
          if (localHasHidden || localHasCustomOrder || Object.keys(moduleWidthsRef.current).length > 0) {
            await queueCloudSave();
          } else {
            setCloudSyncStatus('synced');
          }
        }
      } catch {
        isRemoteConfiguredRef.current = false;
        if (!cancelled) setCloudSyncStatus('local');
      }
    }

    hydrateFromCloud();

    return () => {
      cancelled = true;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, [queueCloudSave]);

  const hideModule = useCallback((id) => {
    setHiddenModules((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      saveToStorage(next);
      scheduleCloudSync(next, moduleOrdersRef.current);
      return next;
    });
  }, [scheduleCloudSync]);

  const showModule = useCallback((id) => {
    setHiddenModules((prev) => {
      if (!prev.includes(id)) return prev;
      const next = prev.filter((mId) => mId !== id);
      saveToStorage(next);
      scheduleCloudSync(next, moduleOrdersRef.current);
      return next;
    });
  }, [scheduleCloudSync]);

  const showAllModules = useCallback(() => {
    setHiddenModules([]);
    saveToStorage([]);
    scheduleCloudSync([], moduleOrdersRef.current);
  }, [scheduleCloudSync]);

  const isModuleHidden = useCallback((id) => {
    return hiddenModules.includes(id);
  }, [hiddenModules]);

  const getModuleWidth = useCallback((id) => {
    if (!Object.hasOwn(DEFAULT_MODULE_WIDTHS, id)) return undefined;
    if (moduleWidths[id]) return moduleWidths[id];
    const pair = EXPAND_WHEN_ALONE.find((groupKey) => DEFAULT_MODULE_ORDERS[groupKey].includes(id));
    if (pair && DEFAULT_MODULE_ORDERS[pair].some((otherId) => otherId !== id && isModuleHidden(otherId))) {
      return 'full';
    }
    return DEFAULT_MODULE_WIDTHS[id];
  }, [moduleWidths, isModuleHidden]);

  const setModuleWidth = useCallback((id, width) => {
    if (!isModuleWidth(id, width) || moduleWidthsRef.current[id] === width) return;
    const next = { ...moduleWidthsRef.current, [id]: width };
    moduleWidthsRef.current = next;
    setModuleWidths(next);
    saveWidthsToStorage(next);
    scheduleCloudSync(hiddenModulesRef.current, moduleOrdersRef.current);
  }, [scheduleCloudSync]);

  const toggleEditLayoutMode = useCallback(() => {
    setIsEditLayoutMode((prev) => !prev);
  }, []);

  const getGroupOrder = useCallback((groupKey) => {
    return moduleOrders[groupKey] || DEFAULT_MODULE_ORDERS[groupKey] || [];
  }, [moduleOrders]);

  const moveModule = useCallback((groupKey, itemId, direction) => {
    setModuleOrders((prev) => {
      const current = prev[groupKey] || DEFAULT_MODULE_ORDERS[groupKey];
      if (!current) return prev;
      const idx = current.indexOf(itemId);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' || direction === 'left' || direction === -1 ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= current.length) return prev;
      const nextList = [...current];
      [nextList[idx], nextList[targetIdx]] = [nextList[targetIdx], nextList[idx]];
      const next = { ...prev, [groupKey]: nextList };
      saveOrdersToStorage(next);
      scheduleCloudSync(hiddenModulesRef.current, next);
      return next;
    });
  }, [scheduleCloudSync]);

  const reorderModule = useCallback((groupKey, sourceId, targetId) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    setModuleOrders((prev) => {
      const current = prev[groupKey] || DEFAULT_MODULE_ORDERS[groupKey];
      if (!current) return prev;
      const fromIdx = current.indexOf(sourceId);
      const toIdx = current.indexOf(targetId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const nextList = [...current];
      const [moved] = nextList.splice(fromIdx, 1);
      nextList.splice(toIdx, 0, moved);
      const next = { ...prev, [groupKey]: nextList };
      saveOrdersToStorage(next);
      scheduleCloudSync(hiddenModulesRef.current, next);
      return next;
    });
  }, [scheduleCloudSync]);

  const resetModuleOrders = useCallback(() => {
    const defaults = mergeOrdersWithDefaults(null);
    setModuleOrders(defaults);
    try {
      localStorage.removeItem(ORDER_STORAGE_KEY);
    } catch (e) {
      console.error('Error removing module orders from localStorage:', e);
    }
    scheduleCloudSync(hiddenModulesRef.current, defaults);
  }, [scheduleCloudSync]);

  const hasCustomOrder = useMemo(() => {
    return Object.entries(DEFAULT_MODULE_ORDERS).some(([groupKey, defaultList]) => {
      const current = moduleOrders[groupKey] || defaultList;
      return current.length !== defaultList.length || current.some((id, idx) => id !== defaultList[idx]);
    });
  }, [moduleOrders]);

  const value = {
    hiddenModules,
    hideModule,
    showModule,
    showAllModules,
    isModuleHidden,
    getModuleWidth,
    setModuleWidth,
    MODULES_CONFIG,
    moduleOrders,
    isEditLayoutMode,
    setIsEditLayoutMode,
    toggleEditLayoutMode,
    getGroupOrder,
    moveModule,
    reorderModule,
    resetModuleOrders,
    hasCustomOrder,
    getGroupForModule,
    cloudSyncStatus,
  };

  return (
    <ModuleVisibilityContext.Provider value={value}>
      {children}
    </ModuleVisibilityContext.Provider>
  );
}

export function useModuleVisibility() {
  const context = useContext(ModuleVisibilityContext);
  if (!context) {
    throw new Error('useModuleVisibility must be used within a ModuleVisibilityProvider');
  }
  return context;
}
