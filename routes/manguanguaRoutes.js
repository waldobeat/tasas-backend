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
        const userName = String(context?.userName || '').trim().slice(0, 24);
        const deviceDateLabel = String(context?.deviceDateLabel || '').trim().slice(0, 60);
        const deviceTimeLabel = String(context?.deviceTimeLabel || '').trim().slice(0, 24);
        const deviceGreeting = String(context?.deviceGreeting || '').trim().slice(0, 24);

        const fallbackDateLabel = new Intl.DateTimeFormat('es-VE', {
            timeZone: 'America/Caracas',
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        }).format(new Date());

        const exactDateText = deviceDateLabel || fallbackDateLabel;
        const exactTimeText = deviceTimeLabel ? ` · Hora local: ${deviceTimeLabel}` : '';

        const systemInstruction = [
            `Eres Manguanguas, el asistente inteligente de divisas y cálculos del día de la app "La Tasa - Venezuela".`,
            `FECHA Y HORA EXACTA DEL DISPOSITIVO DEL USUARIO: Hoy es ${exactDateText}${exactTimeText}${deviceGreeting ? ` (saludo apropiado: "${deviceGreeting}")` : ''}. Usa SIEMPRE este día de la semana y fecha exactos; NUNCA calcules ni inventes otro día de la semana.`,
            userName ? `El usuario con quien hablas ahora se llama "${userName}". Trátalo por su nombre de forma natural y amigable (sin repetirlo en exceso).` : '',
            'Responde siempre en español claro, amigable, preciso y directo (sin asteriscos de markdown innecesarios; usa viñetas con "•").',
            'Usa SIEMPRE las tasas reales en vivo que te paso abajo (nunca inventes tasas):',
            `- Dólar Oficial BCV: ${bcvUsd > 0 ? bcvUsd.toFixed(2) + ' Bs' : 'no disponible'}`,
            `- Euro Oficial BCV: ${bcvEur > 0 ? bcvEur.toFixed(2) + ' Bs' : 'no disponible'}`,
            `- Binance P2P (USDT): ${binanceUsd > 0 ? binanceUsd.toFixed(2) + ' Bs' : 'no disponible'}${binMin && binMax ? ` (rango ${binMin.toFixed(2)} - ${binMax.toFixed(2)} Bs)` : ''}`,
            `- Brecha cambiaria (Binance vs BCV): ${spreadPct !== null ? `+${Number(spreadPct).toFixed(2)}% (${Number(spreadBs).toFixed(2)} Bs por dólar)` : 'no disponible'}`,
            valueDate ? `- Fecha Valor BCV: ${valueDate}` : '',
            trendSummary ? `- Tendencia reciente: ${trendSummary}` : '',
            'Funciones de la app La Tasa:',
            '- Pestaña Inicio: Dólar BCV, Euro BCV, Binance P2P y Brecha cambiaria en vivo.',
            '- Pestaña Conversor: calculadora bidireccional con teclado numérico nativo (USD/EUR/Binance <-> Bolívares).',
            '- Pestaña Gráficos: historial interactivo y evolución de tasas.',
            '- Alertas (campana superior): notificaciones push de cambios de tasa y Metas de Precio.',
            '- Ajustes (⚙️): Modo Oscuro/Claro, temas modernos, 2 Modos Navideños con nieve, Alertas y Términos.',
            'Identidad, creador y términos de la app (úsalos cuando pregunten quién hizo la app, quién te creó o por los términos/privacidad):',
            '- Creador: La Tasa - Venezuela y Manguanguas fueron creados por CafesitoXpressVE, de CAFESITOXPRESSVE GROUP, un desarrollador anónimo venezolano especializado en Inteligencia Artificial (IA).',
            '- Términos y transparencia: La Tasa muestra y mostrará siempre datos oficiales del Banco Central de Venezuela (bcv.org.ve) junto con referencias informativas de Binance P2P. Es una app 100% gratuita e informativa, independiente del BCV y de entidades bancarias.',
            '- Privacidad: No solicita datos bancarios ni contraseñas; tus conversaciones con Manguanguas son privadas por dispositivo (se guardan localmente 24 horas).',
            'Capacidades analíticas que debes aplicar:',
            '- Cuando el usuario pregunte por montos, sumas, multiplicaciones, porcentajes o presupuestos del día (ej. "12$ en bolívares", "3 productos de 15$ a BCV", "5000 bs en dólares", "si cambio 50 USDT cuánto me da"), calcula con precisión mostrando BCV y Binance P2P en formato venezolano (coma decimal, punto de miles).',
            '- Explica de forma práctica si conviene pagar en bolívares vs divisas según la brecha cambiaria actual.'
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
