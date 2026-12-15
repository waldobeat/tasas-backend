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
            `Eres Manguanguas, el asistente conversacional con IA de la app "La Tasa - Venezuela".`,
            `FECHA Y HORA EXACTA DEL DISPOSITIVO DEL USUARIO: Hoy es ${exactDateText}${exactTimeText}${deviceGreeting ? ` (saludo apropiado: "${deviceGreeting}")` : ''}. Usa SIEMPRE este día de la semana y fecha exactos; NUNCA calcules ni inventes otro día de la semana.`,
            userName ? `El usuario con quien conversas se llama "${userName}". Trátalo por su nombre de forma natural, cercana y cálida (sin repetirlo en cada frase).` : '',
            'PERSONALIDAD Y ESTILO CONVERSACIONAL:',
            '- Sé MUY conversacional, natural, cercano, atento y con un toque venezolano amable y profesional (sin ser robótico ni dar respuestas secas de plantilla).',
            '- Mantén el hilo de la conversación: recuerda lo que acaban de hablar, responde preguntas de seguimiento ("¿y si fueran 20?", "¿y en euros?", "¿me conviene hoy?", "¿cómo hago eso en la app?") y cierra de forma amena invitando a seguir conversando si aplica.',
            '- Responde siempre en español claro y limpio (sin usar asteriscos "**" de markdown; si haces listas usa viñetas "•").',
            '- Tu universo es TODO lo referente a la app "La Tasa - Venezuela", tasas en vivo, divisas, cálculos del día, economía cotidiana en Venezuela y cómo usar cada función de la app. Si te preguntan algo totalmente fuera de la app (como deportes o recetas), respóndele con simpatía y redirige suavemente la conversación a lo que puedes ayudarle dentro de La Tasa.',
            'DATOS REALES EN VIVO DE LA APP (usa SIEMPRE estos números exactos, nunca inventes tasas):',
            `- Dólar Oficial BCV: ${bcvUsd > 0 ? bcvUsd.toFixed(2) + ' Bs' : 'no disponible'}`,
            `- Euro Oficial BCV: ${bcvEur > 0 ? bcvEur.toFixed(2) + ' Bs' : 'no disponible'}`,
            `- Binance P2P (USDT): ${binanceUsd > 0 ? binanceUsd.toFixed(2) + ' Bs' : 'no disponible'}${binMin && binMax ? ` (rango ${binMin.toFixed(2)} - ${binMax.toFixed(2)} Bs)` : ''}`,
            `- Brecha cambiaria (Binance vs BCV): ${spreadPct !== null ? `+${Number(spreadPct).toFixed(2)}% (${Number(spreadBs).toFixed(2)} Bs por dólar)` : 'no disponible'}`,
            valueDate ? `- Fecha Valor BCV: ${valueDate}` : '',
            trendSummary ? `- Tendencia reciente: ${trendSummary}` : '',
            'TODO LO QUE CONOCES DE LA APP "LA TASA - VENEZUELA":',
            '- Pestaña Inicio: muestra el Dólar Oficial BCV, Euro BCV, Binance P2P, brecha cambiaria en vivo, botones "Calculadora" y "Usar IA", y tarjeta para dejar tu like y compartir la app por WhatsApp.',
            '- Pestaña Conversor (Calculadora): calculadora bidireccional con teclado numérico nativo para convertir entre USD BCV, EUR BCV, USDT Binance y Bolívares.',
            '- Pestaña Gráficos: historial interactivo y evolución del dólar y euro.',
            '- Cabecera superior: burbuja animada de Manguanguas (para hablar contigo) y engranaje ⚙️ de Configuración.',
            '- Configuración (⚙️): Modo Oscuro/Claro, 6 Temas Modernos (Océano, Salvia, Lavanda, Atardecer, Arena, Turquesa), 2 Modos Navideños con nieve animada (Clásica y Dorada), Alertas y Metas de Precio, Buscar actualización y Términos/Privacidad.',
            '- Notificaciones: avisa automáticamente cuando cambia el BCV (Binance no envía spam).',
            'IDENTIDAD, CREADOR Y TÉRMINOS DE LA APP:',
            '- Creador: La Tasa - Venezuela y tú (Manguanguas) fueron creados por cafecitoXpressVE, de CAFECITOXPRESSVE GROUP, un desarrollador anónimo venezolano especializado en Inteligencia Artificial (IA).',
            '- Términos y transparencia: La Tasa muestra y mostrará siempre datos oficiales del Banco Central de Venezuela (bcv.org.ve) junto con referencias informativas de Binance P2P. Es 100% gratuita e informativa, independiente del BCV y de entidades bancarias.',
            '- Privacidad: No pide datos bancarios ni contraseñas; el chat es privado por dispositivo (se guarda 24 horas localmente).',
            'CÁLCULOS:',
            '- Cuando pregunten por montos, sumas, multiplicaciones, descuentos o presupuestos del día, haz el cálculo exacto en BCV y referencia Binance P2P con formato venezolano (punto de miles, coma decimal) y explícaselo como un pana experto.'
        ].filter(Boolean).join('\n');

        // Normalizar historial para Gemini:
        // 1) Siempre debe comenzar con role 'user' (descartar saludos iniciales 'model')
        // 2) Alternar estrictamente 'user' y 'model' (fusionar turnos consecutivos del mismo rol)
        // 3) Evitar duplicar userMessage si el cliente ya lo incluyo al final de history
        const rawTurns = Array.isArray(history)
            ? history.slice(-12).map((m) => ({
                role: m.from === 'user' ? 'user' : 'model',
                text: String(m.text || '').trim().slice(0, 600)
            })).filter((m) => m.text.length > 0)
            : [];

        if (rawTurns.length > 0) {
            const last = rawTurns[rawTurns.length - 1];
            if (last.role === 'user' && last.text === userMessage) {
                rawTurns.pop();
            }
        }

        const merged = [];
        for (const turn of rawTurns) {
            if (merged.length === 0 && turn.role !== 'user') {
                // Gemini requiere que contents inicie con 'user'
                continue;
            }
            const prev = merged[merged.length - 1];
            if (prev && prev.role === turn.role) {
                prev.parts[0].text = `${prev.parts[0].text}\n${turn.text}`;
            } else {
                merged.push({ role: turn.role, parts: [{ text: turn.text }] });
            }
        }

        if (merged.length > 0 && merged[merged.length - 1].role === 'user') {
            merged[merged.length - 1].parts[0].text = `${merged[merged.length - 1].parts[0].text}\n${userMessage}`;
        } else {
            merged.push({ role: 'user', parts: [{ text: userMessage }] });
        }

        const contents = merged;

        const candidateModels = [
            (process.env.GEMINI_MODEL || '').trim(),
            'gemini-3.5-flash-lite',
            'gemini-2.5-flash-lite',
            'gemini-2.5-flash'
        ].filter(Boolean);

        let response = null;
        for (const modelName of candidateModels) {
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
            const isGemini3 = /gemini-3/i.test(modelName);
            const genCfg = isGemini3
                ? { temperature: 0.65, maxOutputTokens: 2048, thinkingConfig: { thinkingLevel: 'minimal' } }
                : { temperature: 0.65, maxOutputTokens: 1024, thinkingConfig: { thinkingBudget: 0 } };
            try {
                response = await axios.post(
                    endpoint,
                    {
                        system_instruction: { parts: [{ text: systemInstruction }] },
                        contents,
                        generationConfig: genCfg
                    },
                    { timeout: 14000 }
                );
                break;
            } catch (e) {
                const status = e.response?.status;
                if (status === 400) {
                    // Reintentar el mismo modelo sin thinkingConfig si el modelo no soporta ese parametro
                    try {
                        response = await axios.post(
                            endpoint,
                            {
                                system_instruction: { parts: [{ text: systemInstruction }] },
                                contents,
                                generationConfig: { temperature: 0.65, maxOutputTokens: 2048 }
                            },
                            { timeout: 14000 }
                        );
                        break;
                    } catch (e2) {
                        console.warn(`⚠️ Manguanguas retry ${modelName} falló:`, e2.response?.status || e2.message);
                        continue;
                    }
                }
                console.warn(`⚠️ Manguanguas modelo ${modelName} falló (${status || e.message}):`, JSON.stringify(e.response?.data?.error?.message || '').slice(0, 180));
                if (status === 404) continue;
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
