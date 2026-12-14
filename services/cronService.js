const cron = require('node-cron');
const fs = require('fs');
const path = require('path');
const { getBCVRate } = require('./bcv');
const { getBinanceRate } = require('./binance');
const { broadcastNotification } = require('../utils/pushNotifications');
const { cleanupExpiredMessages } = require('./chatService');
const { sendDueDateReminders } = require('./financeService');

const HISTORY_FILE = path.join(__dirname, '../history.json');
let jobsInitialized = false;
let lastBinancePushAt = 0;

const BINANCE_PUSH_COOLDOWN_MS = parseInt(process.env.BINANCE_NOTIFY_COOLDOWN_MIN || '15', 10) * 60 * 1000;
const BINANCE_PUSH_MIN_DIFF = parseFloat(process.env.BINANCE_NOTIFY_DIFF || '1.0');
const BINANCE_PUSH_MIN_PCT = parseFloat(process.env.BINANCE_NOTIFY_PCT || '0.25');

const formatVe = (num) => Number(num).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatDelta = (curr, prev) => {
    if (!prev || prev <= 0) return '';
    const diff = curr - prev;
    const pct = (diff / prev) * 100;
    const sign = diff >= 0 ? '+' : '';
    const arrow = diff >= 0 ? '📈' : '📉';
    return ` ${arrow} (antes ${formatVe(prev)} Bs · ${sign}${pct.toFixed(2)}%)`;
};

const getCaracasDateKey = (date = new Date()) => {
    try {
        return new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Caracas',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(date);
    } catch {
        return date.toISOString().split('T')[0];
    }
};

const readHistorySafe = () => {
    if (!fs.existsSync(HISTORY_FILE)) return [];
    try {
        const parsed = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        console.warn('⚠️ Could not parse history.json, starting fresh:', e.message);
        return [];
    }
};

const checkAndLogRate = async (forceBCV = false) => {
    console.log(`⏰ [${new Date().toLocaleTimeString('es-VE', { timeZone: "America/Caracas" })}] Checking for Rate Updates... (BCV Force: ${forceBCV})`);
    try {
        const [bcvData, binanceData] = await Promise.all([
            forceBCV ? getBCVRate().catch(e => { console.error("BCV Fetch Error:", e.message); return null; }) : Promise.resolve(null),
            getBinanceRate().catch(e => { console.error("Binance Fetch Error:", e.message); return null; })
        ]);

        let history = readHistorySafe();
        const lastEntry = history.length > 0 ? history[history.length - 1] : null;

        const newBinanceRate = binanceData ? binanceData.rate : 0;
        const lastBinanceRate = lastEntry?.rates?.binance?.usd?.rate || 0;
        const binanceChanged = newBinanceRate > 0 && Math.abs(newBinanceRate - lastBinanceRate) > 0.001;

        let shouldUpdate = binanceChanged;
        let bcvUsdUpdated = false;
        let bcvEurUpdated = false;
        let prevBcvUsd = lastEntry?.rates?.bdv?.usd?.rate || 0;
        let prevBcvEur = lastEntry?.rates?.bdv?.eur?.rate || 0;

        const todayKey = getCaracasDateKey();
        const updateEntry = lastEntry
            ? { ...lastEntry, rates: { ...(lastEntry.rates || {}) } }
            : {
                timestamp: new Date().toISOString(),
                date: todayKey,
                rates: {}
            };

        if (bcvData && bcvData.usd && bcvData.usd.rate) {
            const newBCVRate = bcvData.usd.rate;
            const newEurRate = bcvData.eur?.rate || 0;
            const lastValueDate = lastEntry ? lastEntry.value_date : '';
            const valueDateChanged = bcvData.value_date && bcvData.value_date !== lastValueDate;
            const usdChanged = Math.abs(newBCVRate - prevBcvUsd) > 0.0001;
            const eurChanged = newEurRate > 0 && Math.abs(newEurRate - prevBcvEur) > 0.0001;

            if (usdChanged || eurChanged || valueDateChanged) {
                console.log(`[CRON] BCV Changed! USD: ${newBCVRate} | EUR: ${newEurRate} | Date: ${bcvData.value_date}`);
                updateEntry.value_date = bcvData.value_date || updateEntry.date;
                updateEntry.rates.bdv = {
                    usd: { rate: newBCVRate },
                    eur: { rate: newEurRate }
                };
                shouldUpdate = true;
                bcvUsdUpdated = usdChanged || valueDateChanged;
                bcvEurUpdated = eurChanged;
            }
        }

        if (binanceChanged) {
            console.log(`[CRON] Binance Changed! Rate: ${newBinanceRate}`);
            updateEntry.rates.binance = { usd: { rate: newBinanceRate } };
            shouldUpdate = true;
        }

        if (shouldUpdate) {
            updateEntry.timestamp = new Date().toISOString();

            let dateKey = todayKey;
            if (bcvData && bcvData.value_date) {
                const months = { 'enero': '01', 'febrero': '02', 'marzo': '03', 'abril': '04', 'mayo': '05', 'junio': '06', 'julio': '07', 'agosto': '08', 'septiembre': '09', 'octubre': '10', 'noviembre': '11', 'diciembre': '12' };
                try {
                    const parts = (bcvData.value_date.split(',')[1]?.trim() || bcvData.value_date).split(/\s+/);
                    if (parts.length >= 3) {
                        const m = months[parts[1].toLowerCase()];
                        if (m && parts[2]) dateKey = `${parts[2]}-${m}-${parts[0].padStart(2, '0')}`;
                    }
                } catch (e) { }
            }
            updateEntry.date = dateKey;

            if (history.length > 0 && history[history.length - 1].date === dateKey) {
                history[history.length - 1] = updateEntry;
            } else {
                history.push(updateEntry);
            }

            if (history.length > 100) history = history.slice(-100);
            fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2));

            // 1) Push: BCV USD
            if (bcvUsdUpdated) {
                const newUsd = updateEntry.rates.bdv.usd.rate;
                const title = "💵 ¡El Dólar BCV ha cambiado!";
                const body = `Nueva tasa: ${formatVe(newUsd)} Bs${formatDelta(newUsd, prevBcvUsd)}\nFecha Valor: ${updateEntry.value_date}`;
                await broadcastNotification(title, body, {
                    type: 'bcv_usd',
                    currency: 'USD',
                    rate: newUsd,
                    prevRate: prevBcvUsd,
                    valueDate: updateEntry.value_date
                }, { tagKey: 'alert_bcv', accentColor: 'FF00E5FF' });
            }

            // 2) Push: BCV EUR
            if (bcvEurUpdated && updateEntry.rates?.bdv?.eur?.rate) {
                const newEur = updateEntry.rates.bdv.eur.rate;
                const title = "💶 ¡El Euro BCV ha cambiado!";
                const body = `Nueva tasa: ${formatVe(newEur)} Bs${formatDelta(newEur, prevBcvEur)}\nFecha Valor: ${updateEntry.value_date}`;
                await broadcastNotification(title, body, {
                    type: 'bcv_eur',
                    currency: 'EUR',
                    rate: newEur,
                    prevRate: prevBcvEur,
                    valueDate: updateEntry.value_date
                }, { tagKey: 'alert_eur', accentColor: 'FFFB923C' });
            }

            // 3) Push: Binance P2P (with anti-spam threshold & cooldown)
            if (binanceChanged && lastBinanceRate > 0) {
                const diffAbs = Math.abs(newBinanceRate - lastBinanceRate);
                const diffPct = (diffAbs / lastBinanceRate) * 100;
                const cooldownPassed = (Date.now() - lastBinancePushAt) >= BINANCE_PUSH_COOLDOWN_MS;

                if ((diffAbs >= BINANCE_PUSH_MIN_DIFF || diffPct >= BINANCE_PUSH_MIN_PCT) && cooldownPassed) {
                    lastBinancePushAt = Date.now();
                    const title = "🟡 ¡Ha cambiado Binance P2P!";
                    const body = `Nuevo promedio USDT: ${formatVe(newBinanceRate)} Bs${formatDelta(newBinanceRate, lastBinanceRate)}`;
                    await broadcastNotification(title, body, {
                        type: 'binance_p2p',
                        currency: 'USDT',
                        rate: newBinanceRate,
                        prevRate: lastBinanceRate
                    }, { tagKey: 'alert_binance', accentColor: 'FFF0B90B' });
                }
            } else if (binanceChanged && lastBinanceRate === 0) {
                lastBinancePushAt = Date.now();
            }
        } else {
            console.log("ℹ️ No significant changes detected.");
        }

    } catch (e) {
        console.error('Error in checkAndLogRate:', e);
    }
};

const setupCronJobs = () => {
    if (jobsInitialized) {
        console.log('ℹ️ Cron jobs already initialized, skipping duplicate setup.');
        return;
    }
    jobsInitialized = true;

    const timezone = "America/Caracas";

    // 1. Binance Check: every 2 minutes
    cron.schedule('*/2 * * * *', async () => {
        await checkAndLogRate(false);
    }, { scheduled: true, timezone });

    // 2. BCV Check: every hour at minute 0 + cleanup expired (>24h) chat messages
    cron.schedule('0 * * * *', async () => {
        console.log("🕒 Hourly BCV sync & chat 24h cleanup triggered...");
        await Promise.all([
            checkAndLogRate(true),
            cleanupExpiredMessages()
        ]);
    }, { scheduled: true, timezone });

    // 3. Finance due-date reminders: every 6 hours (Caracas time) for <=2 days remaining and overdue installments
    cron.schedule('0 */6 * * *', async () => {
        console.log('📅 Checking finance due-date reminders (every 6h)...');
        await sendDueDateReminders();
    }, { scheduled: true, timezone });

    // Initial run (Force both + chat cleanup + due reminders check)
    checkAndLogRate(true);
    cleanupExpiredMessages();
    sendDueDateReminders();
};

module.exports = { setupCronJobs, checkAndLogRate };
