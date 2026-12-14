const { getDatabaseInstance } = require('./firebaseStats');
const { sendMentionNotification } = require('../utils/pushNotifications');
const { validateChatMessage, validateChatUsername } = require('./chatModeration');

const MESSAGE_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas exactas
const MAX_MESSAGES_RETURNED = 80;
const MAX_TEXT_LENGTH = 280;
const RATE_LIMIT_MS = 2000;
const MAX_MENTIONS_PER_MSG = 3;

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,18}$/;
const MENTION_REGEX = /@([a-zA-Z0-9_]{3,18})/g;

// Respaldo en memoria solo para desarrollo local sin Firebase
const memUsers = new Map();
const memDevices = new Map();
let memMessages = [];
const lastMessageByDevice = new Map();

function sanitizeDeviceId(raw) {
    if (!raw || typeof raw !== 'string') return '';
    return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function normalizeUsername(raw) {
    if (!raw || typeof raw !== 'string') return null;
    const cleaned = raw.trim().replace(/^@+/, '');
    if (!USERNAME_REGEX.test(cleaned)) return null;
    return {
        username: cleaned,
        usernameLower: cleaned.toLowerCase()
    };
}

function extractMentions(text, senderLower) {
    const found = new Set();
    let match;
    MENTION_REGEX.lastIndex = 0;
    while ((match = MENTION_REGEX.exec(text)) !== null) {
        const u = match[1].toLowerCase();
        if (u && u !== senderLower) {
            found.add(u);
            if (found.size >= MAX_MENTIONS_PER_MSG) break;
        }
    }
    return Array.from(found);
}

async function getDeviceUser(rawDeviceId) {
    const deviceId = sanitizeDeviceId(rawDeviceId);
    if (!deviceId) return null;

    const db = getDatabaseInstance();
    if (!db) {
        return memDevices.get(deviceId) || null;
    }

    const snap = await db.ref(`chat/devices/${deviceId}`).once('value');
    return snap.val() || null;
}

async function registerUsername(rawDeviceId, rawUsername) {
    const deviceId = sanitizeDeviceId(rawDeviceId);
    if (!deviceId) {
        return { ok: false, status: 400, error: 'Dispositivo inválido' };
    }

    const norm = normalizeUsername(rawUsername);
    if (!norm) {
        return {
            ok: false,
            status: 400,
            error: 'El usuario debe tener entre 3 y 18 caracteres (solo letras, números y _).'
        };
    }

    const userCheck = validateChatUsername(norm.username);
    if (!userCheck.ok) {
        return { ok: false, status: 400, code: userCheck.reason, error: userCheck.error };
    }

    const { username, usernameLower } = norm;
    const now = Date.now();
    const db = getDatabaseInstance();

    if (!db) {
        const existing = memUsers.get(usernameLower);
        if (existing && existing.deviceId !== deviceId) {
            return { ok: false, status: 409, code: 'TAKEN', error: 'Ese @usuario ya está ocupado. Elige otro.' };
        }
        const prevDevice = memDevices.get(deviceId);
        if (prevDevice && prevDevice.usernameLower !== usernameLower) {
            memUsers.delete(prevDevice.usernameLower);
        }
        const userRecord = { username, usernameLower, deviceId, createdAt: existing?.createdAt || now, lastSeen: now };
        memUsers.set(usernameLower, userRecord);
        memDevices.set(deviceId, { username, usernameLower, updatedAt: now });
        return { ok: true, user: { username, usernameLower } };
    }

    const prevDeviceSnap = await db.ref(`chat/devices/${deviceId}`).once('value');
    const prevDevice = prevDeviceSnap.val();

    const userRef = db.ref(`chat/users/${usernameLower}`);
    let conflict = false;

    const tx = await userRef.transaction((current) => {
        if (current && current.deviceId !== deviceId) {
            conflict = true;
            return; // abort
        }
        conflict = false;
        return {
            username,
            usernameLower,
            deviceId,
            createdAt: current?.createdAt || now,
            lastSeen: now
        };
    });

    if (conflict || !tx.committed) {
        return { ok: false, status: 409, code: 'TAKEN', error: 'Ese @usuario ya está ocupado. Elige otro.' };
    }

    // Liberar usuario anterior si este dispositivo cambió de nombre
    if (prevDevice && prevDevice.usernameLower && prevDevice.usernameLower !== usernameLower) {
        await db.ref(`chat/users/${prevDevice.usernameLower}`).remove().catch(() => {});
    }

    await db.ref(`chat/devices/${deviceId}`).set({
        username,
        usernameLower,
        updatedAt: now
    });

    return { ok: true, user: { username, usernameLower } };
}

async function getRecentMessages(limit = MAX_MESSAGES_RETURNED) {
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || MAX_MESSAGES_RETURNED, 1), 100);
    const cutoff = Date.now() - MESSAGE_TTL_MS;
    const db = getDatabaseInstance();

    if (!db) {
        memMessages = memMessages.filter((m) => m.createdAt >= cutoff);
        return memMessages.slice(-safeLimit);
    }

    const snap = await db
        .ref('chat/messages')
        .orderByChild('createdAt')
        .startAt(cutoff)
        .limitToLast(safeLimit)
        .once('value');

    const raw = snap.val() || {};
    const list = Object.values(raw)
        .filter((m) => m && m.createdAt >= cutoff)
        .sort((a, b) => a.createdAt - b.createdAt);

    return list;
}

async function postMessage({ deviceId: rawDeviceId, text: rawText }) {
    const deviceId = sanitizeDeviceId(rawDeviceId);
    if (!deviceId) {
        return { ok: false, status: 400, error: 'Dispositivo inválido' };
    }

    const now = Date.now();
    const lastSent = lastMessageByDevice.get(deviceId) || 0;
    if (now - lastSent < RATE_LIMIT_MS) {
        return { ok: false, status: 429, error: 'Espera un momento antes de enviar otro mensaje.' };
    }

    const cleanText = String(rawText || '')
        .replace(/[\u0000-\u001F\u007F]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_TEXT_LENGTH);

    if (!cleanText) {
        return { ok: false, status: 400, error: 'Escribe un mensaje antes de enviar.' };
    }

    const msgCheck = validateChatMessage(cleanText);
    if (!msgCheck.ok) {
        return { ok: false, status: 400, code: msgCheck.reason, error: msgCheck.error };
    }

    const user = await getDeviceUser(deviceId);
    if (!user || !user.username) {
        return { ok: false, status: 403, code: 'UNREGISTERED', error: 'Debes registrar tu @usuario único primero.' };
    }

    lastMessageByDevice.set(deviceId, now);

    const mentions = extractMentions(cleanText, user.usernameLower);
    const expiresAt = now + MESSAGE_TTL_MS;
    const db = getDatabaseInstance();

    let message;
    if (!db) {
        message = {
            id: `msg_${now}_${Math.random().toString(36).slice(2, 8)}`,
            username: user.username,
            usernameLower: user.usernameLower,
            text: cleanText,
            mentions,
            createdAt: now,
            expiresAt
        };
        memMessages.push(message);
    } else {
        const msgRef = db.ref('chat/messages').push();
        message = {
            id: msgRef.key,
            username: user.username,
            usernameLower: user.usernameLower,
            text: cleanText,
            mentions,
            createdAt: now,
            expiresAt
        };
        await msgRef.set(message);
    }

    // Notificaciones EXCLUSIVAMENTE cuando hay menciones @usuario registradas
    if (mentions.length > 0) {
        notifyMentionedUsers(mentions, user.username, cleanText, db).catch(() => {});
    }

    return { ok: true, message };
}

async function notifyMentionedUsers(mentions, senderUsername, text, db) {
    for (const targetLower of mentions) {
        let exists = false;
        if (!db) {
            exists = memUsers.has(targetLower);
        } else {
            const snap = await db.ref(`chat/users/${targetLower}`).once('value');
            exists = snap.exists();
        }
        if (exists) {
            await sendMentionNotification(targetLower, senderUsername, text);
        }
    }
}

async function cleanupExpiredMessages() {
    const cutoff = Date.now() - MESSAGE_TTL_MS;
    const db = getDatabaseInstance();

    if (!db) {
        const before = memMessages.length;
        memMessages = memMessages.filter((m) => m.createdAt >= cutoff);
        return { deleted: before - memMessages.length, source: 'local' };
    }

    try {
        const snap = await db
            .ref('chat/messages')
            .orderByChild('createdAt')
            .endAt(cutoff)
            .once('value');

        const expired = snap.val();
        if (!expired) return { deleted: 0, source: 'firebase' };

        const updates = {};
        const keys = Object.keys(expired);
        for (const key of keys) {
            updates[key] = null;
        }
        await db.ref('chat/messages').update(updates);
        if (keys.length > 0) {
            console.log(`🧹 [CHAT] Eliminados ${keys.length} mensajes con más de 24 horas.`);
        }
        return { deleted: keys.length, source: 'firebase' };
    } catch (err) {
        console.warn('⚠️ Error limpiando mensajes expirados del chat:', err.message);
        return { deleted: 0, error: err.message };
    }
}

module.exports = {
    getDeviceUser,
    registerUsername,
    getRecentMessages,
    postMessage,
    cleanupExpiredMessages,
    MESSAGE_TTL_MS
};
