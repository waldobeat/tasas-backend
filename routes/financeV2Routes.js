const express = require('express');
const axios = require('axios');
const router = express.Router();
const {
    registerFinanceUser,
    loginFinanceUser,
    verifyToken,
    listUserDebts,
    createDebt,
    toggleInstallmentPaid,
    updateDebtSchedule,
    deleteDebt
} = require('../services/financeService');

function requireFinanceAuth(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const decoded = verifyToken(token);
    if (!decoded || !decoded.uid) {
        return res.status(401).json({ ok: false, error: 'Sesión expirada. Inicia sesión nuevamente.' });
    }
    req.financeUser = decoded;
    next();
}

router.post('/auth/register', async (req, res) => {
    try {
        const result = await registerFinanceUser(req.body || {});
        if (!result.ok) {
            return res.status(result.status || 400).json({ ok: false, error: result.error });
        }
        res.status(201).json(result);
    } catch (err) {
        console.error('Error in /api/finance-v2/auth/register:', err);
        res.status(500).json({ ok: false, error: 'Error registrando cuenta.' });
    }
});

router.post('/auth/login', async (req, res) => {
    try {
        const result = await loginFinanceUser(req.body || {});
        if (!result.ok) {
            return res.status(result.status || 400).json({ ok: false, error: result.error });
        }
        res.json(result);
    } catch (err) {
        console.error('Error in /api/finance-v2/auth/login:', err);
        res.status(500).json({ ok: false, error: 'Error iniciando sesión.' });
    }
});

router.get('/debts', requireFinanceAuth, async (req, res) => {
    try {
        const debts = await listUserDebts(req.financeUser.uid);
        res.json({ ok: true, debts });
    } catch (err) {
        console.error('Error in GET /api/finance-v2/debts:', err);
        res.status(500).json({ ok: false, error: 'Error cargando deudas.' });
    }
});

router.post('/debts', requireFinanceAuth, async (req, res) => {
    try {
        const result = await createDebt(req.financeUser.uid, req.body || {});
        if (!result.ok) {
            return res.status(result.status || 400).json({ ok: false, error: result.error });
        }
        res.status(201).json(result);
    } catch (err) {
        console.error('Error in POST /api/finance-v2/debts:', err);
        res.status(500).json({ ok: false, error: 'Error creando deuda.' });
    }
});

router.post('/debts/:debtId/pay', requireFinanceAuth, async (req, res) => {
    try {
        const result = await toggleInstallmentPaid(
            req.financeUser.uid,
            req.params.debtId,
            req.body?.installmentNumber
        );
        if (!result.ok) {
            return res.status(result.status || 400).json({ ok: false, error: result.error });
        }
        res.json(result);
    } catch (err) {
        console.error('Error in POST /api/finance-v2/debts/:id/pay:', err);
        res.status(500).json({ ok: false, error: 'Error actualizando cuota.' });
    }
});

router.patch('/debts/:debtId/schedule', requireFinanceAuth, async (req, res) => {
    try {
        const result = await updateDebtSchedule(req.financeUser.uid, req.params.debtId, req.body || {});
        if (!result.ok) {
            return res.status(result.status || 400).json({ ok: false, error: result.error });
        }
        res.json(result);
    } catch (err) {
        console.error('Error in PATCH /api/finance-v2/debts/:id/schedule:', err);
        res.status(500).json({ ok: false, error: 'Error actualizando fechas de cuotas.' });
    }
});

/**
 * POST /api/finance-v2/scan-screenshot
 * Analiza una captura de pantalla (Cashea, Krece, Ubii, Shein, tarjetas, notas)
 * STRICTAMENTE en memoria RAM usando Gemini 2.5 Flash Vision.
 * Nunca guarda la imagen en disco ni en Firebase: se destruye inmediatamente al terminar.
 */
router.post('/scan-screenshot', requireFinanceAuth, async (req, res) => {
    let imageBase64 = String(req.body?.imageBase64 || '').trim();
    const mimeType = String(req.body?.mimeType || 'image/jpeg').trim();

    try {
        if (!imageBase64) {
            return res.status(400).json({ ok: false, error: 'No se recibió ninguna imagen.' });
        }

        // Quitar prefijo data:image/...;base64, si viene incluido
        if (imageBase64.includes(',')) {
            imageBase64 = imageBase64.split(',')[1];
        }

        const apiKey = (process.env.GEMINI_API_KEY || '').trim();
        if (!apiKey) {
            return res.status(503).json({
                ok: false,
                error: 'Falta configurar GEMINI_API_KEY en Render para activar el escáner visual de capturas.'
            });
        }

        const todayIso = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Caracas',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(new Date());

        const prompt = [
            `Eres Manguangua, experto en finanzas venezolanas. Hoy es ${todayIso}.`,
            'Analiza esta captura de pantalla (puede ser Cashea, Krece, Ubii, Shein, tarjeta de crédito, banco, factura o lista de deudas).',
            'IMPORTANTE: Extrae TODAS las cuotas pendientes, TODAS las cuotas vencidas/atrasadas Y CUALQUIER RECARGO O MORA.',
            'Regla clave sobre MORA:',
            '- TODO texto como "recargo", "por demorarte", "por retraso", "cargo por demora", "mora", "interés de mora", "penalización", "comisión por retraso" ES MORA. Extrae ese monto exacto en "lateFeeUsd".',
            '- Ejemplo: si dice "por demorarte debes $4 de recargo", entonces "lateFeeUsd": 4 y "hasOverdue": true.',
            'Devuelve EXCLUSIVAMENTE un JSON válido sin texto extra ni bloques markdown, con esta estructura exacta:',
            '{"debts":[{"provider":"Nombre exacto del comercio/app si aparece visible (ej. Cashea, Krece, Ubii, Shein, Banesco) o null si NO se ve claro de qué empresa/app es","description":"Breve descripción o comercio de la compra","totalAmount":26.50,"lateFeeUsd":4.00,"installmentsCount":3,"intervalDays":14,"firstDueDate":"YYYY-MM-DD o null","hasOverdue":true,"installments":[{"amount":8.83,"dueDate":"YYYY-MM-DD o null","overdue":true}]}]}',
            'Más reglas obligatorias:',
            '- Si la captura NO muestra claramente el nombre del proveedor/empresa (Cashea, Krece, Ubii, banco, tienda, etc.), pon "provider": null. NO adivines el proveedor.',
            '- Incluye TODAS las cuotas pendientes (tanto vencidas/atrasadas como próximas). Marca cada cuota vencida con "overdue": true y mantén su fecha real aunque sea anterior a hoy.',
            '- totalAmount es la suma de las cuotas pendientes (sin duplicar lateFeeUsd, porque lateFeeUsd se guarda aparte para mostrarlo como Mora/Recargo). Si solo aparece un recargo/mora sin cuota separada, pon ese monto en totalAmount y también en lateFeeUsd.',
            '- Si no hay recargo ni mora visible, pon "lateFeeUsd": 0.',
            '- Si no se ve ninguna fecha clara, pon dueDate: null y firstDueDate: null.',
            '- Si la imagen NO contiene ninguna deuda o monto pendiente reconocible, devuelve {"debts":[]}.'
        ].join('\n');

        const candidateModels = [
            (process.env.GEMINI_MODEL || '').trim(),
            'gemini-3.5-flash-lite',
            'gemini-2.5-flash-lite',
            'gemini-2.5-flash'
        ].filter(Boolean);

        const requestBody = {
            contents: [
                {
                    role: 'user',
                    parts: [
                        { text: prompt },
                        {
                            inline_data: {
                                mime_type: /^image\/(jpeg|jpg|png|webp)$/i.test(mimeType) ? mimeType : 'image/jpeg',
                                data: imageBase64
                            }
                        }
                    ]
                }
            ],
            generationConfig: {
                temperature: 0.1,
                responseMimeType: 'application/json',
                maxOutputTokens: 700
            }
        };

        let aiRes = null;
        let lastErr = null;
        for (const modelName of candidateModels) {
            try {
                const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
                aiRes = await axios.post(endpoint, requestBody, { timeout: 22000 });
                break;
            } catch (e) {
                lastErr = e;
                const status = e.response?.status;
                if (status === 404 || status === 400) {
                    console.warn(`⚠️ Modelo ${modelName} no disponible (${status}), probando siguiente...`);
                    continue;
                }
                throw e;
            }
        }
        if (!aiRes) {
            throw lastErr || new Error('Ningún modelo Gemini respondió.');
        }

        // Destruir referencia de imagen en memoria inmediatamente tras recibir respuesta
        imageBase64 = null;
        if (req.body) req.body.imageBase64 = null;

        const rawText = aiRes.data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);
        const rawDebts = Array.isArray(parsed?.debts) ? parsed.debts : [];

        if (rawDebts.length === 0) {
            return res.status(422).json({
                ok: false,
                destroyed: true,
                error: 'No encontré deudas ni montos pendientes en esa captura. Intenta con una captura más nítida donde se vea el monto en USD.'
            });
        }

        const createdDebts = [];
        const needsProviderDebts = [];
        const skippedDuplicates = [];
        let totalAddedUsd = 0;
        const unknownNames = new Set(['', 'null', 'none', 'otro', 'otra', 'desconocido', 'desconocida', 'n/a', 'na', 'sin nombre', 'empresa', 'proveedor', 'tienda', 'deuda']);

        for (const item of rawDebts.slice(0, 12)) {
            const amt = parseFloat(String(item?.totalAmount ?? '0').replace(',', '.'));
            if (!Number.isFinite(amt) || amt <= 0) continue;

            const rawProv = String(item?.provider ?? '').trim();
            const isUnknownProvider = unknownNames.has(rawProv.toLowerCase());
            const customInstallments = Array.isArray(item?.installments) && item.installments.length > 0
                ? item.installments
                : null;
            const lateFeeRaw = parseFloat(String(item?.lateFeeUsd ?? '0').replace(',', '.'));
            const lateFeeUsd = Number.isFinite(lateFeeRaw) && lateFeeRaw > 0 ? Number(lateFeeRaw.toFixed(2)) : 0;
            const hasValidDate = Boolean(item?.firstDueDate && /^\d{4}-\d{2}-\d{2}$/.test(String(item.firstDueDate)));
            const hasOverdue = Boolean(item?.hasOverdue)
                || lateFeeUsd > 0
                || (customInstallments ? customInstallments.some((c) => Boolean(c?.overdue) || (c?.dueDate && String(c.dueDate) < todayIso)) : false);

            const normalizedPayload = {
                provider: isUnknownProvider ? null : rawProv.slice(0, 32),
                description: String(item?.description || rawProv || '').trim().slice(0, 80),
                totalAmount: Number(amt.toFixed(2)),
                lateFeeUsd,
                installmentsCount: customInstallments
                    ? customInstallments.length
                    : Math.min(Math.max(parseInt(item?.installmentsCount || '1', 10) || 1, 1), 36),
                intervalDays: Math.min(Math.max(parseInt(item?.intervalDays || '14', 10) || 14, 1), 60),
                firstDueDate: hasValidDate ? String(item.firstDueDate) : null,
                noDueDate: !hasValidDate && !(customInstallments && customInstallments.some((c) => Boolean(c?.dueDate))),
                hasOverdue,
                customInstallments
            };

            if (isUnknownProvider) {
                needsProviderDebts.push(normalizedPayload);
                continue;
            }

            const result = await createDebt(req.financeUser.uid, normalizedPayload);
            if (result.ok && result.debt) {
                createdDebts.push(result.debt);
                totalAddedUsd += Number(result.debt.totalAmount) || 0;
            } else if (result.duplicate) {
                skippedDuplicates.push({
                    provider: normalizedPayload.provider,
                    totalAmount: normalizedPayload.totalAmount,
                    reason: result.error
                });
            }
        }

        if (createdDebts.length === 0 && needsProviderDebts.length === 0 && skippedDuplicates.length > 0) {
            return res.status(200).json({
                ok: true,
                destroyed: true,
                allDuplicates: true,
                createdDebts: [],
                needsProvider: false,
                needsProviderDebts: [],
                skippedDuplicates,
                totalAddedUsd: 0
            });
        }

        if (createdDebts.length === 0 && needsProviderDebts.length === 0) {
            return res.status(422).json({
                ok: false,
                destroyed: true,
                error: 'No se pudieron registrar montos válidos desde la captura.'
            });
        }

        const allDebts = await listUserDebts(req.financeUser.uid);
        return res.status(201).json({
            ok: true,
            destroyed: true,
            createdDebts,
            needsProvider: needsProviderDebts.length > 0,
            needsProviderDebts,
            skippedDuplicates,
            totalAddedUsd: Number(totalAddedUsd.toFixed(2)),
            allDebts
        });
    } catch (err) {
        console.error('Error in POST /api/finance-v2/scan-screenshot:', err.response?.data || err.message);
        return res.status(500).json({
            ok: false,
            destroyed: true,
            error: 'No se pudo analizar la captura en este momento. Intenta de nuevo.'
        });
    } finally {
        // Garantizar destruccion total de la captura en memoria
        imageBase64 = null;
        if (req.body) req.body.imageBase64 = null;
    }
});

router.delete('/debts/:debtId', requireFinanceAuth, async (req, res) => {
    try {
        await deleteDebt(req.financeUser.uid, req.params.debtId);
        res.json({ ok: true });
    } catch (err) {
        console.error('Error in DELETE /api/finance-v2/debts/:id:', err);
        res.status(500).json({ ok: false, error: 'Error eliminando deuda.' });
    }
});

module.exports = router;
