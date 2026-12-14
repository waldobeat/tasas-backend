const express = require('express');
const router = express.Router();
const {
    getDeviceUser,
    registerUsername,
    getRecentMessages,
    postMessage
} = require('../services/chatService');

router.get('/me', async (req, res) => {
    try {
        const user = await getDeviceUser(req.query.deviceId);
        res.json({ registered: Boolean(user), user: user || null });
    } catch (err) {
        console.error('Error in GET /api/chat/me:', err);
        res.status(500).json({ error: 'Error consultando usuario' });
    }
});

router.post('/register', async (req, res) => {
    try {
        const { deviceId, username } = req.body || {};
        const result = await registerUsername(deviceId, username);
        if (!result.ok) {
            return res.status(result.status || 400).json({ ok: false, code: result.code, error: result.error });
        }
        res.status(201).json({ ok: true, user: result.user });
    } catch (err) {
        console.error('Error in POST /api/chat/register:', err);
        res.status(500).json({ ok: false, error: 'Error registrando usuario' });
    }
});

router.get('/messages', async (req, res) => {
    try {
        const messages = await getRecentMessages(req.query.limit);
        res.json({ messages, ttlHours: 24 });
    } catch (err) {
        console.error('Error in GET /api/chat/messages:', err);
        res.status(500).json({ error: 'Error cargando mensajes' });
    }
});

router.post('/messages', async (req, res) => {
    try {
        const { deviceId, text } = req.body || {};
        const result = await postMessage({ deviceId, text });
        if (!result.ok) {
            return res.status(result.status || 400).json({ ok: false, code: result.code, error: result.error });
        }
        res.status(201).json({ ok: true, message: result.message });
    } catch (err) {
        console.error('Error in POST /api/chat/messages:', err);
        res.status(500).json({ ok: false, error: 'Error enviando mensaje' });
    }
});

module.exports = router;
