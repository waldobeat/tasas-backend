import { useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const BASE_API_URL = 'https://tasas-backend.onrender.com/api';
const RATES_CACHE_KEY = 'rates_cache_v3';
const HISTORY_CACHE_KEY = 'history_cache_v3';
const ALERTS_CACHE_KEY = 'alerts_cache_v1';
const CACHE_TTL = 5 * 60 * 1000; // 5 Minutos

const toLocalDateKey = (d = new Date()) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const useRates = () => {
    const [loading, setLoading] = useState(true);
    const [rates, setRates] = useState(null);
    const [history, setHistory] = useState([]);
    const [alerts, setAlerts] = useState([]);
    const [date, setDate] = useState('');
    const [valueDate, setValueDate] = useState('');
    const [lastUpdated, setLastUpdated] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const [isStale, setIsStale] = useState(false);

    const updateDate = useCallback(() => {
        const now = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        setDate(now.toLocaleDateString('es-ES', options).toUpperCase());
    }, []);

    const loadCached = useCallback(async () => {
        try {
            const [cachedRatesStr, cachedHistoryStr, cachedAlertsStr] = await Promise.all([
                AsyncStorage.getItem(RATES_CACHE_KEY),
                AsyncStorage.getItem(HISTORY_CACHE_KEY),
                AsyncStorage.getItem(ALERTS_CACHE_KEY),
            ]);

            if (cachedRatesStr) {
                const { rates: cr, timestamp } = JSON.parse(cachedRatesStr);
                if (cr) {
                    setRates(prev => prev || cr);
                    if (cr?.bdv?.value_date) setValueDate(prev => prev || cr.bdv.value_date);
                    if (timestamp) {
                        const d = new Date(timestamp);
                        setLastUpdated(prev => prev || d.toLocaleString('es-VE', { hour: 'numeric', minute: 'numeric', hour12: true }));
                    }
                    setLoading(false);
                }
            }

            if (cachedHistoryStr) {
                const ch = JSON.parse(cachedHistoryStr);
                if (Array.isArray(ch) && ch.length > 0) {
                    setHistory(prev => prev.length > 0 ? prev : ch);
                }
            }

            if (cachedAlertsStr) {
                const ca = JSON.parse(cachedAlertsStr);
                if (Array.isArray(ca)) {
                    setAlerts(prev => prev.length > 0 ? prev : ca);
                }
            }
        } catch (e) {
            console.log('Cache read error:', e?.message);
        }
    }, []);

    const fetchRates = useCallback(async (forceRefresh = false) => {
        try {
            if (!forceRefresh) {
                const cached = await AsyncStorage.getItem(RATES_CACHE_KEY);
                if (cached) {
                    const { timestamp } = JSON.parse(cached);
                    if (Date.now() - timestamp < CACHE_TTL) {
                        return;
                    }
                }
            }

            const url = forceRefresh ? `${BASE_API_URL}/rates?refresh=1` : `${BASE_API_URL}/rates`;
            const response = await axios.get(url, { timeout: 25000 });
            const newRates = response.data?.rates;

            if (newRates) {
                setRates(newRates);
                setIsStale(Boolean(response.data?.meta?.bcvStale || response.data?.meta?.binanceStale));
                if (newRates?.bdv?.value_date) {
                    setValueDate(newRates.bdv.value_date);
                }
                const ts = response.data?.timestamp || new Date().toISOString();
                const d = new Date(ts);
                setLastUpdated(d.toLocaleString('es-VE', { hour: 'numeric', minute: 'numeric', hour12: true }));

                await AsyncStorage.setItem(RATES_CACHE_KEY, JSON.stringify({
                    rates: newRates,
                    timestamp: Date.now()
                }));
            }
        } catch (e) {
            console.log('Error fetching rates:', e?.message);
            setIsStale(true);
        }
    }, []);

    const fetchHistory = useCallback(async () => {
        try {
            const response = await axios.get(`${BASE_API_URL}/history`, { timeout: 15000 });
            if (Array.isArray(response.data)) {
                setHistory(response.data);
                await AsyncStorage.setItem(HISTORY_CACHE_KEY, JSON.stringify(response.data));
            }
        } catch (e) {
            console.log('Error fetching history:', e?.message);
        }
    }, []);

    const fetchAlerts = useCallback(async () => {
        try {
            const response = await axios.get(`${BASE_API_URL}/alerts?limit=25`, { timeout: 12000 });
            if (Array.isArray(response.data?.alerts)) {
                setAlerts(response.data.alerts);
                await AsyncStorage.setItem(ALERTS_CACHE_KEY, JSON.stringify(response.data.alerts));
            }
        } catch (e) {
            console.log('Alerts endpoint not ready or offline:', e?.message);
        }
    }, []);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        updateDate();
        await Promise.all([fetchRates(true), fetchHistory(), fetchAlerts()]);
        setRefreshing(false);
    }, [fetchRates, fetchHistory, fetchAlerts, updateDate]);

    useEffect(() => {
        if (!history || history.length === 0) return;

        const now = new Date();
        const effectiveDateObj = new Date(now);
        if (now.getHours() < 7) {
            effectiveDateObj.setDate(effectiveDateObj.getDate() - 1);
        }
        const effectiveToday = toLocalDateKey(effectiveDateObj);

        const activeItem = [...history]
            .filter(item => {
                const dateSource = item.date || (item.timestamp ? item.timestamp.split('T')[0] : null);
                return dateSource && dateSource <= effectiveToday;
            })
            .pop();

        // Only hydrate from history if live rates haven't been loaded yet
        if (activeItem?.rates) {
            setRates(prev => prev || activeItem.rates);
            if (activeItem.value_date) setValueDate(prev => prev || activeItem.value_date);
        }
        setLoading(false);
    }, [history]);

    useEffect(() => {
        (async () => {
            updateDate();
            await loadCached();
            await Promise.all([fetchRates(false), fetchHistory(), fetchAlerts()]);
            setLoading(false);
        })();
    }, [loadCached, fetchRates, fetchHistory, fetchAlerts, updateDate]);

    // Derived metrics: spread, eurUsdRatio, and deltas vs previous distinct history entry
    const analytics = useMemo(() => {
        const bcvUsd = parseFloat(rates?.bdv?.usd?.rate) || 0;
        const bcvEur = parseFloat(rates?.bdv?.eur?.rate) || 0;
        const binanceUsd = parseFloat(rates?.binance?.usd?.rate) || 0;

        const spread = (bcvUsd > 0 && binanceUsd > 0)
            ? {
                diffBs: binanceUsd - bcvUsd,
                percentage: ((binanceUsd - bcvUsd) / bcvUsd) * 100
            }
            : null;

        const eurUsdRatio = (bcvUsd > 0 && bcvEur > 0) ? (bcvEur / bcvUsd) : null;

        const calcSeriesDelta = (extractor) => {
            const vals = (history || []).map(extractor).filter(v => Number.isFinite(v) && v > 0);
            if (vals.length < 2) return null;
            const prev = vals[vals.length - 2];
            const last = vals[vals.length - 1];
            return {
                diff: last - prev,
                pct: ((last - prev) / prev) * 100
            };
        };

        return {
            spread,
            eurUsdRatio,
            deltas: {
                bcvUsd: calcSeriesDelta(i => parseFloat(i?.rates?.bdv?.usd?.rate)),
                bcvEur: calcSeriesDelta(i => parseFloat(i?.rates?.bdv?.eur?.rate)),
                binanceUsd: calcSeriesDelta(i => parseFloat(i?.rates?.binance?.usd?.rate)),
            }
        };
    }, [rates, history]);

    return {
        rates,
        loading,
        history,
        alerts,
        date,
        valueDate,
        lastUpdated,
        refreshing,
        isStale,
        analytics,
        onRefresh,
        fetchAlerts
    };
};
