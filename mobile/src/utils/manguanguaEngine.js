import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatNumber } from './helpers';

const MANGUANGUA_API_URL = 'https://tasas-backend.onrender.com/api/manguangua';
const FINANCE_API_URL = 'https://tasas-backend.onrender.com/api/finance-v2';
const FINANCE_SESSION_KEY = 'latasa_finance_session_v1';

const FINANCE_QUERY_REGEX = /\b(finanza|finanzas|cashea|krece|ubii|deuda|deudas|debo|cuota|cuotas|vencimiento|vence|vencen|prestamo|prestamos|tarjeta|tarjetas|mis pagos|mi saldo|cuanto debo|que debo|pendiente|pendientes|gasto|gastos)\b/i;

export function isFinanceQuestion(rawQuestion) {
    const q = stripAccents(rawQuestion).trim();
    return FINANCE_QUERY_REGEX.test(q);
}

async function fetchFinanceSnapshot() {
    try {
        const raw = await AsyncStorage.getItem(FINANCE_SESSION_KEY);
        if (!raw) return { loggedIn: false, user: null, debts: [] };
        const session = JSON.parse(raw);
        if (!session?.token || !session?.user) {
            return { loggedIn: false, user: null, debts: [] };
        }
        try {
            const res = await axios.get(`${FINANCE_API_URL}/debts`, {
                headers: { Authorization: `Bearer ${session.token}` },
                timeout: 5000,
            });
            return {
                loggedIn: true,
                user: session.user,
                debts: Array.isArray(res.data?.debts) ? res.data.debts : [],
            };
        } catch (err) {
            if (err?.response?.status === 401) {
                await AsyncStorage.removeItem(FINANCE_SESSION_KEY).catch(() => {});
                return { loggedIn: false, user: null, debts: [] };
            }
            return { loggedIn: true, user: session.user, debts: null };
        }
    } catch {
        return { loggedIn: false, user: null, debts: [] };
    }
}

function buildFinanceReply(rawQuestion, snapshot, bcvUsd, binanceUsd) {
    if (!snapshot?.loggedIn) {
        return {
            text: 'Para consultar tus finanzas, deudas o cuotas (Cashea, Krece, Ubii, tarjetas y préstamos), primero debes iniciar sesión o registrarte.\n\nSolo el panel de Finanzas requiere cuenta; todo lo demás en La Tasa funciona sin registro. Toca el botón para entrar ahora:',
            action: { label: 'Iniciar sesión en Finanzas', tab: 'finance' },
            skipAi: true,
        };
    }

    const firstName = (snapshot.user?.name || '').split(' ')[0] || 'hola';
    if (snapshot.debts === null) {
        return {
            text: `Hola ${firstName}, tienes tu sesión activa en Finanzas, pero no pude sincronizar tus deudas en este momento. Abre el panel para verlas al instante:`,
            action: { label: 'Abrir mis Finanzas', tab: 'finance' },
        };
    }

    const q = stripAccents(rawQuestion);
    const activeDebts = (snapshot.debts || []).filter((d) => d && d.status !== 'paid');
    const providerMatch = ['cashea', 'krece', 'ubii', 'tarjeta', 'prestamo'].find((p) => q.includes(p));
    const filteredDebts = providerMatch
        ? activeDebts.filter((d) => stripAccents(d.provider || '').includes(providerMatch))
        : activeDebts;

    if (activeDebts.length === 0) {
        return {
            text: `¡Excelente, ${firstName}! No tienes deudas ni cuotas pendientes registradas ($0,00).\n\nPuedes agregar tus cuotas de Cashea, Krece, Ubii, tarjetas o préstamos en tu panel de Finanzas:`,
            action: { label: 'Ir a mis Finanzas', tab: 'finance' },
        };
    }

    if (providerMatch && filteredDebts.length === 0) {
        return {
            text: `${firstName}, no tienes deudas pendientes con ${providerMatch.toUpperCase()} en este momento.\n\nEn total tienes ${activeDebts.length} deuda(s) activa(s) en tu panel de Finanzas:`,
            action: { label: 'Ver mis Finanzas', tab: 'finance' },
        };
    }

    let totalPendingUsd = 0;
    let nextDue = null;
    const detailLines = [];

    for (const debt of filteredDebts) {
        const pendingInsts = (debt.installments || []).filter((i) => !i.paid);
        const debtRem = pendingInsts.reduce((acc, i) => acc + (Number(i.amountUsd) || 0), 0);
        totalPendingUsd += debtRem;

        const sorted = [...pendingInsts].sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
        const nextInst = sorted[0];
        if (nextInst && (!nextDue || String(nextInst.dueDate) < String(nextDue.dueDate))) {
            nextDue = {
                provider: debt.provider,
                description: debt.description,
                amountUsd: Number(nextInst.amountUsd) || 0,
                dueDate: nextInst.dueDate,
            };
        }

        detailLines.push(
            `• ${debt.provider}${debt.description ? ` (${debt.description})` : ''}: $${formatNumber(debtRem)} (${pendingInsts.length} cuota${pendingInsts.length === 1 ? '' : 's'})`
        );
    }

    const lines = [
        providerMatch
            ? `Resumen de tus deudas en ${providerMatch.toUpperCase()}, ${firstName}:`
            : `Resumen de tus Finanzas, ${firstName}:`,
        `Total pendiente: $${formatNumber(totalPendingUsd)} USD`,
    ];
    if (bcvUsd > 0) lines.push(`• A tasa BCV: ${formatNumber(totalPendingUsd * bcvUsd)} Bs`);
    if (binanceUsd > 0) lines.push(`• A Binance P2P: ${formatNumber(totalPendingUsd * binanceUsd)} Bs`);

    if (nextDue) {
        lines.push(
            `\nPróxima cuota: ${nextDue.provider} · $${formatNumber(nextDue.amountUsd)} (vence ${nextDue.dueDate})`
        );
    }

    lines.push('\nDetalle:');
    lines.push(...detailLines.slice(0, 4));
    if (detailLines.length > 4) {
        lines.push(`...y ${detailLines.length - 4} deuda(s) más.`);
    }

    return {
        text: lines.join('\n'),
        action: { label: 'Abrir mis Finanzas', tab: 'finance' },
        summaryText: lines.join(' | '),
    };
}

function stripAccents(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

function parseAmount(raw) {
    if (!raw) return NaN;
    let s = String(raw).trim();
    if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else {
            s = s.replace(/,/g, '');
        }
    } else if (s.includes(',')) {
        const parts = s.split(',');
        if (parts.length === 2 && parts[1].length <= 2) {
            s = s.replace(',', '.');
        } else {
            s = s.replace(/,/g, '');
        }
    } else if (s.includes('.')) {
        const parts = s.split('.');
        if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length >= 1)) {
            s = s.replace(/\./g, '');
        }
    }
    return parseFloat(s);
}

/**
 * Evalua operaciones matematicas simples en lenguaje natural (ej. "12 + 5", "3 x 15", "100 - 20", "mitad de 50")
 */
function extractEvaluatedAmount(rawQuestion, q) {
    const halfMatch = q.match(/\bmitad\s+de\s+(\d+(?:[.,]\d+)*)/);
    if (halfMatch) {
        const n = parseAmount(halfMatch[1]);
        if (Number.isFinite(n) && n > 0) return { amount: n / 2, expr: `mitad de ${formatNumber(n)}` };
    }

    const doubleMatch = q.match(/\bdoble\s+de\s+(\d+(?:[.,]\d+)*)/);
    if (doubleMatch) {
        const n = parseAmount(doubleMatch[1]);
        if (Number.isFinite(n) && n > 0) return { amount: n * 2, expr: `doble de ${formatNumber(n)}` };
    }

    const mathMatch = q.match(/(\d+(?:[.,]\d+)?)\s*(\+|\-|x|\*|\/|mas|menos|por|entre)\s*(\d+(?:[.,]\d+)?)/);
    if (mathMatch) {
        const a = parseAmount(mathMatch[1]);
        const op = mathMatch[2];
        const b = parseAmount(mathMatch[3]);
        if (Number.isFinite(a) && Number.isFinite(b)) {
            let res = NaN;
            let sym = op;
            if (op === '+' || op === 'mas') { res = a + b; sym = '+'; }
            else if (op === '-' || op === 'menos') { res = a - b; sym = '-'; }
            else if (op === 'x' || op === '*' || op === 'por') { res = a * b; sym = '×'; }
            else if ((op === '/' || op === 'entre') && b !== 0) { res = a / b; sym = '÷'; }
            if (Number.isFinite(res) && res > 0) {
                return { amount: res, expr: `${a} ${sym} ${b} = ${formatNumber(res)}` };
            }
        }
    }

    const numMatch = rawQuestion.match(/(?:\$|€|usdt|usd|eur|bs\.?|ves)?\s*(\d+(?:[.,]\d+)*)\s*(?:\$|€|usdt|usd|eur|dolares|dólares|dolar|dólar|euros|euro|bolivares|bolívares|bs\.?|ves)?/i);
    if (numMatch) {
        const amount = parseAmount(numMatch[1]);
        if (Number.isFinite(amount) && amount > 0) {
            return { amount, expr: null };
        }
    }
    return null;
}

function buildTrendSummary(history = []) {
    const usdVals = (history || [])
        .map((i) => parseFloat(i?.rates?.bdv?.usd?.rate))
        .filter((v) => Number.isFinite(v) && v > 0);
    if (usdVals.length < 2) return '';
    const slice = usdVals.slice(-7);
    const first = slice[0];
    const last = slice[slice.length - 1];
    const pct = ((last - first) / first) * 100;
    return `Últimos ${slice.length} registros BCV: ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}% (mín ${formatNumber(Math.min(...slice))} Bs, máx ${formatNumber(Math.max(...slice))} Bs)`;
}

/**
 * Motor local inteligente con memoria de conversacion, matematica y consejos financieros.
 */
export function askManguanguaLocal(rawQuestion, context = {}) {
    const {
        rates,
        history = [],
        valueDate = '',
        analytics = null,
        lastUpdated = '',
        memory = {},
    } = context;

    const bcvUsd = parseFloat(rates?.bdv?.usd?.rate) || 0;
    const bcvEur = parseFloat(rates?.bdv?.eur?.rate) || 0;
    const binanceUsd = parseFloat(rates?.binance?.usd?.rate) || 0;
    const binMin = parseFloat(rates?.binance?.usd?.min) || 0;
    const binMax = parseFloat(rates?.binance?.usd?.max) || 0;

    const spread = analytics?.spread || (bcvUsd > 0 && binanceUsd > 0
        ? { diffBs: binanceUsd - bcvUsd, percentage: ((binanceUsd - bcvUsd) / bcvUsd) * 100 }
        : null);

    const q = stripAccents(rawQuestion).trim();
    if (!q) {
        return { text: '¡Hola! Soy Manguangua. Pregúntame por tasas, conversiones o cualquier duda de la app.' };
    }

    // 1. Saludos e identidad
    if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|epale|saludos|como estas|quien eres|que eres|que puedes hacer)/.test(q) && q.length < 52) {
        return {
            text: `¡Épale! Soy Manguangua, tu asistente inteligente de La Tasa.\n\nPregúntame lo que necesites en lenguaje normal:\n• "¿Cuánto son 12$ en bolívares?"\n• "3 x 15$ a BCV" o "5000 bs en dólares"\n• "¿Cómo está Binance?" o "¿Me conviene pagar en bolívares?"\n• "¿Cuánto ha subido el dólar esta semana?"\n• Cualquier duda sobre las funciones de la app.`,
        };
    }

    if (/^(gracias|muchas gracias|excelente|genial|perfecto|chevere|ok|okay|listo|dale|buenisimo)$/.test(q)) {
        return { text: '¡Siempre a la orden! Si quieres calcular otro monto o consultar una tasa, aquí estoy.' };
    }

    // 2. Consejos financieros practicos (pagar en Bs vs USD / ahorro por brecha)
    if (/(conviene|mejor pagar|ahorr|pagar en bs|pagar en bolivares|pagar en dolares|cambiar en binance)/.test(q)) {
        if (!spread || bcvUsd <= 0 || binanceUsd <= 0) {
            return { text: 'Aún estoy sincronizando BCV y Binance para calcularte el ahorro exacto. Intenta en unos segundos.' };
        }
        const extracted = extractEvaluatedAmount(rawQuestion, q);
        const refUsd = extracted?.amount || 100;
        const costAtBcv = refUsd * bcvUsd;
        const usdtNeeded = costAtBcv / binanceUsd;
        const savedUsd = refUsd - usdtNeeded;
        const savedBs = (binanceUsd - bcvUsd) * refUsd;
        return {
            text: `Con la brecha actual de +${spread.percentage.toFixed(2)}%:\n\nSi algo cuesta $${formatNumber(refUsd)} a tasa BCV (${formatNumber(costAtBcv)} Bs):\n• Pagando en bolívares (cambiando USDT en Binance a ${formatNumber(binanceUsd)} Bs) solo necesitas ${formatNumber(usdtNeeded)} USDT.\n• Te ahorras aprox. $${formatNumber(savedUsd)} USD (${formatNumber(savedBs)} Bs) frente a pagar en divisas en efectivo.\n\nSiempre verifica a qué tasa te cobran en el comercio.`,
            nextMemory: { lastAmount: refUsd, lastCurrency: 'usd' },
        };
    }

    // 3. Seguimiento con memoria (ej: "¿y en binance?", "¿y en euros?", "¿y en bcv?", "¿y el doble?")
    if (/^(y\s+)?(en\s+|a\s+)?(binance|usdt|euro|euros|eur|bcv|bolivares|bs|el doble|la mitad)\??$/.test(q) && memory?.lastAmount > 0) {
        let amt = memory.lastAmount;
        if (q.includes('doble')) amt = amt * 2;
        if (q.includes('mitad')) amt = amt / 2;

        if (/(binance|usdt)/.test(q) && binanceUsd > 0) {
            return {
                text: `${formatNumber(amt)} USDT a Binance P2P (${formatNumber(binanceUsd)} Bs) son ${formatNumber(amt * binanceUsd)} Bs.`,
                nextMemory: { lastAmount: amt, lastCurrency: 'usdt' },
            };
        }
        if (/(euro|eur)/.test(q) && bcvEur > 0) {
            return {
                text: `€${formatNumber(amt)} EUR a tasa BCV (${formatNumber(bcvEur)} Bs) son ${formatNumber(amt * bcvEur)} Bs.`,
                nextMemory: { lastAmount: amt, lastCurrency: 'eur' },
            };
        }
        if (bcvUsd > 0) {
            return {
                text: `$${formatNumber(amt)} USD a tasa BCV (${formatNumber(bcvUsd)} Bs) son ${formatNumber(amt * bcvUsd)} Bs.`,
                nextMemory: { lastAmount: amt, lastCurrency: 'usd' },
            };
        }
    }

    // 4. Conversion USD <-> EUR directa (ej: "cuantos euros son 50 dolares")
    const usdToEur = /(dolar|dolares|usd|\$).*(a|en)\s*(euro|euros|eur|€)/.test(q) || /cuantos\s+euros\s+son\s+\d/.test(q);
    const eurToUsd = /(euro|euros|eur|€).*(a|en)\s*(dolar|dolares|usd|\$)/.test(q) || /cuantos\s+dolares\s+son\s+\d+.*euro/.test(q);
    if ((usdToEur || eurToUsd) && bcvUsd > 0 && bcvEur > 0) {
        const extracted = extractEvaluatedAmount(rawQuestion, q);
        if (extracted?.amount > 0) {
            const amt = extracted.amount;
            if (usdToEur) {
                const euros = (amt * bcvUsd) / bcvEur;
                return {
                    text: `$${formatNumber(amt)} USD equivalen a €${formatNumber(euros)} EUR según las tasas oficiales del BCV.\n\nRelación EUR/USD: ${(bcvEur / bcvUsd).toFixed(4)}`,
                    nextMemory: { lastAmount: amt, lastCurrency: 'usd' },
                };
            }
            const usd = (amt * bcvEur) / bcvUsd;
            return {
                text: `€${formatNumber(amt)} EUR equivalen a $${formatNumber(usd)} USD según las tasas oficiales del BCV.\n\nRelación EUR/USD: ${(bcvEur / bcvUsd).toFixed(4)}`,
                nextMemory: { lastAmount: amt, lastCurrency: 'eur' },
            };
        }
    }

    // 5. Conversiones con montos u operaciones (ej. "cuanto son 12$ en bs", "3 x 15$", "5000 bs a dolares")
    const extracted = extractEvaluatedAmount(rawQuestion, q);
    const hasCurrencyOrConvWord = /(\$|€|usd|usdt|eur|dolar|euro|bolivar|\bbs\b|ves|cuanto|equivale|cuesta|son|convert|camb|binance|bcv|\+|\-|\*|\/|mitad|doble)/i.test(q)
        || /^\s*\d+(?:[.,]\d+)?\s*$/.test(q);
    const isHistoricalOnly = /\b(7 dias|semana|historico|historial|tendencia|ayer)\b/.test(q);

    if (extracted && hasCurrencyOrConvWord && !isHistoricalOnly) {
        const { amount, expr } = extracted;
        const headerExpr = expr ? `Cálculo: ${expr}\n\n` : '';
        const mentionsBsFrom = /(\d+(?:[.,]\d+)*)\s*(bs\.?|bolivar|bolivares|ves)\b/.test(q)
            || /\b(bs|bolivar|bolivares|ves)\s+(a|en)\s+(dolar|dolares|usd|euro|euros|eur|usdt|binance|\$|€)/.test(q);

        const wantsEur = /(€|\beur\b|euro|euros)/.test(q);
        const wantsBinance = /(binance|usdt|paralelo|p2p)/.test(q);
        const wantsBcvOnly = /\bbcv\b/.test(q) && !wantsBinance;

        if (mentionsBsFrom) {
            const lines = [`${headerExpr}${formatNumber(amount)} Bs equivalen a:`];
            if (bcvUsd > 0) lines.push(`• Dólar BCV: $${formatNumber(amount / bcvUsd)} USD (tasa ${formatNumber(bcvUsd)} Bs)`);
            if (binanceUsd > 0) lines.push(`• Binance P2P: ${formatNumber(amount / binanceUsd)} USDT (tasa ${formatNumber(binanceUsd)} Bs)`);
            if (bcvEur > 0) lines.push(`• Euro BCV: €${formatNumber(amount / bcvEur)} EUR (tasa ${formatNumber(bcvEur)} Bs)`);
            return { text: lines.join('\n'), nextMemory: { lastAmount: amount, lastCurrency: 'ves' } };
        }

        if (wantsEur) {
            if (bcvEur <= 0) return { text: 'Estoy sincronizando el Euro BCV. Intenta en unos segundos.' };
            return {
                text: `${headerExpr}€${formatNumber(amount)} EUR (BCV) son ${formatNumber(amount * bcvEur)} Bs.\n\nTasa Euro BCV: ${formatNumber(bcvEur)} Bs${valueDate ? ` · ${valueDate}` : ''}`,
                nextMemory: { lastAmount: amount, lastCurrency: 'eur' },
            };
        }

        if (wantsBinance && !wantsBcvOnly) {
            if (binanceUsd <= 0) return { text: 'Estoy sincronizando Binance P2P. Intenta en unos segundos.' };
            const totalBin = amount * binanceUsd;
            const lines = [
                `${headerExpr}${formatNumber(amount)} USDT (Binance P2P) son ${formatNumber(totalBin)} Bs.`,
                `Promedio Binance: ${formatNumber(binanceUsd)} Bs`,
            ];
            if (bcvUsd > 0) {
                const totalBcv = amount * bcvUsd;
                lines.push(`\nReferencia a BCV USD: ${formatNumber(totalBcv)} Bs (diferencia: ${formatNumber(totalBin - totalBcv)} Bs)`);
            }
            return { text: lines.join('\n'), nextMemory: { lastAmount: amount, lastCurrency: 'usdt' } };
        }

        if (bcvUsd <= 0 && binanceUsd <= 0) {
            return { text: 'Aún estoy cargando las tasas en vivo. Espera un segundo y pregúntame de nuevo.' };
        }

        const lines = [`${headerExpr}$${formatNumber(amount)} USD en Bolívares:`];
        if (bcvUsd > 0) {
            lines.push(`• BCV Oficial: ${formatNumber(amount * bcvUsd)} Bs (tasa ${formatNumber(bcvUsd)} Bs)`);
        }
        if (binanceUsd > 0 && !wantsBcvOnly) {
            lines.push(`• Binance P2P: ${formatNumber(amount * binanceUsd)} Bs (tasa ${formatNumber(binanceUsd)} Bs)`);
        }
        if (bcvUsd > 0 && binanceUsd > 0 && !wantsBcvOnly) {
            lines.push(`\nDiferencia entre ambos: ${formatNumber((binanceUsd - bcvUsd) * amount)} Bs`);
        }
        return { text: lines.join('\n'), nextMemory: { lastAmount: amount, lastCurrency: 'usd' } };
    }

    // 6. Binance P2P
    if (/(binance|usdt|p2p|cripto|paralelo)/.test(q)) {
        if (binanceUsd <= 0) return { text: 'Estoy sincronizando el precio de Binance P2P. Intenta en un momento.' };
        const lines = [`Binance P2P (USDT/VES) ahora mismo:`];
        lines.push(`• Promedio Top 5: ${formatNumber(binanceUsd)} Bs`);
        if (binMin > 0 && binMax > 0) {
            lines.push(`• Rango del mercado: ${formatNumber(binMin)} Bs – ${formatNumber(binMax)} Bs`);
        }
        if (spread) {
            lines.push(`• Brecha vs BCV: +${spread.percentage.toFixed(2)}% (${formatNumber(spread.diffBs)} Bs por dólar)`);
        }
        return { text: lines.join('\n') };
    }

    // 7. Euro BCV
    if (/(euro|\beur\b|€)/.test(q)) {
        if (bcvEur <= 0) return { text: 'Estoy cargando la tasa del Euro BCV.' };
        const ratio = bcvUsd > 0 ? (bcvEur / bcvUsd).toFixed(4) : null;
        return {
            text: `Euro Oficial BCV: ${formatNumber(bcvEur)} Bs${ratio ? `\n• Relación EUR/USD: ${ratio}` : ''}${valueDate ? `\n• Fecha Valor: ${valueDate}` : ''}`,
        };
    }

    // 8. Brecha cambiaria
    if (/(brecha|diferencia|spread|compar|por que.*caro)/.test(q)) {
        if (!spread) return { text: 'Todavía no tengo ambas tasas cargadas para calcular la brecha.' };
        return {
            text: `Brecha Cambiaria (Binance vs BCV):\n• Porcentaje: +${spread.percentage.toFixed(2)}%\n• Diferencia por $1: ${formatNumber(spread.diffBs)} Bs\n• Diferencia por $100: ${formatNumber(spread.diffBs * 100)} Bs\n\nLa brecha refleja la diferencia entre la tasa oficial del BCV (${formatNumber(bcvUsd)} Bs) y el promedio libre de Binance P2P (${formatNumber(binanceUsd)} Bs).`,
        };
    }

    // 9. Tendencia / historico / ayer
    if (/(tendencia|historico|historial|subio|bajo|semana|7 dias|grafico|evolucion|ayer)/.test(q)) {
        const usdVals = (history || [])
            .map((i) => parseFloat(i?.rates?.bdv?.usd?.rate))
            .filter((v) => Number.isFinite(v) && v > 0);
        if (usdVals.length < 2) {
            return {
                text: 'Aún estoy cargando el historial. Puedes ver la curva completa en la pestaña Gráficos.',
                action: { label: 'Abrir Gráficos', tab: 'charts' },
            };
        }
        const slice = usdVals.slice(-7);
        const prev = usdVals[usdVals.length - 2];
        const first = slice[0];
        const last = slice[slice.length - 1];
        const pctWeek = ((last - first) / first) * 100;
        const pctDay = ((last - prev) / prev) * 100;
        return {
            text: `Evolución del Dólar BCV:\n• Registro anterior: ${formatNumber(prev)} Bs (${pctDay >= 0 ? '+' : ''}${pctDay.toFixed(2)}%)\n• Últimos ${slice.length} registros: ${pctWeek >= 0 ? '+' : ''}${pctWeek.toFixed(2)}%\n• Mínimo: ${formatNumber(Math.min(...slice))} Bs · Máximo: ${formatNumber(Math.max(...slice))} Bs\n• Actual: ${formatNumber(last)} Bs`,
            action: { label: 'Ver Gráficos', tab: 'charts' },
        };
    }

    // 10. Resumen general de tasas
    if (/(dolar|bcv|tasa|tasas|precio|hoy|resumen|cuanto esta|como esta|mercado)/.test(q)) {
        const lines = ['Tasas en vivo en La Tasa:'];
        if (bcvUsd > 0) lines.push(`• Dólar BCV: ${formatNumber(bcvUsd)} Bs`);
        if (bcvEur > 0) lines.push(`• Euro BCV: ${formatNumber(bcvEur)} Bs`);
        if (binanceUsd > 0) lines.push(`• Binance P2P: ${formatNumber(binanceUsd)} Bs`);
        if (spread) lines.push(`• Brecha: +${spread.percentage.toFixed(2)}%`);
        if (valueDate) lines.push(`\n${valueDate}${lastUpdated ? ` · Act. ${lastUpdated}` : ''}`);
        return { text: lines.join('\n') };
    }

    // 11. Acciones y ayuda sobre la app
    if (/(conversor|calculadora|calcular)/.test(q)) {
        return {
            text: 'Puedes calcular cualquier monto aquí mismo escribiéndome (ej. "12$ en bs"), o usar el Conversor con teclado numérico nativo.',
            action: { label: 'Ir al Conversor', tab: 'converter' },
        };
    }

    if (/(navidad|navideno|nieve|tema|color|oscuro|claro|ajuste)/.test(q)) {
        return {
            text: 'En Ajustes (⋯) puedes activar el Modo Oscuro/Claro, elegir entre 2 Modos Navideños con nieve animada (Navidad Clásica o Navidad Dorada) y cambiar el color de la app.',
            action: { label: 'Abrir Ajustes', openSettings: true },
        };
    }

    if (/(alerta|notificacion|push|meta|objetivo|avisar)/.test(q)) {
        return {
            text: 'En la pestaña Alertas puedes elegir qué notificaciones push recibir (BCV, Euro, Binance, actualizaciones) y configurar una Meta de Precio.',
            action: { label: 'Ir a Alertas', tab: 'alerts' },
        };
    }

    if (/(finanza|cashea|krece|ubii|deuda|gasto|tarjeta|cuota|prestamo|debo)/.test(q)) {
        return {
            text: 'Para consultar o registrar tus finanzas (Cashea, Krece, Ubii, tarjetas y deudas), primero inicia sesión en el panel de Finanzas.',
            action: { label: 'Iniciar sesión en Finanzas', tab: 'finance' },
        };
    }

    if (/(actualizar|actualizacion|version|descargar|apk)/.test(q)) {
        return {
            text: 'La Tasa busca y aplica actualizaciones automáticamente al abrirse. También puedes comprobar manualmente en Ajustes (⋯) → Buscar actualización.',
            action: { label: 'Abrir Ajustes', openSettings: true },
        };
    }

    return {
        text: `Puedo ayudarte con cualquier cálculo o consulta de La Tasa. Prueba preguntarme:\n• "¿Cuánto son 12$ en bolívares?"\n• "¿Me conviene pagar $50 en bolívares?"\n• "¿Cómo está Binance?"\n• "5000 bs en dólares"\n• "¿Cuánto ha subido el dólar esta semana?"`,
    };
}

/**
 * Consulta inteligente hibrida:
 * 1) Intenta IA real en el servidor (/api/manguangua con Gemini) si esta configurada.
 * 2) Si no hay GEMINI_API_KEY o esta offline, responde al instante con el motor local avanzado.
 */
export async function askManguanguaSmart(rawQuestion, context = {}, recentMessages = []) {
    const { rates, history = [], valueDate = '', analytics = null } = context;
    const bcvUsd = parseFloat(rates?.bdv?.usd?.rate) || 0;
    const bcvEur = parseFloat(rates?.bdv?.eur?.rate) || 0;
    const binanceUsd = parseFloat(rates?.binance?.usd?.rate) || 0;
    const binMin = parseFloat(rates?.binance?.usd?.min) || 0;
    const binMax = parseFloat(rates?.binance?.usd?.max) || 0;
    const spread = analytics?.spread || (bcvUsd > 0 && binanceUsd > 0
        ? { diffBs: binanceUsd - bcvUsd, percentage: ((binanceUsd - bcvUsd) / bcvUsd) * 100 }
        : null);

    // Si pregunta sobre finanzas/deudas/cuotas, verificar primero si esta logueado en Finanzas
    let financeSummaryText = '';
    let financeLoggedIn = null;
    if (isFinanceQuestion(rawQuestion)) {
        const snapshot = await fetchFinanceSnapshot();
        financeLoggedIn = snapshot.loggedIn;
        const financeReply = buildFinanceReply(rawQuestion, snapshot, bcvUsd, binanceUsd);
        if (financeReply.skipAi) {
            return {
                text: financeReply.text,
                action: financeReply.action,
                engine: 'local-finance-gate',
            };
        }
        financeSummaryText = financeReply.summaryText || '';
        // Si no hay IA en servidor o falla, devolvemos el resumen exacto con boton directo
        try {
            const res = await axios.post(
                MANGUANGUA_API_URL,
                {
                    message: rawQuestion,
                    history: recentMessages.slice(-6).map((m) => ({ from: m.from, text: m.text })),
                    context: {
                        bcvUsd,
                        bcvEur,
                        binanceUsd,
                        binMin,
                        binMax,
                        spreadPct: spread?.percentage ?? null,
                        spreadBs: spread?.diffBs ?? null,
                        valueDate,
                        trendSummary: buildTrendSummary(history),
                        financeLoggedIn: true,
                        financeSummary: financeSummaryText,
                    },
                },
                { timeout: 6500 }
            );
            if (res.data?.ok && res.data?.reply) {
                return {
                    text: res.data.reply,
                    action: financeReply.action,
                    engine: 'ai',
                };
            }
        } catch {
            // Fallback al resumen exacto local
        }
        return {
            text: financeReply.text,
            action: financeReply.action,
            engine: 'local-finance',
        };
    }

    const localResult = askManguanguaLocal(rawQuestion, context);

    try {
        const res = await axios.post(
            MANGUANGUA_API_URL,
            {
                message: rawQuestion,
                history: recentMessages.slice(-6).map((m) => ({ from: m.from, text: m.text })),
                context: {
                    bcvUsd,
                    bcvEur,
                    binanceUsd,
                    binMin,
                    binMax,
                    spreadPct: spread?.percentage ?? null,
                    spreadBs: spread?.diffBs ?? null,
                    valueDate,
                    trendSummary: buildTrendSummary(history),
                    financeLoggedIn,
                    financeSummary: financeSummaryText,
                },
            },
            { timeout: 6500 }
        );

        if (res.data?.ok && res.data?.reply) {
            return {
                text: res.data.reply,
                action: localResult.action || null,
                nextMemory: localResult.nextMemory || null,
                engine: 'ai',
            };
        }
    } catch {
        // Fallback silencioso al motor local inteligente
    }

    return { ...localResult, engine: 'local' };
}
