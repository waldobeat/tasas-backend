import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatNumber } from './helpers';

const MANGUANGUA_API_URL = 'https://tasas-backend.onrender.com/api/manguangua';
const FINANCE_API_URL = 'https://tasas-backend.onrender.com/api/finance-v2';
const FINANCE_SESSION_KEY = 'latasa_finance_session_v1';

const FINANCE_QUERY_REGEX = /\b(finanza|finanzas|cashea|krece|ubii|deuda|deudas|debo|cuota|cuotas|vencimiento|vence|vencen|vencida|vencidas|atrasada|atrasadas|retraso|mora|recargo|recargos|al dia|prestamo|prestamos|tarjeta|tarjetas|mis pagos|mi saldo|cuanto debo|que debo|pendiente|pendientes|gasto|gastos|saca las cuentas|sacar las cuentas|agregaste|anotaste|guardaste|ya pague|pague la cuota|ponle fecha|elimina|eliminar|borra|borrar|quita|quitar)\b/i;
const DEBT_ADD_INTENT_REGEX = /\b(debo|agrega|agregame|anota|anotame|registra|registrame|apunta|apuntame|nueva deuda|tengo una deuda|tengo deuda|me prestaron|me fiaron|compre en cashea|compre en krece|saque en|saque|prestamo)\b/i;
const CURRENCY_STOP_WORDS = new Set([
    'bs', 'bolivar', 'bolivares', 'ves', 'usd', 'usdt', 'dolar', 'dolares',
    'euro', 'euros', 'eur', 'bcv', 'binance', 'paralelo', 'p2p', 'efectivo',
    'cuota', 'cuotas', 'pago', 'pagos', 'dias', 'dia', 'mes', 'meses', 'semanas', 'semana'
]);

const SPANISH_MONTHS = {
    enero: 1, ene: 1,
    febrero: 2, feb: 2,
    marzo: 3, mar: 3,
    abril: 4, abr: 4,
    mayo: 5, may: 5,
    junio: 6, jun: 6,
    julio: 7, jul: 7,
    agosto: 8, ago: 8,
    septiembre: 9, sep: 9, setiembre: 9,
    octubre: 10, oct: 10,
    noviembre: 11, nov: 11,
    diciembre: 12, dic: 12,
};

const SPANISH_WEEKDAYS = {
    domingo: 0,
    lunes: 1,
    martes: 2,
    miercoles: 3,
    jueves: 4,
    viernes: 5,
    sabado: 6,
};

function nextWeekdayIso(targetDow) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    let diff = (targetDow - d.getDay() + 7) % 7;
    if (diff === 0) diff = 7;
    d.setDate(d.getDate() + diff);
    return toIsoDate(d);
}

function pad2(n) {
    return String(n).padStart(2, '0');
}

function toIsoDate(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function addDaysFromToday(days) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return toIsoDate(d);
}

function capitalizeProvider(raw) {
    const clean = String(raw || '').trim().replace(/[.,!?;:]+$/g, '').trim();
    if (!clean) return 'Otro';
    const low = stripAccents(clean);
    if (low === 'cashea') return 'Cashea';
    if (low === 'krece') return 'Krece';
    if (low === 'ubii') return 'Ubii';
    if (low === 'shein') return 'Shein';
    if (low.includes('tarjeta')) return 'Tarjeta';
    if (low.includes('prestamo')) return 'Préstamo';
    return clean
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ')
        .slice(0, 32);
}

function parseScheduleFromText(rawText, providerName = '') {
    const q = stripAccents(rawText).trim();
    const noDueDate = /\b(sin\s+fecha|no\s+tiene\s+fecha|no\s+tengo\s+fecha|sin\s+recordatorio|sin\s+aviso|ninguna\s+fecha|no\s+me\s+avises|sin\s+notificacion|no\s+se\s+la\s+fecha|guardar\s+asi)\b/.test(q);

    let installmentsCount = null;
    const cuotasMatch = q.match(/\b(\d{1,2})\s*(?:cuotas?|pagos?|partes?)\b/);
    if (cuotasMatch) {
        installmentsCount = Math.min(Math.max(parseInt(cuotasMatch[1], 10) || 1, 1), 36);
    } else if (/\b(?:un|una|1)\s*(?:sola\s+)?(?:cuota|pago)\b|\b(?:de\s+contado|un\s+solo\s+pago|todo\s+junto)\b/.test(q)) {
        installmentsCount = 1;
    }

    let intervalDays = null;
    const everyDaysMatch = q.match(/\bcada\s+(\d{1,2})\s*dias?\b/);
    if (everyDaysMatch) {
        intervalDays = Math.min(Math.max(parseInt(everyDaysMatch[1], 10) || 14, 1), 60);
    } else if (/\b(semanal|cada\s+semana)\b/.test(q)) {
        intervalDays = 7;
    } else if (/\b(quincenal|cada\s+quincena)\b/.test(q)) {
        intervalDays = 15;
    } else if (/\b(mensual|cada\s+mes)\b/.test(q)) {
        intervalDays = 30;
    } else {
        const lowProv = stripAccents(providerName);
        intervalDays = (lowProv === 'cashea' || lowProv === 'krece') ? 14 : 30;
    }

    let firstDueDate = null;
    if (!noDueDate) {
        const now = new Date();
        now.setHours(12, 0, 0, 0);

        const isoMatch = q.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
        const dmyMatch = q.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](20\d{2}|\d{2}))?\b/);
        const wordMonthMatch = q.match(/\b(\d{1,2})\s*(?:de\s+)?(enero|ene|febrero|feb|marzo|mar|abril|abr|mayo|may|junio|jun|julio|jul|agosto|ago|septiembre|sep|setiembre|octubre|oct|noviembre|nov|diciembre|dic)\b/);
        const inDaysMatch = q.match(/\ben\s+(\d{1,2})\s*dias?\b/);
        const inWeeksMatch = q.match(/\ben\s+(\d{1,2})\s*semanas?\b/);
        const inMonthsMatch = q.match(/\ben\s+(\d{1,2})\s*mes(?:es)?\b/);
        const weekdayMatch = q.match(/\b(?:el\s+|para\s+el\s+|proximo\s+)?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/);
        const dayOnlyMatch = q.match(/\b(?:para\s+el|el|dia)\s+(\d{1,2})\b/);

        if (isoMatch) {
            firstDueDate = `${isoMatch[1]}-${pad2(isoMatch[2])}-${pad2(isoMatch[3])}`;
        } else if (dmyMatch) {
            const day = parseInt(dmyMatch[1], 10);
            const month = parseInt(dmyMatch[2], 10);
            let year = now.getFullYear();
            if (dmyMatch[3]) {
                year = dmyMatch[3].length === 2 ? 2000 + parseInt(dmyMatch[3], 10) : parseInt(dmyMatch[3], 10);
            } else {
                const candidate = new Date(year, month - 1, day, 12);
                if (candidate.getTime() < now.getTime() - 2 * 86400000) year += 1;
            }
            if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
                firstDueDate = `${year}-${pad2(month)}-${pad2(day)}`;
            }
        } else if (wordMonthMatch) {
            const day = parseInt(wordMonthMatch[1], 10);
            const month = SPANISH_MONTHS[wordMonthMatch[2]];
            let year = now.getFullYear();
            const candidate = new Date(year, month - 1, day, 12);
            if (candidate.getTime() < now.getTime() - 2 * 86400000) year += 1;
            if (month && day >= 1 && day <= 31) {
                firstDueDate = `${year}-${pad2(month)}-${pad2(day)}`;
            }
        } else if (/\bpasado\s+manana\b/.test(q)) {
            firstDueDate = addDaysFromToday(2);
        } else if (/\bmanana\b/.test(q)) {
            firstDueDate = addDaysFromToday(1);
        } else if (/\bhoy\b/.test(q)) {
            firstDueDate = addDaysFromToday(0);
        } else if (inDaysMatch) {
            firstDueDate = addDaysFromToday(parseInt(inDaysMatch[1], 10));
        } else if (inWeeksMatch) {
            firstDueDate = addDaysFromToday(parseInt(inWeeksMatch[1], 10) * 7);
        } else if (inMonthsMatch) {
            firstDueDate = addDaysFromToday(parseInt(inMonthsMatch[1], 10) * 30);
        } else if (weekdayMatch) {
            firstDueDate = nextWeekdayIso(SPANISH_WEEKDAYS[weekdayMatch[1]]);
        } else if (dayOnlyMatch) {
            const day = parseInt(dayOnlyMatch[1], 10);
            if (day >= 1 && day <= 31) {
                let year = now.getFullYear();
                let month = now.getMonth() + 1;
                if (day < now.getDate()) {
                    month += 1;
                    if (month > 12) { month = 1; year += 1; }
                }
                firstDueDate = `${year}-${pad2(month)}-${pad2(day)}`;
            }
        }
    }

    return { installmentsCount, intervalDays, firstDueDate, noDueDate };
}

function extractDebtItemsFromText(rawText) {
    const q = stripAccents(rawText).trim();
    if (!DEBT_ADD_INTENT_REGEX.test(q)) return [];

    // Limpiar clausulas de horario/cuotas para no ensuciar nombres de proveedores
    const cleaned = q
        .replace(/\b(?:en\s+)?\d{1,2}\s*(?:cuotas?|pagos?)\b/g, ' ')
        .replace(/\b(?:para\s+el|el\s+dia|dia)\s+\d{1,2}(?:[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?|\s+de\s+[a-z]+)?\b/g, ' ')
        .replace(/\b(?:sin\s+fecha|no\s+tiene\s+fecha|sin\s+aviso|sin\s+recordatorio|cada\s+\d+\s*dias?|quincenal|mensual|semanal)\b/g, ' ');

    const items = [];
    const pairRegex = /(?:\$|usd)?\s*(\d+(?:[.,]\d+)?)\s*(?:\$|usd|dolares|dolar|usdt)?\s+(?:(?:en|a|con|de)\s+)?([a-z][a-z0-9\s]{0,26}?)(?=(?:\s+(?:y|e)\s+(?:debo\s+)?(?:\$|usd)?\d|\s*[,;]|\s+(?:debo\s+)?(?:\$|usd)?\d+\s*(?:\$|usd|dolares|dolar|usdt)?\s+(?:en|a|con|de)\b|\s*$))/gi;

    let match;
    while ((match = pairRegex.exec(cleaned)) !== null) {
        const amountUsd = parseAmount(match[1]);
        const rawProv = String(match[2] || '')
            .replace(/\b(el|la|los|las|mi|mis|un|una)\s+/g, '')
            .trim();
        const firstWord = rawProv.split(/\s+/)[0] || '';
        if (
            Number.isFinite(amountUsd) &&
            amountUsd > 0 &&
            rawProv.length >= 2 &&
            !CURRENCY_STOP_WORDS.has(firstWord) &&
            !CURRENCY_STOP_WORDS.has(rawProv)
        ) {
            items.push({
                amountUsd: Number(amountUsd.toFixed(2)),
                provider: capitalizeProvider(rawProv),
            });
        }
    }
    return items;
}

export function isFinanceQuestion(rawQuestion) {
    const q = stripAccents(rawQuestion).trim();
    return FINANCE_QUERY_REGEX.test(q) || DEBT_ADD_INTENT_REGEX.test(q);
}

async function getFinanceSession() {
    try {
        const raw = await AsyncStorage.getItem(FINANCE_SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed?.token || !parsed?.user) return null;
        return parsed;
    } catch {
        return null;
    }
}

async function fetchFinanceSnapshot() {
    const session = await getFinanceSession();
    if (!session) return { loggedIn: false, token: null, user: null, debts: [] };
    try {
        const res = await axios.get(`${FINANCE_API_URL}/debts`, {
            headers: { Authorization: `Bearer ${session.token}` },
            timeout: 6000,
        });
        return {
            loggedIn: true,
            token: session.token,
            user: session.user,
            debts: Array.isArray(res.data?.debts) ? res.data.debts : [],
        };
    } catch (err) {
        if (err?.response?.status === 401) {
            await AsyncStorage.removeItem(FINANCE_SESSION_KEY).catch(() => {});
            return { loggedIn: false, token: null, user: null, debts: [] };
        }
        return { loggedIn: true, token: session.token, user: session.user, debts: null };
    }
}

async function apiCreateDebt(token, payload) {
    const res = await axios.post(`${FINANCE_API_URL}/debts`, payload, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 8000,
    });
    return res.data?.debt || null;
}

async function apiPayNextDebt(token, debtId) {
    const res = await axios.post(`${FINANCE_API_URL}/debts/${debtId}/pay`, {}, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 8000,
    });
    return res.data?.debt || null;
}

async function apiUpdateDebtSchedule(token, debtId, payload) {
    const res = await axios.patch(`${FINANCE_API_URL}/debts/${debtId}/schedule`, payload, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 8000,
    });
    return res.data?.debt || null;
}

async function apiDeleteDebt(token, debtId) {
    const res = await axios.delete(`${FINANCE_API_URL}/debts/${debtId}`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 8000,
    });
    return Boolean(res.data?.ok);
}

function summarizeDebtsTotals(debts = [], bcvUsd = 0, binanceUsd = 0) {
    const activeDebts = (debts || []).filter((d) => d && !d.completed);
    const todayIso = toIsoDate(new Date());
    let totalPendingUsd = 0;
    let totalLateFeeUsd = 0;
    let overdueCount = 0;
    let overdueUsd = 0;
    let nextDue = null;
    const detailLines = [];

    for (const debt of activeDebts) {
        const list = Array.isArray(debt.installments) ? debt.installments : [];
        const pendingInsts = list.filter((i) => !i.paid);
        const instRem = pendingInsts.reduce((acc, i) => acc + (Number(i.amount ?? i.amountUsd ?? 0)), 0);
        const mora = Number(debt.lateFeeUsd || 0);
        const debtRem = instRem + mora;
        totalPendingUsd += debtRem;
        totalLateFeeUsd += mora;

        const overdueInsts = pendingInsts.filter((i) => Boolean(i.overdue) || (i.dueDate && String(i.dueDate) < todayIso));
        const debtHasOverdue = overdueInsts.length > 0 || mora > 0 || Boolean(debt.hasOverdue);
        if (overdueInsts.length > 0) {
            overdueCount += overdueInsts.length;
            overdueUsd += overdueInsts.reduce((acc, i) => acc + (Number(i.amount ?? i.amountUsd ?? 0)), 0);
        }

        const withDate = pendingInsts
            .filter((i) => Boolean(i.dueDate))
            .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
        const nextInst = withDate[0];
        if (nextInst && (!nextDue || String(nextInst.dueDate) < String(nextDue.dueDate))) {
            nextDue = {
                provider: debt.provider,
                description: debt.description,
                amount: Number(nextInst.amount ?? nextInst.amountUsd ?? 0),
                dueDate: nextInst.dueDate,
                isOverdue: Boolean(nextInst.overdue) || String(nextInst.dueDate) < todayIso,
            };
        }

        const moraTag = mora > 0 ? ` + $${formatNumber(mora)} mora` : '';
        const statusTag = debtHasOverdue
            ? ' · ⚠️ VENCIDA'
            : (nextInst ? ` · próx. ${nextInst.dueDate}` : ' · sin fecha');
        detailLines.push(
            `• ${debt.provider}: $${formatNumber(debtRem)} (${pendingInsts.length} cuota${pendingInsts.length === 1 ? '' : 's'}${moraTag}${statusTag})`
        );
    }

    const totalLines = [
        totalLateFeeUsd > 0
            ? `Total acumulado (incl. $${formatNumber(totalLateFeeUsd)} mora): $${formatNumber(totalPendingUsd)} USD`
            : `Total acumulado: $${formatNumber(totalPendingUsd)} USD`,
    ];
    if (bcvUsd > 0) totalLines.push(`• A tasa BCV: ${formatNumber(totalPendingUsd * bcvUsd)} Bs`);
    if (binanceUsd > 0) totalLines.push(`• A Binance P2P: ${formatNumber(totalPendingUsd * binanceUsd)} Bs`);

    return { activeDebts, totalPendingUsd, totalLateFeeUsd, overdueCount, overdueUsd, nextDue, detailLines, totalLines };
}

function buildFinanceReply(rawQuestion, snapshot, bcvUsd, binanceUsd) {
    if (!snapshot?.loggedIn) {
        return {
            text: 'Para consultar o registrar tus finanzas, deudas o cuotas (Cashea, Krece, Ubii, Shein, tarjetas o préstamos), primero debes iniciar sesión o registrarte.\n\nSolo el panel de Finanzas requiere cuenta; todo lo demás en La Tasa funciona sin registro. Toca el botón para entrar ahora:',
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
    const activeDebts = (snapshot.debts || []).filter((d) => d && !d.completed);

    if (activeDebts.length === 0) {
        return {
            text: `¡Excelente, ${firstName}! No tienes deudas pendientes registradas ($0,00).\n\nPara agregarlas, escríbeme por ejemplo:\n• "Debo 26$ en Cashea"\n• "Debo 25 en Shein y 34 en Krece"\n• 📸 O envíame una captura con el botón de cámara abajo para hacerlo más fácil (se destruye al instante).`,
            action: { label: 'Ir a mis Finanzas', tab: 'finance' },
        };
    }

    // Si menciona un proveedor especifico que existe en sus deudas
    const matchedDebtProv = activeDebts.find((d) => q.includes(stripAccents(d.provider || '')));
    const filtered = matchedDebtProv
        ? activeDebts.filter((d) => stripAccents(d.provider || '') === stripAccents(matchedDebtProv.provider || ''))
        : activeDebts;

    const { totalPendingUsd, totalLateFeeUsd, overdueCount, overdueUsd, nextDue, detailLines } = summarizeDebtsTotals(filtered, bcvUsd, binanceUsd);
    const hasAlerts = overdueCount > 0 || totalLateFeeUsd > 0;

    const headerLine = hasAlerts
        ? `⚠️ Atención ${firstName}, tienes pagos vencidos / mora${matchedDebtProv ? ` en ${matchedDebtProv.provider}` : ''}:`
        : (matchedDebtProv
            ? `Resumen de ${matchedDebtProv.provider}, ${firstName}:`
            : `✅ Vas al día con tus cuotas, ${firstName}:`);

    const lines = [headerLine];
    if (overdueCount > 0) {
        lines.push(`• Cuotas vencidas: ${overdueCount} ($${formatNumber(overdueUsd)} USD)`);
    }
    if (totalLateFeeUsd > 0) {
        lines.push(`• Mora / Recargos: $${formatNumber(totalLateFeeUsd)} USD`);
    }
    lines.push(`Total pendiente${totalLateFeeUsd > 0 ? ' (incl. mora)' : ''}: $${formatNumber(totalPendingUsd)} USD`);
    if (bcvUsd > 0) lines.push(`• A tasa BCV: ${formatNumber(totalPendingUsd * bcvUsd)} Bs`);
    if (binanceUsd > 0) lines.push(`• A Binance P2P: ${formatNumber(totalPendingUsd * binanceUsd)} Bs`);

    if (nextDue) {
        lines.push(
            nextDue.isOverdue
                ? `\n⚠️ Cuota vencida prioritaria: ${nextDue.provider} · $${formatNumber(nextDue.amount)} (venció ${nextDue.dueDate})`
                : `\nPróximo vencimiento: ${nextDue.provider} · $${formatNumber(nextDue.amount)} (${nextDue.dueDate})`
        );
    }

    lines.push('\nDetalle:');
    lines.push(...detailLines.slice(0, 6));
    if (detailLines.length > 6) {
        lines.push(`...y ${detailLines.length - 6} deuda(s) más.`);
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
            text: `¡Épale! Soy Manguangua, tu asistente inteligente de La Tasa.\n\nPregúntame lo que necesites en lenguaje normal:\n• "¿Cuánto son 12$ en bolívares?" o "¿Cómo está Binance?"\n• "Debo 26$ en Cashea" o "Debo 25 en Shein y 34 en Krece"\n• 📸 O envíame una captura de pantalla con el botón de cámara abajo para agregar tus deudas más fácil.`,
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
        text: `Puedo ayudarte con tus tasas y finanzas. Prueba:\n• "¿Cuánto son 12$ en bolívares?" o "¿Cómo está Binance?"\n• "Debo 26$ en Cashea" o "Debo 25 en Shein y 34 en Krece"\n• 📸 O envíame una captura con el botón de cámara abajo para agregar tus deudas al instante.`,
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

    const memory = context?.memory || {};
    const qClean = stripAccents(rawQuestion).trim();
    const activePending = memory?.pendingDebt && (Date.now() - (memory.pendingDebt.createdAt || 0) < 15 * 60 * 1000)
        ? memory.pendingDebt
        : null;

    // A) Continuacion de una deuda en proceso (esperando cuotas y/o fecha)
    if (activePending) {
        if (/^(cancelar|cancela|no|olvidalo|dejalo|salir)$/.test(qClean)) {
            return {
                text: `Listo, cancelé el registro de ${activePending.provider} ($${formatNumber(activePending.amountUsd)}).`,
                nextMemory: { pendingDebt: null },
                engine: 'local-finance-cancel',
            };
        }

        const sched = parseScheduleFromText(rawQuestion, activePending.provider);
        // Si el usuario solo escribio un numero (ej: "3"), interpretarlo como cuotas si aun no tiene cuotas
        let inferredCuotas = sched.installmentsCount;
        if (!inferredCuotas && !activePending.installmentsCount && /^\d{1,2}$/.test(qClean)) {
            inferredCuotas = Math.min(Math.max(parseInt(qClean, 10) || 1, 1), 36);
        }

        const nextCuotas = inferredCuotas || activePending.installmentsCount || null;
        const nextInterval = sched.intervalDays || activePending.intervalDays || 14;
        const hasDateAnswer = Boolean(sched.firstDueDate) || sched.noDueDate;

        // Si el usuario dio cuotas pero aun no dijo fecha ni "sin fecha", preguntar solo la fecha
        if (nextCuotas && !hasDateAnswer) {
            return {
                text: `Anotado: ${nextCuotas} cuota${nextCuotas === 1 ? '' : 's'} para ${activePending.provider} ($${formatNumber(activePending.amountUsd)}).\n\n¿Para qué fecha toca la primera cuota? (Ej: "28/12", "en 14 días", "mañana" o escribe "sin fecha" si no quieres notificación).`,
                nextMemory: {
                    pendingDebt: {
                        ...activePending,
                        installmentsCount: nextCuotas,
                        intervalDays: nextInterval,
                    },
                },
                engine: 'local-finance-ask-date',
            };
        }

        // Si ya tenemos fecha o "sin fecha", guardamos la deuda en Firebase!
        if (hasDateAnswer) {
            const snapshot = await fetchFinanceSnapshot();
            if (!snapshot.loggedIn || !snapshot.token) {
                return {
                    text: 'Tu sesión de Finanzas expiró. Inicia sesión de nuevo para guardar esta deuda:',
                    action: { label: 'Iniciar sesión en Finanzas', tab: 'finance' },
                    nextMemory: { pendingDebt: null },
                    engine: 'local-finance-gate',
                };
            }

            const finalCuotas = nextCuotas || 1;
            try {
                const created = await apiCreateDebt(snapshot.token, {
                    provider: activePending.provider,
                    description: activePending.provider,
                    totalAmount: activePending.amountUsd,
                    installmentsCount: finalCuotas,
                    intervalDays: nextInterval,
                    firstDueDate: sched.noDueDate ? null : sched.firstDueDate,
                    noDueDate: sched.noDueDate,
                });

                const refreshed = await fetchFinanceSnapshot();
                const totals = summarizeDebtsTotals(refreshed.debts || [], bcvUsd, binanceUsd);
                const instList = Array.isArray(created?.installments) ? created.installments : [];
                const datesPreview = instList
                    .filter((i) => i.dueDate)
                    .slice(0, 4)
                    .map((i) => `• Cuota #${i.number}: $${formatNumber(i.amount)} (${i.dueDate})`);

                const lines = [
                    `✅ ¡Deuda guardada en Finanzas!`,
                    `• ${activePending.provider}: $${formatNumber(activePending.amountUsd)} USD en ${finalCuotas} cuota${finalCuotas === 1 ? '' : 's'}`,
                ];
                if (datesPreview.length > 0) {
                    lines.push(...datesPreview);
                    lines.push('🔔 Te enviaré notificación push cuando se acerque cada fecha.');
                } else {
                    lines.push('🔕 Guardada sin fecha (no enviará notificaciones).');
                }
                lines.push('');
                lines.push(...totals.totalLines);

                return {
                    text: lines.join('\n'),
                    action: { label: 'Ver mis Finanzas', tab: 'finance' },
                    nextMemory: { pendingDebt: null },
                    engine: 'local-finance-created',
                };
            } catch (err) {
                return {
                    text: `No pude guardar la deuda en este momento (${err?.response?.data?.error || 'sin conexión'}). Intenta de nuevo en unos segundos.`,
                    action: { label: 'Abrir Finanzas', tab: 'finance' },
                    nextMemory: { pendingDebt: null },
                    engine: 'local-finance-error',
                };
            }
        }

        // Si el usuario respondio algo que no es una nueva deuda ni fecha/cuota clara, guiarlo suavemente
        if (extractDebtItemsFromText(rawQuestion).length === 0) {
            return {
                text: `Para terminar de guardar ${activePending.provider} ($${formatNumber(activePending.amountUsd)} USD), dime:\n• Cuotas y fecha (ej: "3 cuotas el 28/12", "1 pago el viernes" o "sin fecha")\n• O escribe "cancelar" si prefieres dejarlo para después.`,
                nextMemory: { pendingDebt: activePending },
                engine: 'local-finance-reprompt',
            };
        }
    }

    // B) Detectar solicitud de agregar 1 o varias deudas (ej. "debo 26$ en cashea", "debo 25 en shein y 34 en cashea")
    const extractedDebts = extractDebtItemsFromText(rawQuestion);
    if (extractedDebts.length > 0) {
        const snapshot = await fetchFinanceSnapshot();
        if (!snapshot.loggedIn || !snapshot.token) {
            return {
                text: 'Para agregar y llevar el control de tus deudas (Cashea, Krece, Ubii, Shein, etc.), primero debes iniciar sesión o registrarte en Finanzas.\n\nSolo Finanzas requiere cuenta; el resto de la app sigue libre. Toca abajo para entrar:',
                action: { label: 'Iniciar sesión en Finanzas', tab: 'finance' },
                engine: 'local-finance-gate',
            };
        }

        // Caso 1: Varias deudas en un mismo mensaje -> las guardamos todas de inmediato y sacamos las cuentas
        if (extractedDebts.length > 1) {
            const sched = parseScheduleFromText(rawQuestion, '');
            const savedList = [];
            let batchSum = 0;

            for (const item of extractedDebts) {
                try {
                    const created = await apiCreateDebt(snapshot.token, {
                        provider: item.provider,
                        description: item.provider,
                        totalAmount: item.amountUsd,
                        installmentsCount: sched.installmentsCount || 1,
                        intervalDays: sched.intervalDays || 14,
                        firstDueDate: sched.firstDueDate || null,
                        noDueDate: !sched.firstDueDate,
                    });
                    if (created) {
                        savedList.push(item);
                        batchSum += item.amountUsd;
                    }
                } catch {}
            }

            if (savedList.length === 0) {
                return {
                    text: 'No pude guardar esas deudas por un error de conexión. Intenta de nuevo en unos segundos.',
                    action: { label: 'Abrir Finanzas', tab: 'finance' },
                    engine: 'local-finance-error',
                };
            }

            const refreshed = await fetchFinanceSnapshot();
            const totals = summarizeDebtsTotals(refreshed.debts || [], bcvUsd, binanceUsd);

            const lines = [
                `✅ Agregué ${savedList.length} deudas a tus Finanzas:`,
                ...savedList.map((d) => `• ${d.provider}: $${formatNumber(d.amountUsd)} USD`),
                `Subtotal agregado: $${formatNumber(batchSum)} USD`,
                '',
                ...totals.totalLines,
                '',
                sched.firstDueDate
                    ? `🔔 Recordatorio activado para ${sched.firstDueDate}.`
                    : '🔕 Guardadas sin fecha (sin notificaciones). Si quieres activar aviso en alguna, dime por ejemplo: "ponle 3 cuotas el 28/12 a Cashea".',
            ];

            return {
                text: lines.join('\n'),
                action: { label: 'Ver mis Finanzas', tab: 'finance' },
                engine: 'local-finance-batch',
            };
        }

        // Caso 2: Una sola deuda -> si ya trae fecha o "sin fecha" la guardamos directo; si no, preguntamos cuotas y fecha!
        const single = extractedDebts[0];
        const sched = parseScheduleFromText(rawQuestion, single.provider);
        const hasDateAnswer = Boolean(sched.firstDueDate) || sched.noDueDate;

        if (!hasDateAnswer) {
            return {
                text: `¡Perfecto! Voy a agregar $${formatNumber(single.amountUsd)} USD en ${single.provider}.\n\nDime para guardarla:\n• ¿En cuántas cuotas es? (ej: 3 cuotas o 1 pago)\n• ¿Para qué fecha tienes la primera cuota? (ej: 28/12, en 14 días, o escribe "sin fecha" si no quieres notificación).`,
                nextMemory: {
                    pendingDebt: {
                        provider: single.provider,
                        amountUsd: single.amountUsd,
                        installmentsCount: sched.installmentsCount || null,
                        intervalDays: sched.intervalDays || 14,
                        createdAt: Date.now(),
                    },
                },
                engine: 'local-finance-ask-details',
            };
        }

        const finalCuotas = sched.installmentsCount || 1;
        try {
            const created = await apiCreateDebt(snapshot.token, {
                provider: single.provider,
                description: single.provider,
                totalAmount: single.amountUsd,
                installmentsCount: finalCuotas,
                intervalDays: sched.intervalDays || 14,
                firstDueDate: sched.noDueDate ? null : sched.firstDueDate,
                noDueDate: sched.noDueDate,
            });

            const refreshed = await fetchFinanceSnapshot();
            const totals = summarizeDebtsTotals(refreshed.debts || [], bcvUsd, binanceUsd);
            const instList = Array.isArray(created?.installments) ? created.installments : [];
            const datesPreview = instList
                .filter((i) => i.dueDate)
                .slice(0, 4)
                .map((i) => `• Cuota #${i.number}: $${formatNumber(i.amount)} (${i.dueDate})`);

            const lines = [
                `✅ ¡Listo! Agregué $${formatNumber(single.amountUsd)} USD en ${single.provider} (${finalCuotas} cuota${finalCuotas === 1 ? '' : 's'}).`,
            ];
            if (datesPreview.length > 0) {
                lines.push(...datesPreview);
                lines.push('🔔 Te avisaré por notificación cuando se acerque cada fecha.');
            } else {
                lines.push('🔕 Guardada sin fecha (no enviará notificaciones).');
            }
            lines.push('');
            lines.push(...totals.totalLines);

            return {
                text: lines.join('\n'),
                action: { label: 'Ver mis Finanzas', tab: 'finance' },
                engine: 'local-finance-created',
            };
        } catch (err) {
            return {
                text: `No pude guardar la deuda (${err?.response?.data?.error || 'error de conexión'}).`,
                action: { label: 'Abrir Finanzas', tab: 'finance' },
                engine: 'local-finance-error',
            };
        }
    }

    // C) Actualizar fecha/cuotas de una deuda existente (ej: "ponle 3 cuotas el 28/12 a cashea")
    if (/\b(ponle|ponerle|cambiar|actualiza|actualizar|agrega|agregar)\b.*\b(fecha|cuota|cuotas|recordatorio)\b/.test(qClean)) {
        const snapshot = await fetchFinanceSnapshot();
        if (!snapshot.loggedIn || !snapshot.token) {
            return {
                text: 'Primero inicia sesión en Finanzas para actualizar las fechas de tus deudas:',
                action: { label: 'Iniciar sesión en Finanzas', tab: 'finance' },
                engine: 'local-finance-gate',
            };
        }
        const activeDebts = (snapshot.debts || []).filter((d) => d && !d.completed);
        const target = activeDebts.find((d) => qClean.includes(stripAccents(d.provider || '')));
        if (target) {
            const sched = parseScheduleFromText(rawQuestion, target.provider);
            if (sched.firstDueDate || sched.noDueDate) {
                try {
                    const updated = await apiUpdateDebtSchedule(snapshot.token, target.id, {
                        installmentsCount: sched.installmentsCount || target.installmentsCount || 1,
                        intervalDays: sched.intervalDays || target.intervalDays || 14,
                        firstDueDate: sched.noDueDate ? null : sched.firstDueDate,
                        noDueDate: sched.noDueDate,
                    });
                    const nextDate = (updated?.installments || []).find((i) => !i.paid)?.dueDate;
                    return {
                        text: nextDate
                            ? `✅ Actualicé ${target.provider} a ${updated.installmentsCount} cuota(s). Próxima fecha: ${nextDate}.\n🔔 Te avisaré cuando se acerque el vencimiento.`
                            : `✅ Actualicé ${target.provider} sin fecha (notificaciones desactivadas).`,
                        action: { label: 'Ver mis Finanzas', tab: 'finance' },
                        engine: 'local-finance-updated',
                    };
                } catch {}
            }
        }
    }

    // D2) Eliminar deuda desde el chat (ej: "elimina cashea", "borra la deuda de shein")
    if (/\b(elimina|eliminar|borra|borrar|quita|quitar)\b/.test(qClean)) {
        const snapshot = await fetchFinanceSnapshot();
        if (!snapshot.loggedIn || !snapshot.token) {
            return {
                text: 'Primero inicia sesión en Finanzas para eliminar deudas:',
                action: { label: 'Iniciar sesión en Finanzas', tab: 'finance' },
                engine: 'local-finance-gate',
            };
        }
        const allDebts = snapshot.debts || [];
        const target = allDebts.find((d) => qClean.includes(stripAccents(d.provider || '')));
        if (target) {
            try {
                await apiDeleteDebt(snapshot.token, target.id);
                const refreshed = await fetchFinanceSnapshot();
                const totals = summarizeDebtsTotals(refreshed.debts || [], bcvUsd, binanceUsd);
                return {
                    text: `🗑️ Eliminé tu deuda de ${target.provider} ($${formatNumber(target.totalAmount)} USD).\n\n${totals.totalLines.join('\n')}`,
                    action: { label: 'Ver mis Finanzas', tab: 'finance' },
                    engine: 'local-finance-deleted',
                };
            } catch {}
        }
    }

    // D) Marcar cuota pagada desde el chat (ej: "ya pague cashea", "pague cuota de krece")
    if (/\b(ya\s+pague|pague\s+la\s+cuota|pague\s+cuota|pague\s+en|pague\s+a|marcar\s+pagada)\b/.test(qClean)) {
        const snapshot = await fetchFinanceSnapshot();
        if (!snapshot.loggedIn || !snapshot.token) {
            return {
                text: 'Primero inicia sesión en Finanzas para registrar pagos:',
                action: { label: 'Iniciar sesión en Finanzas', tab: 'finance' },
                engine: 'local-finance-gate',
            };
        }
        const activeDebts = (snapshot.debts || []).filter((d) => d && !d.completed);
        const target = activeDebts.find((d) => qClean.includes(stripAccents(d.provider || '')));
        if (target) {
            try {
                const updated = await apiPayNextDebt(snapshot.token, target.id);
                const refreshed = await fetchFinanceSnapshot();
                const totals = summarizeDebtsTotals(refreshed.debts || [], bcvUsd, binanceUsd);
                const statusMsg = updated?.completed
                    ? `🎉 ¡Deuda de ${target.provider} completamente pagada!`
                    : `✅ Cuota de ${target.provider} marcada como pagada.`;
                return {
                    text: `${statusMsg}\n\n${totals.totalLines.join('\n')}`,
                    action: { label: 'Ver mis Finanzas', tab: 'finance' },
                    engine: 'local-finance-paid',
                };
            } catch {}
        }
    }

    // E) Si pregunta sobre finanzas/deudas/cuotas/mora/presupuesto -> consultar Firebase y potenciar respuesta con Gemini IA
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

        // Enviar datos reales de sus deudas a Gemini para respuestas estrategicas e inteligentes
        try {
            const res = await axios.post(
                MANGUANGUA_API_URL,
                {
                    message: rawQuestion,
                    history: recentMessages.slice(-10).map((m) => ({ from: m.from, text: m.text })),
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
                { timeout: 10000 }
            );
            if (res.data?.ok && res.data?.reply) {
                return {
                    text: res.data.reply,
                    action: financeReply.action,
                    engine: 'ai-finance',
                };
            }
        } catch {
            // Fallback instantaneo al motor local exacto
        }

        return {
            text: financeReply.text,
            action: financeReply.action,
            engine: 'local-finance',
        };
    }

    const localResult = askManguanguaLocal(rawQuestion, context);

    // Tambien enriquecer preguntas generales con el snapshot financiero si esta logueado (ej. "si cobro $100 que hago?")
    try {
        const session = await getFinanceSession();
        if (session?.token) {
            const snap = await fetchFinanceSnapshot();
            if (snap.loggedIn && Array.isArray(snap.debts) && snap.debts.length > 0) {
                financeLoggedIn = true;
                financeSummaryText = buildFinanceReply('resumen', snap, bcvUsd, binanceUsd).summaryText || '';
            }
        }
    } catch {}

    try {
        const res = await axios.post(
            MANGUANGUA_API_URL,
            {
                message: rawQuestion,
                history: recentMessages.slice(-10).map((m) => ({ from: m.from, text: m.text })),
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
            { timeout: 10000 }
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
