import { useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OneSignal } from 'react-native-onesignal';

const ALERT_PREFS_KEY = 'alert_prefs_v1';
const PRICE_TARGET_KEY = 'price_target_v1';

const DEFAULT_PREFS = {
    alert_bcv: true,
    alert_eur: true,
    alert_binance: true,
    alert_updates: true,
};

export const useAlertSettings = (rates) => {
    const [prefs, setPrefs] = useState(DEFAULT_PREFS);
    const [priceTarget, setPriceTarget] = useState({
        active: false,
        currency: 'binance', // 'bcv_usd' | 'bcv_eur' | 'binance'
        operator: 'above',   // 'above' | 'below'
        target: '',
    });

    const syncOneSignalTags = useCallback((nextPrefs) => {
        try {
            OneSignal.User.addTags({
                alert_bcv: String(Boolean(nextPrefs.alert_bcv)),
                alert_eur: String(Boolean(nextPrefs.alert_eur)),
                alert_binance: String(Boolean(nextPrefs.alert_binance)),
                alert_updates: String(Boolean(nextPrefs.alert_updates)),
            });
        } catch (e) {
            console.log('OneSignal tag sync skipped:', e?.message);
        }
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const [savedPrefs, savedTarget] = await Promise.all([
                    AsyncStorage.getItem(ALERT_PREFS_KEY),
                    AsyncStorage.getItem(PRICE_TARGET_KEY),
                ]);
                if (savedPrefs) {
                    const parsed = { ...DEFAULT_PREFS, ...JSON.parse(savedPrefs) };
                    setPrefs(parsed);
                    syncOneSignalTags(parsed);
                } else {
                    syncOneSignalTags(DEFAULT_PREFS);
                }
                if (savedTarget) {
                    setPriceTarget(prev => ({ ...prev, ...JSON.parse(savedTarget) }));
                }
            } catch (e) {
                console.log('Error loading alert settings:', e?.message);
            }
        })();
    }, [syncOneSignalTags]);

    const togglePref = useCallback(async (key) => {
        setPrefs(prev => {
            const next = { ...prev, [key]: !prev[key] };
            AsyncStorage.setItem(ALERT_PREFS_KEY, JSON.stringify(next)).catch(() => {});
            syncOneSignalTags(next);
            return next;
        });
    }, [syncOneSignalTags]);

    const savePriceTarget = useCallback(async (nextTarget) => {
        setPriceTarget(nextTarget);
        try {
            await AsyncStorage.setItem(PRICE_TARGET_KEY, JSON.stringify(nextTarget));
        } catch (e) {
            console.log('Error saving price target:', e?.message);
        }
    }, []);

    const triggeredTarget = useMemo(() => {
        if (!priceTarget?.active || !rates) return null;
        const targetVal = parseFloat(String(priceTarget.target).replace(',', '.'));
        if (!Number.isFinite(targetVal) || targetVal <= 0) return null;

        let currentRate = 0;
        let label = '';
        if (priceTarget.currency === 'bcv_usd') {
            currentRate = parseFloat(rates?.bdv?.usd?.rate) || 0;
            label = 'Dólar BCV';
        } else if (priceTarget.currency === 'bcv_eur') {
            currentRate = parseFloat(rates?.bdv?.eur?.rate) || 0;
            label = 'Euro BCV';
        } else {
            currentRate = parseFloat(rates?.binance?.usd?.rate) || 0;
            label = 'Binance P2P';
        }

        if (currentRate <= 0) return null;
        const hit = priceTarget.operator === 'above'
            ? currentRate >= targetVal
            : currentRate <= targetVal;

        return hit ? { label, currentRate, targetVal, operator: priceTarget.operator } : null;
    }, [priceTarget, rates]);

    return {
        prefs,
        togglePref,
        priceTarget,
        savePriceTarget,
        triggeredTarget,
    };
};
