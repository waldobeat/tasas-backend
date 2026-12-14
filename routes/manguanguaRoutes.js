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

        const systemInstruction = [
            'Eres Manguangua, el asistente virtual inteligente, amigable, venezolano y profesional de la app "La Tasa".',
            'Responde siempre en español claro, conciso, útil y directo (máximo 6-8 líneas, sin asteriscos de markdown innecesarios).',
            'Usa SIEMPRE las tasas reales en vivo que te paso abajo para cualquier cálculo o pregunta (nunca inventes tasas):',
            `- Dólar Oficial BCV: ${bcvUsd > 0 ? bcvUsd.toFixed(2) + ' Bs' : 'no disponible'}`,
            `- Euro Oficial BCV: ${bcvEur > 0 ? bcvEur.toFixed(2) + ' Bs' : 'no disponible'}`,
            `- Binance P2P (USDT): ${binanceUsd > 0 ? binanceUsd.toFixed(2) + ' Bs' : 'no disponible'}${binMin && binMax ? ` (rango ${binMin.toFixed(2)} - ${binMax.toFixed(2)} Bs)` : ''}`,
            `- Brecha cambiaria (Binance vs BCV): ${spreadPct !== null ? `+${Number(spreadPct).toFixed(2)}% (${Number(spreadBs).toFixed(2)} Bs por dólar)` : 'no disponible'}`,
            valueDate ? `- Fecha Valor BCV: ${valueDate}` : '',
            trendSummary ? `- Tendencia reciente: ${trendSummary}` : '',
            'Funciones de la app La Tasa que conoces:',
            '- Pestaña Inicio: Dólar BCV, Euro BCV, Binance P2P y Brecha cambiaria en vivo.',
            '- Pestaña Conversor: calculadora bidireccional con teclado numérico nativo (USD/EUR/Binance <-> Bolívares).',
            '- Pestaña Gráficos: historial interactivo de tasas.',
            '- Pestaña Alertas: notificaciones push automáticas de cambios de tasas y Metas de Precio.',
            '- Ajustes (⋯): Modo Oscuro/Claro, 2 Modos Navideños (Clásica y Dorada con nieve), colores y buscar actualizaciones.',
            '- Pestaña Finanzas: Control de deudas y cuotas (Cashea, Krece, Ubii, tarjetas de crédito, préstamos). Es la ÚNICA sección que requiere registro/inicio de sesión; el resto de la app es totalmente libre sin registro.',
            context?.financeLoggedIn === false
                ? '- IMPORTANTE: El usuario NO ha iniciado sesión en Finanzas. Si pregunta por sus deudas o finanzas personales, indícale que primero debe iniciar sesión en Finanzas.'
                : '',
            context?.financeSummary
                ? `- Resumen real de finanzas del usuario (logueado): ${context.financeSummary}`
                : '',
            'Cuando el usuario pregunte por montos (ej. 12$ en bolívares), muestra el cálculo exacto en BCV y la referencia en Binance P2P con formato venezolano (coma decimal, punto de miles).',
        ].filter(Boolean).join('\n');

        const recentTurns = Array.isArray(history)
            ? history.slice(-6).map((m) => ({
                role: m.from === 'user' ? 'user' : 'model',
                parts: [{ text: String(m.text || '').slice(0, 500) }]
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
                            temperature: 0.4,
                            maxOutputTokens: 420
                        }
                    },
                    { timeout: 12000 }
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
