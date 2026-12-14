const axios = require('axios');
const { appendAlert } = require('../services/alertStore');

const ONESIGNAL_APP_ID = process.env.ONESIGNAL_APP_ID;
const ONESIGNAL_REST_API_KEY = process.env.ONESIGNAL_REST_API_KEY;

if (!ONESIGNAL_APP_ID || !ONESIGNAL_REST_API_KEY) {
    console.log("ℹ️ OneSignal credentials not configured; push broadcasts will be logged locally only.");
}

function getSavedTokens() { return []; }
function saveToken() { return true; }

/**
 * Send a push notification via OneSignal REST API and record it in alerts.json.
 * If options.tagKey is provided, targets devices where tagKey is not explicitly 'false'.
 */
async function broadcastNotification(title, body, data = {}, options = {}) {
    const alertType = data?.type || options.type || 'general';

    if (!ONESIGNAL_APP_ID || !ONESIGNAL_REST_API_KEY) {
        const saved = appendAlert({ type: alertType, title, body, data, delivered: false });
        console.log(`ℹ️ [Alert logged locally] ${title}`);
        return { skipped: true, alert: saved };
    }

    const payload = {
        app_id: ONESIGNAL_APP_ID,
        contents: { en: body, es: body },
        headings: { en: title, es: title },
        data: { ...data, type: alertType },
        priority: 10,
        android_accent_color: options.accentColor || 'FF00E5FF',
    };

    if (options.tagKey) {
        payload.filters = [
            { field: 'tag', key: options.tagKey, relation: 'not_exists' },
            { operator: 'OR' },
            { field: 'tag', key: options.tagKey, relation: '=', value: 'true' }
        ];
    } else {
        payload.included_segments = ['All'];
    }

    try {
        const response = await axios.post('https://onesignal.com/api/v1/notifications', payload, {
            headers: {
                'Authorization': `Basic ${ONESIGNAL_REST_API_KEY}`,
                'Content-Type': 'application/json'
            },
            timeout: 10000
        });

        console.log(`✅ OneSignal Broadcast enviado (${alertType}). ID: ${response.data.id} | Recipients: ${response.data.recipients ?? 'n/a'}`);
        const saved = appendAlert({ type: alertType, title, body, data, delivered: true });
        return { id: response.data.id, recipients: response.data.recipients ?? null, alert: saved };
    } catch (error) {
        const detail = error.response ? JSON.stringify(error.response.data) : error.message;
        console.error("Error en OneSignal Broadcast:", detail);
        const saved = appendAlert({ type: alertType, title, body, data, delivered: false });
        return { error: detail, alert: saved };
    }
}

module.exports = {
    getSavedTokens,
    saveToken,
    broadcastNotification
};
