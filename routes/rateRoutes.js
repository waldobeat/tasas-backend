const express = require('express');
const fs = require('fs');
const path = require('path');
const { getBCVRate } = require('../services/bcv');
const { getBinanceRate } = require('../services/binance');
const { readAlerts } = require('../services/alertStore');
const cache = require('../services/cache');
const router = express.Router();

const HISTORY_FILE = path.join(__dirname, '../history.json');
const BCV_CACHE_KEY = 'rate_bcv';
const BINANCE_CACHE_KEY = 'rate_binance';
const BCV_TTL = 10 * 60 * 1000; // 10 min
const BINANCE_TTL = 2 * 60 * 1000; // 2 min

function readHistorySafe() {
    if (!fs.existsSync(HISTORY_FILE)) return [];
    try {
        const data = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

function getLatestHistoryFallback() {
    const history = readHistorySafe();
    return history.length > 0 ? history[history.length - 1] : null;
}

// --- RATES & HISTORY ---
router.get('/rates', async (req, res) => {
    try {
        const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

        let bcvData = !forceRefresh ? cache.get(BCV_CACHE_KEY) : null;
        let binanceData = !forceRefresh ? cache.get(BINANCE_CACHE_KEY) : null;
        let bcvFromCache = Boolean(bcvData);
        let binanceFromCache = Boolean(binanceData);

        const [fetchedBcv, fetchedBinance] = await Promise.all([
            bcvData ? Promise.resolve(null) : getBCVRate().catch(() => null),
            binanceData ? Promise.resolve(null) : getBinanceRate().catch(() => null)
        ]);

        if (fetchedBcv) {
            bcvData = fetchedBcv;
            cache.set(BCV_CACHE_KEY, bcvData, BCV_TTL);
        }
        if (fetchedBinance) {
            binanceData = fetchedBinance;
            cache.set(BINANCE_CACHE_KEY, binanceData, BINANCE_TTL);
        }

        let bcvStale = false;
        let binanceStale = false;

        if (!bcvData) {
            bcvData = cache.getStale(BCV_CACHE_KEY);
            if (bcvData) bcvStale = true;
        }
        if (!binanceData) {
            binanceData = cache.getStale(BINANCE_CACHE_KEY);
            if (binanceData) binanceStale = true;
        }

        if (!bcvData || !binanceData) {
            const fallback = getLatestHistoryFallback();
            if (!bcvData && fallback?.rates?.bdv) {
                bcvData = {
                    source: 'Banco Central de Venezuela (Respaldo)',
                    usd: { symbol: 'USD/VES', rate: fallback.rates.bdv.usd?.rate },
                    eur: { symbol: 'EUR/VES', rate: fallback.rates.bdv.eur?.rate },
                    last_updated: fallback.timestamp,
                    value_date: fallback.value_date
                };
                bcvStale = true;
            }
            if (!binanceData && fallback?.rates?.binance?.usd?.rate) {
                binanceData = {
                    rate: fallback.rates.binance.usd.rate,
                    last_updated: fallback.timestamp
                };
                binanceStale = true;
            }
        }

        const responseRates = { bdv: bcvData || null };
        if (binanceData) {
            responseRates.binance = {
                usd: {
                    rate: binanceData.rate,
                    min: binanceData.min,
                    max: binanceData.max,
                    last_updated: binanceData.last_updated
                }
            };
        }

        const bcvUsd = bcvData?.usd?.rate;
        const bcvEur = bcvData?.eur?.rate;
        const binanceUsd = binanceData?.rate;

        const spread = (bcvUsd && binanceUsd)
            ? {
                diffBs: Number((binanceUsd - bcvUsd).toFixed(4)),
                percentage: Number((((binanceUsd - bcvUsd) / bcvUsd) * 100).toFixed(2))
            }
            : null;

        const eurUsdRatio = (bcvUsd && bcvEur)
            ? Number((bcvEur / bcvUsd).toFixed(4))
            : null;

        res.json({
            rates: responseRates,
            spread,
            eurUsdRatio,
            meta: {
                bcvCached: bcvFromCache,
                binanceCached: binanceFromCache,
                bcvStale,
                binanceStale
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Error in /api/rates:', error);
        res.status(500).json({ error: 'Error fetching rates' });
    }
});

router.get('/history', async (req, res) => {
    try {
        const data = readHistorySafe();
        const sorted = [...data].sort((a, b) => {
            const da = a.date || a.timestamp || '';
            const db = b.date || b.timestamp || '';
            return da.localeCompare(db);
        });
        res.json(sorted);
    } catch (err) {
        res.status(500).json({ error: 'Error reading history' });
    }
});

router.get('/alerts', (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit || '25', 10) || 25, 50);
        const alerts = readAlerts();
        res.json({ alerts: alerts.slice(0, limit), total: alerts.length });
    } catch (err) {
        res.status(500).json({ error: 'Error reading alerts' });
    }
});

module.exports = router;
