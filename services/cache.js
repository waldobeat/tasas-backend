const cache = {};
const DEFAULT_TTL = 10 * 60 * 1000; // 10 minutes default cache

function get(key) {
    const item = cache[key];
    if (item && item.expiry > Date.now()) {
        return item.value;
    }
    return null;
}

function getStale(key) {
    const item = cache[key];
    return item ? item.value : null;
}

function set(key, value, ttlMs = DEFAULT_TTL) {
    cache[key] = {
        value,
        expiry: Date.now() + ttlMs,
        updatedAt: Date.now()
    };
}

module.exports = { get, getStale, set };
