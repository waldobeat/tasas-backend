const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const dns = require('dns');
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
const connectDB = require('./config/db');
const { broadcastNotification, saveToken } = require('./utils/pushNotifications');

connectDB();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Mount Routes (Tasas)
app.get('/api/version', (req, res) => res.json({ version: '1.3', timestamp: new Date().toISOString() }));
app.get('/api/health', (req, res) => res.json({
    status: 'ok',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
}));

console.log('✅ Mounting rateRoutes at /api');
app.use('/api', rateRoutes);

// Test Push Endpoint
app.post('/api/test-push', async (req, res) => {
    try {
        await broadcastNotification("🔔 Prueba de Sistema", "Si recibes esto, las notificaciones están funcionando correctamente.");
        res.json({ message: 'Notificación enviada' });
    } catch (error) {
        console.error("Error in test-push:", error);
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

const STATS_FILE = path.join(__dirname, 'stats.json');

const readStatsSafe = () => {
    try {
        if (fs.existsSync(STATS_FILE)) {
            return JSON.parse(fs.readFileSync(STATS_FILE, 'utf8'));
        }
    } catch (e) {
        console.warn('Error reading stats.json:', e.message);
    }
    return { apk_downloads: 0 };
};

// Download tracking endpoint
app.get('/api/download', (req, res) => {
    try {
        const stats = readStatsSafe();
        stats.apk_downloads = (stats.apk_downloads || 0) + 1;
        fs.writeFileSync(STATS_FILE, JSON.stringify(stats, null, 2));
        res.redirect('/downloads/app.apk');
    } catch (error) {
        console.error('Error tracking download:', error);
        res.redirect('/downloads/app.apk');
    }
});

// Stats endpoint
app.get('/api/download-stats', (req, res) => {
    try {
        const offset = parseInt(process.env.DOWNLOAD_OFFSET || '0', 10);
        const stats = readStatsSafe();
        res.json({
            apk_downloads: (stats.apk_downloads || 0) + offset
        });
    } catch (error) {
        res.status(500).json({ error: 'Error fetching stats' });
    }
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
