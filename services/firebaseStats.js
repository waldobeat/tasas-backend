const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let firebaseAppSdk = null;
let firebaseDbSdk = null;
let loadError = null;

try {
    firebaseAppSdk = require('firebase-admin/app');
    firebaseDbSdk = require('firebase-admin/database');
} catch (err) {
    loadError = err.message;
    console.warn('⚠️ firebase-admin no está disponible; usando modo respaldo local:', err.message);
}

const STATS_FILE = path.join(__dirname, '../stats.json');
const DEFAULT_DATABASE_URL = 'https://latasa-2ae90-default-rtdb.firebaseio.com';
const PUBLIC_CACHE_TTL_MS = 20 * 1000;

let db = null;
let firebaseConnected = false;
let initAttempted = false;
let lastInitError = loadError;
let publicCache = { data: null, expiresAt: 0 };

function getCaracasDateKey(date = new Date()) {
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
}

function sanitizeKey(raw) {
    if (!raw || typeof raw !== 'string') return '';
    return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function tryParseJson(rawText) {
    let text = String(rawText || '').trim();
    if (!text) return null;

    // Strip accidental surrounding single/double quotes
    if ((text.startsWith("'") && text.endsWith("'")) || (text.startsWith('"') && text.endsWith('"'))) {
        try {
            const unwrapped = JSON.parse(text);
            if (typeof unwrapped === 'string') text = unwrapped.trim();
        } catch {
            text = text.slice(1, -1).trim();
        }
    }

    const jsonText = text.startsWith('{')
        ? text
        : Buffer.from(text, 'base64').toString('utf8').trim();

    let parsed;
    try {
        parsed = JSON.parse(jsonText);
    } catch (firstErr) {
        // Fallback if Render textarea inserted literal newlines inside string values
        const repaired = jsonText.replace(/\r?\n/g, ' ');
        parsed = JSON.parse(repaired);
    }

    if (parsed && typeof parsed.private_key === 'string') {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return parsed;
}

function parseServiceAccount() {
    const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (rawEnv && rawEnv.trim()) {
        try {
            return tryParseJson(rawEnv);
        } catch (err) {
            lastInitError = `Error parseando FIREBASE_SERVICE_ACCOUNT: ${err.message}`;
            console.error('❌', lastInitError);
            return null;
        }
    }

    const filePath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
    if (filePath) {
        const resolved = path.isAbsolute(filePath)
            ? filePath
            : path.join(__dirname, '..', filePath);
        if (fs.existsSync(resolved)) {
            try {
                return tryParseJson(fs.readFileSync(resolved, 'utf8'));
            } catch (err) {
                lastInitError = `Error leyendo FIREBASE_SERVICE_ACCOUNT_PATH: ${err.message}`;
                console.error('❌', lastInitError);
                return null;
            }
        }
    }

    lastInitError = 'FIREBASE_SERVICE_ACCOUNT no configurada';
    return null;
}

function initFirebase() {
    if (initAttempted) return db;
    initAttempted = true;

    if (!firebaseAppSdk || !firebaseDbSdk) {
        lastInitError = lastInitError || 'SDK de firebase-admin no cargado';
        return null;
    }

    const databaseURL = (process.env.FIREBASE_DATABASE_URL || DEFAULT_DATABASE_URL).trim();
    const serviceAccount = parseServiceAccount();

    if (!serviceAccount) {
        console.log('ℹ️', lastInitError, '— usando respaldo local (stats.json).');
        return null;
    }

    try {
        const { initializeApp, getApps, cert } = firebaseAppSdk;
        const { getDatabase } = firebaseDbSdk;

        const existingApps = getApps();
        const app = existingApps.length > 0
            ? existingApps[0]
            : initializeApp({
                credential: cert(serviceAccount),
                databaseURL
            });

        db = getDatabase(app);
        firebaseConnected = true;
        lastInitError = null;
        console.log(`✅ Firebase Realtime Database conectado (${databaseURL})`);
        return db;
    } catch (err) {
        lastInitError = `Error inicializando Firebase Admin: ${err.message}`;
        console.error('❌', lastInitError);
        db = null;
        firebaseConnected = false;
        return null;
    }
}

function readLocalStats() {
    const defaults = {
        apk_downloads: 0,
        uptodown_clicks: 0,
        web_visits: 0,
        web_unique_visitors: 0,
        video_plays: 0,
        app_opens: 0,
        app_unique_devices: 0,
        app_likes: 0
    };
    try {
        if (fs.existsSync(STATS_FILE)) {
            const parsed = JSON.parse(fs.readFileSync(STATS_FILE, 'utf8'));
            return { ...defaults, ...parsed };
        }
    } catch (err) {
        console.warn('⚠️ Error leyendo stats.json:', err.message);
    }
    return defaults;
}

function incrementLocalField(field) {
    try {
        const stats = readLocalStats();
        stats[field] = (stats[field] || 0) + 1;
        fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2));
        return stats;
    } catch (err) {
        console.warn('⚠️ Error guardando stats.json:', err.message);
        return null;
    }
}

function invalidateCache() {
    publicCache.expiresAt = 0;
}

async function trackUniqueEntity(bucket, entityId, uniqueField, extraMeta = {}) {
    const database = initFirebase();
    const cleanId = sanitizeKey(entityId);
    if (!database || !cleanId || !firebaseDbSdk) return;

    const today = getCaracasDateKey();
    const nowIso = new Date().toISOString();
    const entityRef = database.ref(`stats/visitors/${bucket}/${cleanId}`);

    let isNewOverall = false;
    let isNewToday = false;

    const result = await entityRef.transaction((current) => {
        if (!current) {
            isNewOverall = true;
            isNewToday = true;
            return {
                firstSeen: nowIso,
                lastSeen: nowIso,
                lastDay: today,
                count: 1,
                ...extraMeta
            };
        }
        isNewOverall = false;
        isNewToday = current.lastDay !== today;
        return {
            ...current,
            ...extraMeta,
            lastSeen: nowIso,
            lastDay: today,
            count: (current.count || 0) + 1
        };
    });

    if (result.committed && (isNewOverall || isNewToday)) {
        const inc = firebaseDbSdk.ServerValue.increment(1);
        const updates = {};
        if (isNewOverall) {
            updates[`totals/${uniqueField}`] = inc;
        }
        if (isNewToday) {
            updates[`daily/${today}/${uniqueField}`] = inc;
        }
        await database.ref('stats').update(updates);
        invalidateCache();
    }
}

async function trackDownload(channel = 'apk') {
    const field = channel === 'uptodown' ? 'uptodown_clicks' : 'apk_downloads';
    incrementLocalField(field);
    invalidateCache();

    const database = initFirebase();
    if (!database || !firebaseDbSdk) return { tracked: 'local', field };

    const today = getCaracasDateKey();
    const inc = firebaseDbSdk.ServerValue.increment(1);

    try {
        await database.ref('stats').update({
            [`totals/${field}`]: inc,
            [`daily/${today}/${field}`]: inc,
            lastUpdated: new Date().toISOString()
        });
        return { tracked: 'firebase', field };
    } catch (err) {
        console.error(`❌ Error registrando ${field} en Firebase:`, err.message);
        return { tracked: 'local', field, error: err.message };
    }
}

const localSeenToday = new Set();

function buildEntityKey(ipHash, visitorId) {
    // Priorizar IP hasheada para que recargar (incluso en incognito) no infle visitas
    if (ipHash) return `ip_${sanitizeKey(ipHash)}`;
    if (visitorId) return `vid_${sanitizeKey(visitorId)}`;
    return '';
}

async function trackWebVisit({ visitorId, ipHash } = {}) {
    const today = getCaracasDateKey();
    const entityKey = buildEntityKey(ipHash, visitorId);
    const database = initFirebase();

    if (!database || !firebaseDbSdk) {
        const memKey = `web_${today}_${entityKey || 'anon'}`;
        if (localSeenToday.has(memKey)) {
            return { tracked: 'local', deduplicated: true };
        }
        localSeenToday.add(memKey);
        incrementLocalField('web_visits');
        invalidateCache();
        return { tracked: 'local', deduplicated: false };
    }

    const nowIso = new Date().toISOString();
    const inc = firebaseDbSdk.ServerValue.increment(1);

    try {
        if (!entityKey) {
            await database.ref('stats').update({
                'totals/web_visits': inc,
                [`daily/${today}/web_visits`]: inc,
                lastUpdated: nowIso
            });
            invalidateCache();
            return { tracked: 'firebase', deduplicated: false };
        }

        const entityRef = database.ref(`stats/visitors/web/${entityKey}`);
        let isNewOverall = false;
        let isNewToday = false;

        const tx = await entityRef.transaction((current) => {
            if (!current) {
                isNewOverall = true;
                isNewToday = true;
                return { firstSeen: nowIso, lastSeen: nowIso, lastDay: today, count: 1 };
            }
            isNewOverall = false;
            isNewToday = current.lastDay !== today;
            return {
                ...current,
                lastSeen: nowIso,
                lastDay: today,
                count: (current.count || 0) + 1
            };
        });

        // Solo sumar visita web 1 vez por dispositivo/IP al dia (recargar la pagina NO suma)
        if (tx.committed && isNewToday) {
            const updates = {
                'totals/web_visits': inc,
                [`daily/${today}/web_visits`]: inc,
                lastUpdated: nowIso
            };
            if (isNewOverall) {
                updates['totals/web_unique_visitors'] = inc;
                updates[`daily/${today}/web_unique_visitors`] = inc;
            }
            await database.ref('stats').update(updates);
            incrementLocalField('web_visits');
            invalidateCache();
            return { tracked: 'firebase', deduplicated: false };
        }

        return { tracked: 'firebase', deduplicated: true };
    } catch (err) {
        console.error('❌ Error registrando visita web en Firebase:', err.message);
        return { tracked: 'local', error: err.message };
    }
}

async function trackVideoPlay({ visitorId, ipHash } = {}) {
    const today = getCaracasDateKey();
    const entityKey = buildEntityKey(ipHash, visitorId);
    const database = initFirebase();

    if (!database || !firebaseDbSdk) {
        const memKey = `video_${today}_${entityKey || 'anon'}`;
        if (localSeenToday.has(memKey)) {
            return { tracked: 'local', deduplicated: true };
        }
        localSeenToday.add(memKey);
        incrementLocalField('video_plays');
        invalidateCache();
        return { tracked: 'local', deduplicated: false };
    }

    const nowIso = new Date().toISOString();
    const inc = firebaseDbSdk.ServerValue.increment(1);

    try {
        const key = entityKey || `anon_${Date.now()}`;
        const entityRef = database.ref(`stats/visitors/video/${key}`);
        let isNewToday = false;

        const tx = await entityRef.transaction((current) => {
            if (!current) {
                isNewToday = true;
                return { firstSeen: nowIso, lastSeen: nowIso, lastDay: today, count: 1 };
            }
            isNewToday = current.lastDay !== today;
            return {
                ...current,
                lastSeen: nowIso,
                lastDay: today,
                count: (current.count || 0) + 1
            };
        });

        if (tx.committed && isNewToday) {
            await database.ref('stats').update({
                'totals/video_plays': inc,
                [`daily/${today}/video_plays`]: inc,
                lastUpdated: nowIso
            });
            incrementLocalField('video_plays');
            invalidateCache();
            return { tracked: 'firebase', deduplicated: false };
        }

        return { tracked: 'firebase', deduplicated: true };
    } catch (err) {
        console.error('❌ Error registrando reproducción de video en Firebase:', err.message);
        return { tracked: 'local', error: err.message };
    }
}

async function trackAppOpen({ deviceId, platform = 'android', appVersion = 'unknown' } = {}) {
    incrementLocalField('app_opens');
    invalidateCache();

    const database = initFirebase();
    if (!database || !firebaseDbSdk) return { tracked: 'local' };

    const today = getCaracasDateKey();
    const inc = firebaseDbSdk.ServerValue.increment(1);

    try {
        await database.ref('stats').update({
            'totals/app_opens': inc,
            [`daily/${today}/app_opens`]: inc,
            lastUpdated: new Date().toISOString()
        });

        if (deviceId) {
            await trackUniqueEntity('app', deviceId, 'app_unique_devices', {
                platform: String(platform).slice(0, 20),
                appVersion: String(appVersion).slice(0, 20)
            });
        }
        return { tracked: 'firebase' };
    } catch (err) {
        console.error('❌ Error registrando apertura de app en Firebase:', err.message);
        return { tracked: 'local', error: err.message };
    }
}

async function getPublicStats() {
    const now = Date.now();
    if (publicCache.data && now < publicCache.expiresAt) {
        return publicCache.data;
    }

    const offset = parseInt(process.env.DOWNLOAD_OFFSET || '0', 10) || 0;
    const database = initFirebase();

    if (database) {
        try {
            const snap = await database.ref('stats/totals').once('value');
            const totals = snap.val() || {};
            const apkDownloads = (totals.apk_downloads || 0) + offset;
            const uptodownClicks = totals.uptodown_clicks || 0;

            const result = {
                apk_downloads: apkDownloads,
                uptodown_clicks: uptodownClicks,
                total_downloads: apkDownloads + uptodownClicks,
                web_visits: totals.web_visits || 0,
                web_unique_visitors: totals.web_unique_visitors || 0,
                app_opens: totals.app_opens || 0,
                app_unique_devices: totals.app_unique_devices || 0,
                source: 'firebase'
            };

            publicCache = { data: result, expiresAt: now + PUBLIC_CACHE_TTL_MS };
            return result;
        } catch (err) {
            console.error('❌ Error leyendo stats públicas de Firebase:', err.message);
        }
    }

    const local = readLocalStats();
    const apkDownloads = (local.apk_downloads || 0) + offset;
    const uptodownClicks = local.uptodown_clicks || 0;
    return {
        apk_downloads: apkDownloads,
        uptodown_clicks: uptodownClicks,
        total_downloads: apkDownloads + uptodownClicks,
        web_visits: local.web_visits || 0,
        web_unique_visitors: local.web_unique_visitors || 0,
        app_opens: local.app_opens || 0,
        app_unique_devices: local.app_unique_devices || 0,
        source: 'local'
    };
}

async function getAdminStats(days = 30) {
    const limitDays = Math.min(Math.max(parseInt(days, 10) || 30, 1), 90);
    const todayKey = getCaracasDateKey();
    const offset = parseInt(process.env.DOWNLOAD_OFFSET || '0', 10) || 0;
    const database = initFirebase();

    if (!database) {
        const local = readLocalStats();
        return {
            firebaseConnected: false,
            error: lastInitError || null,
            databaseURL: (process.env.FIREBASE_DATABASE_URL || DEFAULT_DATABASE_URL).trim(),
            todayKey,
            totals: {
                ...local,
                apk_downloads: (local.apk_downloads || 0) + offset,
                total_downloads: (local.apk_downloads || 0) + offset + (local.uptodown_clicks || 0)
            },
            today: {},
            daily: {},
            note: 'Configura FIREBASE_SERVICE_ACCOUNT en Render para activar la persistencia en Firebase Realtime Database.'
        };
    }

    const [totalsSnap, dailySnap, lastUpdatedSnap] = await Promise.all([
        database.ref('stats/totals').once('value'),
        database.ref('stats/daily').orderByKey().limitToLast(limitDays).once('value'),
        database.ref('stats/lastUpdated').once('value')
    ]);

    const rawTotals = totalsSnap.val() || {};
    const daily = dailySnap.val() || {};
    const apkDownloads = (rawTotals.apk_downloads || 0) + offset;
    const uptodownClicks = rawTotals.uptodown_clicks || 0;

    return {
        firebaseConnected: true,
        databaseURL: (process.env.FIREBASE_DATABASE_URL || DEFAULT_DATABASE_URL).trim(),
        todayKey,
        lastUpdated: lastUpdatedSnap.val() || null,
        totals: {
            web_visits: rawTotals.web_visits || 0,
            web_unique_visitors: rawTotals.web_unique_visitors || 0,
            video_plays: rawTotals.video_plays || 0,
            apk_downloads: apkDownloads,
            uptodown_clicks: uptodownClicks,
            total_downloads: apkDownloads + uptodownClicks,
            app_opens: rawTotals.app_opens || 0,
            app_unique_devices: rawTotals.app_unique_devices || 0,
            app_likes: rawTotals.app_likes || 0
        },
        today: daily[todayKey] || {
            web_visits: 0,
            web_unique_visitors: 0,
            video_plays: 0,
            apk_downloads: 0,
            uptodown_clicks: 0,
            app_opens: 0,
            app_unique_devices: 0
        },
        daily
    };
}

const localLikedDevices = new Set();

async function getAppLikes(deviceId) {
    const safeId = sanitizeKey(deviceId || '');
    const database = initFirebase();

    if (!database) {
        const local = readLocalStats();
        return {
            totalLikes: local.app_likes || 0,
            liked: safeId ? localLikedDevices.has(safeId) : false
        };
    }

    const [countSnap, devSnap] = await Promise.all([
        database.ref('stats/totals/app_likes').once('value'),
        safeId ? database.ref(`stats/likedDevices/${safeId}`).once('value') : Promise.resolve({ val: () => false })
    ]);

    return {
        totalLikes: Number(countSnap.val() || 0),
        liked: Boolean(devSnap.val())
    };
}

async function trackAppLike(deviceId) {
    const safeId = sanitizeKey(deviceId || '');
    if (!safeId) {
        return { ok: false, error: 'deviceId inválido' };
    }

    const database = initFirebase();
    if (!database) {
        const local = readLocalStats();
        if (localLikedDevices.has(safeId)) {
            return { ok: true, alreadyLiked: true, totalLikes: local.app_likes || 0 };
        }
        localLikedDevices.add(safeId);
        const updated = incrementLocalField('app_likes');
        return { ok: true, alreadyLiked: false, totalLikes: updated ? updated.app_likes : (local.app_likes || 0) + 1 };
    }

    const devRef = database.ref(`stats/likedDevices/${safeId}`);
    let alreadyLiked = false;
    const tx = await devRef.transaction((current) => {
        if (current) {
            alreadyLiked = true;
            return;
        }
        alreadyLiked = false;
        return Date.now();
    });

    if (alreadyLiked || !tx.committed) {
        const countSnap = await database.ref('stats/totals/app_likes').once('value');
        return { ok: true, alreadyLiked: true, totalLikes: Number(countSnap.val() || 0) };
    }

    const totalTx = await database.ref('stats/totals/app_likes').transaction((curr) => (curr || 0) + 1);
    await database.ref('stats/lastUpdated').set(new Date().toISOString());
    publicCache = { data: null, expiresAt: 0 };

    return {
        ok: true,
        alreadyLiked: false,
        totalLikes: Number(totalTx.snapshot?.val() || 1)
    };
}

async function resetAllStats() {
    localSeenToday.clear();
    localLikedDevices.clear();
    invalidateCache();

    const emptyLocal = {
        apk_downloads: 0,
        uptodown_clicks: 0,
        web_visits: 0,
        web_unique_visitors: 0,
        video_plays: 0,
        app_opens: 0,
        app_unique_devices: 0,
        app_likes: 0
    };
    try {
        fs.writeFileSync(STATS_FILE, JSON.stringify(emptyLocal, null, 2));
    } catch {}

    const database = initFirebase();
    if (database) {
        await database.ref('stats').set({
            totals: emptyLocal,
            daily: {},
            visitors: {},
            likedDevices: {},
            lastUpdated: new Date().toISOString(),
            resetAt: new Date().toISOString()
        });
    }

    return { ok: true, resetAt: new Date().toISOString(), firebaseConnected: Boolean(database) };
}

module.exports = {
    initFirebase,
    getDatabaseInstance: () => initFirebase(),
    trackDownload,
    trackWebVisit,
    trackVideoPlay,
    trackAppOpen,
    getAppLikes,
    trackAppLike,
    resetAllStats,
    getPublicStats,
    getAdminStats,
    isFirebaseConnected: () => firebaseConnected
};
