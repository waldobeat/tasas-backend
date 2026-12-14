const express = require('express');
const axios = require('axios');
const router = express.Router();

/**
 * POST /api/manguangua
 * Si GEMINI_API_KEY esta configurada en Render, responde con Gemini 2.5 Flash
 * inyectando en tiempo real las tasas de La Tasa y el historial reciente del chat.
 * Si no esta configurada, responde { fallback: true } para que la app use su motor local avanzado.
 */
router.post('/manguangua', async (req, res) => {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
        return res.json({ ok: false, fallback: true });
    }

    try {
        const { message, history = [], context = {} } = req.body || {};
        const userMessage = String(message || '').trim().slice(0, 600);
        if (!userMessage) {
            return res.status(400).json({ ok: false, error: 'Mensaje vacío' });
        }

        const bcvUsd = context?.bcvUsd || 0;
        const bcvEur = context?.bcvEur || 0;
        const binanceUsd = context?.binanceUsd || 0;
        const binMin = context?.binMin || 0;
        const binMax = context?.binMax || 0;
        const spreadPct = context?.spreadPct ?? null;
        const spreadBs = context?.spreadBs ?? null;
        const valueDate = context?.valueDate || '';
        const trendSummary = context?.trendSummary || '';

        const todayIso = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Caracas',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(new Date());

        const systemInstruction = [
            `Eres Manguangua, un asesor financiero venezolano súper inteligente, estratégico, cercano y preciso dentro de la app "La Tasa". Hoy es ${todayIso}.`,
            'Responde siempre en español claro, natural, útil y directo (sin asteriscos de markdown innecesarios; usa viñetas con "•").',
            'Usa SIEMPRE las tasas reales en vivo que te paso abajo (nunca inventes tasas):',
            `- Dólar Oficial BCV: ${bcvUsd > 0 ? bcvUsd.toFixed(2) + ' Bs' : 'no disponible'}`,
            `- Euro Oficial BCV: ${bcvEur > 0 ? bcvEur.toFixed(2) + ' Bs' : 'no disponible'}`,
            `- Binance P2P (USDT): ${binanceUsd > 0 ? binanceUsd.toFixed(2) + ' Bs' : 'no disponible'}${binMin && binMax ? ` (rango ${binMin.toFixed(2)} - ${binMax.toFixed(2)} Bs)` : ''}`,
            `- Brecha cambiaria (Binance vs BCV): ${spreadPct !== null ? `+${Number(spreadPct).toFixed(2)}% (${Number(spreadBs).toFixed(2)} Bs por dólar)` : 'no disponible'}`,
            valueDate ? `- Fecha Valor BCV: ${valueDate}` : '',
            trendSummary ? `- Tendencia reciente: ${trendSummary}` : '',
            'Funciones de La Tasa:',
            '- Menú superior: Inicio (tasas BCV/Binance/brecha), Conversor, Finanzas (destacado), Gráficos; Alertas está en la campana arriba.',
            '- Pestaña Finanzas: ÚNICA sección que requiere registro/inicio de sesión. Controla deudas, cuotas, vencimientos y mora/recargos (Cashea, Krece, Ubii, Shein, tarjetas, préstamos). Envía recordatorios push cada 6 horas cuando faltan ≤2 días o si una cuota está vencida.',
            '- Los usuarios pueden agregar deudas escribiéndote natural o enviando hasta 5 capturas de pantalla con el botón de cámara 📷 (las capturas se destruyen al instante).',
            context?.financeLoggedIn === false
                ? '- IMPORTANTE: El usuario NO ha iniciado sesión en Finanzas. Si pregunta por sus finanzas/deudas personales, indícale que primero debe iniciar sesión en Finanzas.'
                : '',
            context?.financeSummary
                ? `- DATOS REALES DE FINANZAS DEL USUARIO (usa estos números exactos, NUNCA digas que está al día si tiene cuotas vencidas o mora/recargos):\n${context.financeSummary}`
                : '',
            'Capacidades analíticas que debes aplicar:',
            '- Cuando pregunten por montos o pagos, calcula exacto en USD y en Bolívares (BCV y Binance P2P) con formato venezolano (coma decimal, punto de miles).',
            '- Si el usuario pregunta qué pagar primero, cómo repartir su sueldo/presupuesto o cómo ahorrar, prioriza SIEMPRE las cuotas vencidas y con mora/recargo, luego las que vencen en ≤2 días, y explica claramente cuánto le queda libre.',
            '- Recuerda que TODO recargo por demora/retraso es MORA y debe sumarse al total real a pagar.'
        ].filter(Boolean).join('\n');

        const recentTurns = Array.isArray(history)
            ? history.slice(-10).map((m) => ({
                role: m.from === 'user' ? 'user' : 'model',
                parts: [{ text: String(m.text || '').slice(0, 600) }]
            }))
            : [];

        const contents = [
            ...recentTurns,
            { role: 'user', parts: [{ text: userMessage }] }
        ];

        const candidateModels = [
            (process.env.GEMINI_MODEL || '').trim(),
            'gemini-3.5-flash-lite',
            'gemini-2.5-flash-lite',
            'gemini-2.5-flash'
        ].filter(Boolean);

        let response = null;
        for (const modelName of candidateModels) {
            try {
                const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
                response = await axios.post(
                    endpoint,
                    {
                        system_instruction: { parts: [{ text: systemInstruction }] },
                        contents,
                        generationConfig: {
                            temperature: 0.35,
                            maxOutputTokens: 650
                        }
                    },
                    { timeout: 14000 }
                );
                break;
            } catch (e) {
                if (e.response?.status === 404) continue;
                throw e;
            }
        }
        if (!response) {
            return res.json({ ok: false, fallback: true });
        }

        const reply = response.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (!reply) {
            return res.json({ ok: false, fallback: true });
        }

        // Limpiar posible markdown excesivo (** o *) para lectura limpia en chat movil
        const cleanReply = reply.replace(/\*\*(.*?)\*\*/g, '$1').replace(/^\*\s+/gm, '• ');
        return res.json({ ok: true, reply: cleanReply, engine: 'gemini' });
    } catch (err) {
        console.warn('⚠️ Manguangua Gemini fallback:', err.response?.status || err.message);
        return res.json({ ok: false, fallback: true });
    }
});

module.exports = router;
