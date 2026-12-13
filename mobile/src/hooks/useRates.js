import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

// API URL - Keep consistent with original
const API_URL = 'https://tasas-backend.onrender.com/api/rates';

const RATES_CACHE_KEY = 'rates_cache_v2';
const CACHE_TTL = 15 * 60 * 1000; // 15 Minutos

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
    const [date, setDate] = useState('');
    const [valueDate, setValueDate] = useState('');
    const [lastUpdated, setLastUpdated] = useState('');
    const [refreshing, setRefreshing] = useState(false);

    const updateDate = () => {
        const now = new Date();
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        setDate(now.toLocaleDateString('es-ES', options).toUpperCase());
    };

    async function fetchRates(forceRefresh = false) {
        if (forceRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        try {
            // 1. Intentar cargar del caché local (Solo si no es refresh forzado)
            if (!forceRefresh) {
                const cached = await AsyncStorage.getItem(RATES_CACHE_KEY);
                if (cached) {
                    const { rates: cachedRates, timestamp } = JSON.parse(cached);
                    const age = Date.now() - timestamp;

                    if (age < CACHE_TTL && cachedRates) {
                        setRates(prev => prev || cachedRates);
                        const d = new Date(timestamp);
                        setLastUpdated(prev => prev || d.toLocaleString('es-VE', { hour: 'numeric', minute: 'numeric', hour12: true }));
                        return;
                    }
                }
            }

            // 2. Si no hay caché o expiró (o forzamos), buscar del servidor
            const response = await axios.get(API_URL, { timeout: 30000 });
            const newRates = response.data.rates;
            if (newRates) {
                setRates(prev => forceRefresh ? newRates : (prev || newRates));
                if (newRates?.bdv?.value_date) {
                    setValueDate(prev => prev || newRates.bdv.value_date);
                }
            }

            if (response.data.timestamp) {
                const d = new Date(response.data.timestamp);
                setLastUpdated(d.toLocaleString('es-VE', { hour: 'numeric', minute: 'numeric', hour12: true }));
            }

            // 3. Guardar en caché local
            await AsyncStorage.setItem(RATES_CACHE_KEY, JSON.stringify({
                rates: newRates,
                timestamp: Date.now()
            }));

        } catch (e) {
            console.log('Error fetching rates:', e);
        }
    }

    async function fetchHistory() {
        try {
            const url = `${API_URL.replace('/rates', '/history')}`;
            const response = await axios.get(url);
            setHistory(response.data);
        } catch (e) {
            console.log('Error fetching history:', e.message);
        }
    }

    const onRefresh = async () => {
        setRefreshing(true);
        await Promise.all([fetchRates(true), fetchHistory()]);
        setRefreshing(false);
    };

    // Process active rate when history updates
    useEffect(() => {
        if (!history || history.length === 0) return;

        // --- 7:00 AM Logic (local time) ---
        const now = new Date();
        const currentHour = now.getHours();
        let effectiveDateObj = new Date(now);

        // If before 7 AM, we are still on the "previous" active date in terms of market opening
        if (currentHour < 7) {
            effectiveDateObj.setDate(effectiveDateObj.getDate() - 1);
        }
        const effectiveToday = toLocalDateKey(effectiveDateObj);

        // Find latest where date <= effectiveToday
        const activeItem = [...history]
            .filter(item => {
                const dateSource = item.date || (item.timestamp ? item.timestamp.split('T')[0] : null);
                return dateSource && dateSource <= effectiveToday;
            })
            .pop();

        if (activeItem && activeItem.rates) {
            setRates(activeItem.rates);
            if (activeItem.value_date) setValueDate(activeItem.value_date);
            if (activeItem.timestamp) {
                const d = new Date(activeItem.timestamp);
                setLastUpdated(d.toLocaleString('es-VE', { hour: 'numeric', minute: 'numeric', hour12: true }));
            }
        }

        // Finalize loading once we have processed history
        setLoading(false);
    }, [history]);

    useEffect(() => {
        fetchRates();
        fetchHistory();
        updateDate();

        // Safety fallback: if history fails or is slow, don't leave user hanging forever
        const timer = setTimeout(() => {
            setLoading(false);
        }, 10000);

        return () => clearTimeout(timer);
    }, []);

    return {
        rates,
        loading,
        history,
        date,
        valueDate,
        lastUpdated,
        refreshing,
        onRefresh
    };
};
