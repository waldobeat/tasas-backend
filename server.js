const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const dns = require('dns');
const crypto = require('crypto');
try {
    dns.setServers(['8.8.8.8', '8.8.4.4']);
} catch (e) {
    console.warn('Could not override DNS servers:', e.message);
}

const result = require('dotenv').config({ path: path.join(__dirname, '.env') });
if (result.error) {
    console.log('ℹ️ .env no encontrado; usando variables de entorno o valores por defecto.');
} else {
    console.log(`[DEBUG] .env cargado con éxito. Variables encontradas: ${Object.keys(result.parsed || {}).length}`);
}

const { setupCronJobs } = require('./services/cronService');
const rateRoutes = require('./routes/rateRoutes');
const manguanguaRoutes = require('./routes/manguanguaRoutes');
const financeV2Routes = require('./routes/financeV2Routes');
const connectDB = require('./config/db');
const { broadcastNotification, saveToken } = require('./utils/pushNotifications');
const {
    initFirebase,
    trackDownload,
    trackWebVisit,
    trackVideoPlay,
    trackAppOpen,
    getAppLikes,
    trackAppLike,
    resetAllStats,
    getPublicStats,
    getAdminStats,
    isFirebaseConnected
} = require('./services/firebaseStats');

connectDB();
initFirebase();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Mount Routes (Tasas)
app.get('/api/version', (req, res) => res.json({ version: '1.3', timestamp: new Date().toISOString() }));
app.get('/api/app-version', (req, res) => {
    const latestBuild = parseInt(process.env.APP_LATEST_BUILD || '6', 10) || 6;
    const minBuild = parseInt(process.env.APP_MIN_BUILD || '6', 10) || 6;
    const forceUpdate = String(process.env.APP_FORCE_UPDATE || 'true').toLowerCase() === 'true';
    res.json({
        latestVersion: process.env.APP_LATEST_VERSION || '1.0.0',
        latestBuild,
        minBuild,
        forceUpdate,
        title: process.env.APP_UPDATE_TITLE || '¡Actualización necesaria!',
        notes: process.env.APP_UPDATE_NOTES || 'Instala la nueva versión oficial de La Tasa con nuevo icono, notificaciones mejoradas con logo, modo navideño y mayor velocidad.',
        downloadUrl: process.env.APP_DOWNLOAD_URL || 'https://tasas-backend.onrender.com/api/download',
        uptodownUrl: 'https://tasas-backend.onrender.com/api/download-uptodown'
    });
});
app.get('/api/health', (req, res) => res.json({
    status: 'ok',
    uptimeSeconds: Math.floor(process.uptime()),
    firebaseConnected: isFirebaseConnected(),
    timestamp: new Date().toISOString()
}));

console.log('✅ Mounting rateRoutes at /api');
app.use('/api', rateRoutes);
app.use('/api', manguanguaRoutes);
app.use('/api/finance-v2', financeV2Routes);

// Test Push Endpoint (supports custom type: bcv_usd, bcv_eur, binance_p2p, app_update)
app.post('/api/test-push', async (req, res) => {
    try {
        const { type, title, body } = req.body || {};
        const finalTitle = title || "🔔 Prueba de La Tasa";
        const finalBody = body || "Las alertas de BCV, Euro, Binance y actualizaciones están activas.";
        const result = await broadcastNotification(finalTitle, finalBody, { type: type || 'test' });
        res.json({ message: 'Notificación procesada', result });
    } catch (error) {
        console.error("Error in test-push:", error);
        res.status(500).json({ error: error.message });
    }
});

// Broadcast "Hay una nueva actualización" push endpoint
app.post('/api/notify-update', async (req, res) => {
    try {
        const adminKey = process.env.ADMIN_KEY;
        if (adminKey && req.headers['x-admin-key'] !== adminKey) {
            return res.status(401).json({ error: 'No autorizado' });
        }

        const { version = '1.0.0', notes } = req.body || {};
        const title = "🚀 ¡Hay una nueva actualización!";
        const body = notes || `Ya está disponible la nueva versión ${version} de La Tasa con mejoras y novedades. Abre la app para actualizar.`;

        const result = await broadcastNotification(
            title,
            body,
            { type: 'app_update', version, notes: body },
            { tagKey: 'alert_updates', accentColor: 'FF10B981' }
        );
        res.json({ message: 'Alerta de actualización enviada', result });
    } catch (error) {
        console.error("Error in notify-update:", error);
        res.status(500).json({ error: error.message });
    }
});

// Push Notification Registration Endpoint
app.post('/api/register-token', (req, res) => {
    const { token } = req.body;
    if (!token) {
        return res.status(400).json({ error: 'Token is required' });
    }

    const saved = saveToken(token);
    if (saved) {
        res.status(201).json({ message: 'Token registered' });
    } else {
        res.status(200).json({ message: 'Token already exists or invalid' });
    }
});

const UPTODOWN_URL = 'https://la-tasa-dolar-en-venezuela.uptodown.com/android';

// Download tracking endpoint (APK directo)
app.get('/api/download', async (req, res) => {
    try {
        await Promise.race([
            trackDownload('apk'),
            new Promise((resolve) => setTimeout(resolve, 1500))
        ]);
    } catch (error) {
        console.error('Error tracking APK download:', error);
    }
    res.redirect('/downloads/app.apk');
});

// Download tracking endpoint (Uptodown)
app.get('/api/download-uptodown', async (req, res) => {
    try {
        await Promise.race([
            trackDownload('uptodown'),
            new Promise((resolve) => setTimeout(resolve, 1500))
        ]);
    } catch (error) {
        console.error('Error tracking Uptodown click:', error);
    }
    res.redirect(UPTODOWN_URL);
});

function getClientIpHash(req) {
    try {
        const forwarded = req.headers['x-forwarded-for'];
        const rawIp = Array.isArray(forwarded)
            ? forwarded[0]
            : String(forwarded || req.ip || req.socket?.remoteAddress || '').split(',')[0].trim();
        if (!rawIp) return '';
        return crypto.createHash('sha256').update(rawIp).digest('hex').slice(0, 20);
    } catch {
        return '';
    }
}

// Web & Mobile visit/video/open tracking endpoint (deduplicated by IP/device)
app.post('/api/track', async (req, res) => {
    try {
        const { source, visitorId, deviceId, platform, appVersion } = req.body || {};
        const ipHash = getClientIpHash(req);

        if (source === 'web') {
            const result = await trackWebVisit({ visitorId, ipHash });
            return res.json({ ok: true, ...result });
        }

        if (source === 'video') {
            const result = await trackVideoPlay({ visitorId, ipHash });
            return res.json({ ok: true, ...result });
        }

        if (source === 'app') {
            const result = await trackAppOpen({ deviceId, platform, appVersion });
            return res.json({ ok: true, ...result });
        }

        return res.status(400).json({ error: 'Invalid source (expected "web", "video" or "app")' });
    } catch (error) {
        console.error('Error in /api/track:', error);
        res.status(500).json({ error: 'Error tracking event' });
    }
});

// Public stats endpoint
app.get('/api/download-stats', async (req, res) => {
    try {
        const stats = await getPublicStats();
        res.json(stats);
    } catch (error) {
        console.error('Error in /api/download-stats:', error);
        res.status(500).json({ error: 'Error fetching stats' });
    }
});

// Admin stats endpoint (totals + daily breakdown)
app.get('/api/admin/stats', async (req, res) => {
    try {
        const adminKey = process.env.ADMIN_KEY;
        const providedKey = req.headers['x-admin-key'] || req.query.key;
        if (adminKey && providedKey !== adminKey) {
            return res.status(401).json({ error: 'No autorizado' });
        }

        const stats = await getAdminStats(req.query.days);
        res.json(stats);
    } catch (error) {
        console.error('Error in /api/admin/stats:', error);
        res.status(500).json({ error: 'Error fetching admin stats' });
    }
});

// Admin reset all stats endpoint (protected by ADMIN_KEY)
app.post('/api/admin/reset-stats', async (req, res) => {
    try {
        const adminKey = process.env.ADMIN_KEY;
        const providedKey = req.headers['x-admin-key'] || req.query.key;
        if (adminKey && providedKey !== adminKey) {
            return res.status(401).json({ ok: false, error: 'No autorizado' });
        }
        const result = await resetAllStats();
        res.json(result);
    } catch (error) {
        console.error('Error in /api/admin/reset-stats:', error);
        res.status(500).json({ ok: false, error: error.message });
    }
});

// Admin push broadcast endpoint (protected by ADMIN_KEY)
app.post('/api/admin/send-push', async (req, res) => {
    try {
        const adminKey = process.env.ADMIN_KEY;
        const providedKey = req.headers['x-admin-key'] || req.query.key;
        if (adminKey && providedKey !== adminKey) {
            return res.status(401).json({ error: 'No autorizado' });
        }

        const rawTitle = String(req.body?.title || '').trim();
        const rawBody = String(req.body?.body || '').trim();
        const mode = req.body?.mode === 'app_update' ? 'app_update' : 'announcement';

        if (!rawTitle || !rawBody) {
            return res.status(400).json({ error: 'Debes escribir título y mensaje' });
        }

        const title = rawTitle.slice(0, 120);
        const body = rawBody.slice(0, 500);

        const result = await broadcastNotification(
            title,
            body,
            { type: mode, source: 'admin_dashboard' },
            {
                accentColor: mode === 'app_update' ? 'FF10B981' : 'FF00E5FF'
            }
        );

        if (result?.error) {
            return res.status(502).json({ ok: false, error: result.error });
        }

        res.json({
            ok: true,
            skipped: Boolean(result?.skipped),
            id: result?.id || null,
            recipients: result?.recipients ?? null
        });
    } catch (error) {
        console.error('Error in /api/admin/send-push:', error);
        res.status(500).json({ ok: false, error: error.message });
    }
});

app.get('/api/app-like', async (req, res) => {
    try {
        const deviceId = String(req.query.deviceId || '').trim();
        const data = await getAppLikes(deviceId);
        res.json({ ok: true, ...data });
    } catch (err) {
        res.status(500).json({ ok: false, error: err.message });
    }
});

app.post('/api/app-like', async (req, res) => {
    try {
        const deviceId = String(req.body?.deviceId || '').trim();
        if (!deviceId) {
            return res.status(400).json({ ok: false, error: 'deviceId requerido' });
        }
        const result = await trackAppLike(deviceId);
        res.json(result);
    } catch (err) {
        res.status(500).json({ ok: false, error: err.message });
    }
});

app.get(['/stats', '/admin'], (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'stats.html'));
});

app.get('/scan-debt', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'scan-debt.html'));
});

app.use(express.static('public'));

// 404 Catch-all for API
app.use('/api', (req, res) => {
    console.warn(`⚠️ 404 NOT FOUND: ${req.url}`);
    res.status(404).json({ error: 'Ruta no encontrada' });
});

// Start Background Tasks (once)
setupCronJobs();

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 LA TASA SERVER running on http://localhost:${PORT}`);
});
