const https = require('https');
const zlib = require('zlib');

const getBinanceRate = () => {
    return new Promise((resolve, reject) => {
        const data = JSON.stringify({
            "fiat": "VES",
            "page": 1,
            "rows": 10,
            "tradeType": "BUY",
            "asset": "USDT",
            "payTypes": []
        });

        const options = {
            hostname: 'p2p.binance.com',
            port: 443,
            path: '/bapi/c2c/v2/friendly/c2c/adv/search',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(data, 'utf8'),
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Accept-Encoding': 'gzip'
            }
        };

        let settled = false;
        const finish = (val) => {
            if (!settled) {
                settled = true;
                resolve(val);
            }
        };

        const req = https.request(options, res => {
            if (res.statusCode && res.statusCode >= 400) {
                console.warn(`[Binance] HTTP ${res.statusCode}`);
                res.resume();
                return finish(null);
            }

            let stream = res;
            if (res.headers['content-encoding'] === 'gzip') {
                stream = res.pipe(zlib.createGunzip());
            }

            let body = '';
            stream.on('data', d => {
                body += d;
            });

            stream.on('error', err => {
                console.error('[Binance] Stream Error:', err.message);
                finish(null);
            });

            stream.on('end', () => {
                try {
                    const json = JSON.parse(body);
                    if (json.data && Array.isArray(json.data) && json.data.length > 0) {
                        const rates = json.data
                            .map(item => parseFloat(item?.adv?.price))
                            .filter(p => Number.isFinite(p) && p > 0);
                        if (rates.length === 0) return finish(null);

                        const top5 = rates.slice(0, 5);
                        const avg = top5.reduce((a, b) => a + b, 0) / top5.length;

                        finish({
                            rate: avg,
                            raw_top_5_avg: avg,
                            min: Math.min(...top5),
                            max: Math.max(...top5),
                            last_updated: new Date().toISOString()
                        });
                    } else {
                        console.warn('[Binance] Unexpected response structure');
                        finish(null);
                    }
                } catch (e) {
                    console.error('[Binance] Error parsing JSON:', e.message);
                    finish(null);
                }
            });
        });

        req.setTimeout(10000, () => {
            console.warn('[Binance] Request timeout');
            req.destroy();
            finish(null);
        });

        req.on('error', error => {
            console.error('[Binance] Network Error:', error.message);
            finish(null);
        });

        req.write(data);
        req.end();
    });
};

module.exports = { getBinanceRate };
