const fs = require('fs');
const path = require('path');

const ALERTS_FILE = path.join(__dirname, '../alerts.json');
const MAX_ALERTS = 50;

function readAlerts() {
    if (!fs.existsSync(ALERTS_FILE)) return [];
    try {
        const parsed = JSON.parse(fs.readFileSync(ALERTS_FILE, 'utf8'));
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        console.warn('⚠️ Could not parse alerts.json:', e.message);
        return [];
    }
}

function appendAlert({ type, title, body, data = {}, delivered = false }) {
    const alerts = readAlerts();
    const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        type: type || 'info',
        title,
        body,
        data,
        delivered,
        timestamp: new Date().toISOString()
    };
    const next = [entry, ...alerts].slice(0, MAX_ALERTS);
    try {
        fs.writeFileSync(ALERTS_FILE, JSON.stringify(next, null, 2));
    } catch (e) {
        console.warn('⚠️ Could not write alerts.json:', e.message);
    }
    return entry;
}

module.exports = { readAlerts, appendAlert };
