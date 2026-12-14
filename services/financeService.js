const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { getDatabaseInstance } = require('./firebaseStats');
const { sendFinanceDueNotification } = require('../utils/pushNotifications');

const JWT_SECRET = process.env.JWT_SECRET || process.env.ADMIN_KEY || 'latasa_finance_secret_2026';
const JWT_EXPIRES = '90d';

// Respaldo en memoria solo para pruebas locales sin Firebase
const memUsers = new Map();
const memIdentifierIndex = new Map();
const memDebts = new Map();

function normalizeIdentifier(raw, mode) {
    const str = String(raw || '').trim();
    if (!str) return null;

    if (mode === 'phone' || (!mode && !str.includes('@'))) {
        let digits = str.replace(/\D/g, '');
        if (digits.startsWith('0') && digits.length === 11) {
            digits = '58' + digits.slice(1);
        } else if (digits.length === 10 && /^4(12|14|16|22|24|26)/.test(digits)) {
            digits = '58' + digits;
        }
        if (digits.length < 10 || digits.length > 15) return null;
        return {
            type: 'phone',
            display: `+${digits}`,
            key: `phone_${digits}`
        };
    }

    const email = str.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
    const keyHash = crypto.createHash('sha256').update(email).digest('hex').slice(0, 28);
    return {
        type: 'email',
        display: email,
        key: `email_${keyHash}`
    };
}

function signToken(user) {
    return jwt.sign(
        { uid: user.id, name: user.name, identifier: user.identifier },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES }
    );
}

function verifyToken(token) {
    if (!token) return null;
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch {
        return null;
    }
}

async function registerFinanceUser({ name, identifier, password, mode }) {
    const cleanName = String(name || '').trim().slice(0, 40);
    if (cleanName.length < 2) {
        return { ok: false, status: 400, error: 'Escribe tu nombre (mínimo 2 letras).' };
    }

    const norm = normalizeIdentifier(identifier, mode);
    if (!norm) {
        return {
            ok: false,
            status: 400,
            error: mode === 'phone'
                ? 'Ingresa un número de teléfono válido (ej. 04141234567 o +584141234567).'
                : 'Ingresa un correo electrónico válido.'
        };
    }

    const pwd = String(password || '');
    if (pwd.length < 6) {
        return { ok: false, status: 400, error: 'La contraseña debe tener al menos 6 caracteres.' };
    }

    const db = getDatabaseInstance();
    const now = Date.now();
    const passwordHash = await bcrypt.hash(pwd, 10);
    const uid = `u_${now.toString(36)}_${crypto.randomBytes(4).toString('hex')}`;

    const userRecord = {
        id: uid,
        name: cleanName,
        identifier: norm.display,
        identifierType: norm.type,
        identifierKey: norm.key,
        passwordHash,
        createdAt: now
    };

    if (!db) {
        if (memIdentifierIndex.has(norm.key)) {
            return { ok: false, status: 409, error: 'Ya existe una cuenta con ese correo o teléfono. Inicia sesión.' };
        }
        memIdentifierIndex.set(norm.key, uid);
        memUsers.set(uid, userRecord);
        const publicUser = { id: uid, name: cleanName, identifier: norm.display, identifierType: norm.type };
        return { ok: true, token: signToken(publicUser), user: publicUser };
    }

    const indexRef = db.ref(`finance/index/${norm.key}`);
    let alreadyExists = false;
    const tx = await indexRef.transaction((current) => {
        if (current) {
            alreadyExists = true;
            return;
        }
        alreadyExists = false;
        return uid;
    });

    if (alreadyExists || !tx.committed) {
        return { ok: false, status: 409, error: 'Ya existe una cuenta con ese correo o teléfono. Inicia sesión.' };
    }

    await db.ref(`finance/users/${uid}`).set(userRecord);

    const publicUser = { id: uid, name: cleanName, identifier: norm.display, identifierType: norm.type };
    return { ok: true, token: signToken(publicUser), user: publicUser };
}

async function loginFinanceUser({ identifier, password, mode }) {
    const norm = normalizeIdentifier(identifier, mode);
    if (!norm) {
        return { ok: false, status: 400, error: 'Correo o número de teléfono inválido.' };
    }

    const pwd = String(password || '');
    if (!pwd) {
        return { ok: false, status: 400, error: 'Ingresa tu contraseña.' };
    }

    const db = getDatabaseInstance();
    let userRecord = null;

    if (!db) {
        const uid = memIdentifierIndex.get(norm.key);
        if (uid) userRecord = memUsers.get(uid);
    } else {
        const uidSnap = await db.ref(`finance/index/${norm.key}`).once('value');
        const uid = uidSnap.val();
        if (uid) {
            const userSnap = await db.ref(`finance/users/${uid}`).once('value');
            userRecord = userSnap.val();
        }
    }

    if (!userRecord || !userRecord.passwordHash) {
        return { ok: false, status: 401, error: 'Cuenta no encontrada. Verifica tus datos o regístrate.' };
    }

    const valid = await bcrypt.compare(pwd, userRecord.passwordHash);
    if (!valid) {
        return { ok: false, status: 401, error: 'Contraseña incorrecta.' };
    }

    const publicUser = {
        id: userRecord.id,
        name: userRecord.name,
        identifier: userRecord.identifier,
        identifierType: userRecord.identifierType
    };
    return { ok: true, token: signToken(publicUser), user: publicUser };
}

function buildInstallments(totalAmount, count, firstDueDate, intervalDays = 14, noDueDate = false) {
    const safeCount = Math.min(Math.max(parseInt(count, 10) || 1, 1), 36);
    const perCuota = Number((totalAmount / safeCount).toFixed(2));
    const hasDate = !noDueDate && Boolean(firstDueDate && /^\d{4}-\d{2}-\d{2}$/.test(String(firstDueDate)));
    const start = hasDate ? new Date(`${firstDueDate}T12:00:00Z`) : null;
    const baseMs = start && Number.isFinite(start.getTime()) ? start.getTime() : null;

    const list = [];
    let accumulated = 0;
    for (let i = 0; i < safeCount; i++) {
        const isLast = i === safeCount - 1;
        const amt = isLast ? Number((totalAmount - accumulated).toFixed(2)) : perCuota;
        accumulated += amt;
        const dueDate = baseMs !== null
            ? new Date(baseMs + i * intervalDays * 86400000).toISOString().split('T')[0]
            : null;
        list.push({
            number: i + 1,
            amount: amt,
            dueDate,
            paid: false,
            paidAt: null
        });
    }
    return list;
}

async function listUserDebts(uid) {
    const db = getDatabaseInstance();
    if (!db) {
        return Array.from(memDebts.get(uid) || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    const snap = await db.ref(`finance/debts/${uid}`).once('value');
    const raw = snap.val() || {};
    return Object.values(raw).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

function buildDebtFingerprint(provider, totalAmount, installmentsCount, firstDueDate, lateFeeUsd = 0) {
    const p = String(provider || '').trim().toLowerCase();
    const amt = Math.round((Number(totalAmount) || 0) * 10); // tolerancia 0.10
    const mora = Math.round((Number(lateFeeUsd) || 0) * 10);
    const d = firstDueDate ? String(firstDueDate).slice(0, 10) : 'nodate';
    return `${p}|${amt}|${mora}|${installmentsCount || 1}|${d}`;
}

async function createDebt(uid, payload = {}) {
    const provider = String(payload.provider || 'Otro').trim().slice(0, 32);
    const description = String(payload.description || '').trim().slice(0, 80);
    const totalAmount = parseFloat(String(payload.totalAmount || '0').replace(',', '.'));
    const installmentsCount = Math.min(Math.max(parseInt(payload.installmentsCount || '1', 10) || 1, 1), 36);
    const intervalDays = Math.min(Math.max(parseInt(payload.intervalDays || '14', 10) || 14, 1), 60);
    const noDueDate = payload.noDueDate === true || payload.firstDueDate === null || payload.firstDueDate === '';
    const firstDueDate = !noDueDate && payload.firstDueDate ? String(payload.firstDueDate).slice(0, 10) : null;

    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
        return { ok: false, status: 400, error: 'Ingresa un monto en USD mayor a 0.' };
    }

    let installments;
    if (Array.isArray(payload.customInstallments) && payload.customInstallments.length > 0) {
        installments = payload.customInstallments.slice(0, 36).map((c, idx) => {
            const amt = parseFloat(String(c?.amount ?? '0').replace(',', '.'));
            const dStr = c?.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(String(c.dueDate)) ? String(c.dueDate) : null;
            return {
                number: idx + 1,
                amount: Number.isFinite(amt) && amt > 0 ? Number(amt.toFixed(2)) : Number((totalAmount / payload.customInstallments.length).toFixed(2)),
                dueDate: dStr,
                overdue: Boolean(c?.overdue),
                paid: Boolean(c?.paid),
                paidAt: c?.paid ? new Date().toISOString() : null
            };
        });
    } else {
        installments = buildInstallments(totalAmount, installmentsCount, firstDueDate, intervalDays, noDueDate);
    }

    const effectiveCount = installments.length;
    const hasAnyDate = installments.some((i) => Boolean(i.dueDate));
    const firstInstDate = installments.find((i) => Boolean(i.dueDate))?.dueDate || firstDueDate || null;
    const lateFeeRaw = parseFloat(String(payload.lateFeeUsd || '0').replace(',', '.'));
    const lateFeeUsd = Number.isFinite(lateFeeRaw) && lateFeeRaw > 0 ? Number(lateFeeRaw.toFixed(2)) : 0;
    const todayIso = getCaracasTodayIso();
    const hasOverdue = Boolean(payload.hasOverdue)
        || lateFeeUsd > 0
        || installments.some((i) => Boolean(i.overdue) || (!i.paid && i.dueDate && i.dueDate < todayIso));
    const fingerprint = buildDebtFingerprint(provider, totalAmount, effectiveCount, firstInstDate, lateFeeUsd);

    // Anti-duplicados: evitar registrar dos veces la misma deuda activa (ej. capturas repetidas)
    if (!payload.allowDuplicate) {
        const existingDebts = await listUserDebts(uid);
        const dup = existingDebts.find((d) => {
            if (!d || d.completed) return false;
            if (d.fingerprint && d.fingerprint === fingerprint) return true;
            const dFirstDate = (Array.isArray(d.installments) ? d.installments.find((i) => i.dueDate)?.dueDate : null) || null;
            const dFp = buildDebtFingerprint(d.provider, d.totalAmount, d.installmentsCount, dFirstDate, d.lateFeeUsd || 0);
            return dFp === fingerprint;
        });
        if (dup) {
            return {
                ok: false,
                duplicate: true,
                status: 409,
                error: `Deuda duplicada: ${provider} ($${Number(totalAmount).toFixed(2)}) ya está registrada.`,
                existingDebt: dup
            };
        }
    }

    const now = Date.now();
    const db = getDatabaseInstance();

    let id;
    if (!db) {
        id = `debt_${now.toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    } else {
        id = db.ref(`finance/debts/${uid}`).push().key;
    }

    const debt = {
        id,
        uid,
        provider,
        description: description || provider,
        totalAmount: Number(totalAmount.toFixed(2)),
        lateFeeUsd,
        installmentsCount: effectiveCount,
        intervalDays,
        hasDueDate: hasAnyDate,
        hasOverdue,
        fingerprint,
        installments,
        completed: installments.every((i) => Boolean(i.paid)),
        createdAt: now,
        updatedAt: now
    };

    if (!db) {
        const list = memDebts.get(uid) || [];
        list.push(debt);
        memDebts.set(uid, list);
    } else {
        await db.ref(`finance/debts/${uid}/${id}`).set(debt);
    }

    return { ok: true, debt };
}

async function toggleInstallmentPaid(uid, debtId, installmentNumber) {
    const db = getDatabaseInstance();
    let debt = null;

    if (!db) {
        const list = memDebts.get(uid) || [];
        debt = list.find((d) => d.id === debtId);
    } else {
        const snap = await db.ref(`finance/debts/${uid}/${debtId}`).once('value');
        debt = snap.val();
    }

    if (!debt) {
        return { ok: false, status: 404, error: 'Deuda no encontrada.' };
    }

    const list = Array.isArray(debt.installments) ? [...debt.installments] : [];
    let targetIdx = -1;
    if (installmentNumber) {
        targetIdx = list.findIndex((c) => Number(c.number) === Number(installmentNumber));
    } else {
        targetIdx = list.findIndex((c) => !c.paid);
    }

    if (targetIdx === -1) {
        return { ok: false, status: 400, error: 'No hay cuotas pendientes.' };
    }

    const curr = list[targetIdx];
    list[targetIdx] = {
        ...curr,
        paid: !curr.paid,
        paidAt: !curr.paid ? new Date().toISOString() : null
    };

    const completed = list.every((c) => Boolean(c.paid));
    const updated = {
        ...debt,
        installments: list,
        completed,
        updatedAt: Date.now()
    };

    if (!db) {
        const all = memDebts.get(uid) || [];
        const idx = all.findIndex((d) => d.id === debtId);
        if (idx >= 0) all[idx] = updated;
        memDebts.set(uid, all);
    } else {
        await db.ref(`finance/debts/${uid}/${debtId}`).set(updated);
    }

    return { ok: true, debt: updated };
}

async function updateDebtSchedule(uid, debtId, payload = {}) {
    const db = getDatabaseInstance();
    let debt = null;

    if (!db) {
        const list = memDebts.get(uid) || [];
        debt = list.find((d) => d.id === debtId);
    } else {
        const snap = await db.ref(`finance/debts/${uid}/${debtId}`).once('value');
        debt = snap.val();
    }

    if (!debt) {
        return { ok: false, status: 404, error: 'Deuda no encontrada.' };
    }

    const installmentsCount = Math.min(
        Math.max(parseInt(payload.installmentsCount || debt.installmentsCount || '1', 10) || 1, 1),
        36
    );
    const intervalDays = Math.min(
        Math.max(parseInt(payload.intervalDays || debt.intervalDays || '14', 10) || 14, 1),
        60
    );
    const noDueDate = payload.noDueDate === true || payload.firstDueDate === null || payload.firstDueDate === '';
    const firstDueDate = !noDueDate && payload.firstDueDate ? String(payload.firstDueDate).slice(0, 10) : null;

    const existingList = Array.isArray(debt.installments) ? debt.installments : [];
    const remainingUsd = existingList.reduce((sum, c) => sum + (c.paid ? 0 : Number(c.amount) || 0), 0) || debt.totalAmount;
    const newInstallments = buildInstallments(remainingUsd, installmentsCount, firstDueDate, intervalDays, noDueDate);

    const updated = {
        ...debt,
        installmentsCount,
        intervalDays,
        hasDueDate: Boolean(firstDueDate),
        installments: newInstallments,
        completed: false,
        updatedAt: Date.now()
    };

    if (!db) {
        const all = memDebts.get(uid) || [];
        const idx = all.findIndex((d) => d.id === debtId);
        if (idx >= 0) all[idx] = updated;
        memDebts.set(uid, all);
    } else {
        await db.ref(`finance/debts/${uid}/${debtId}`).set(updated);
    }

    return { ok: true, debt: updated };
}

function getCaracasTodayIso() {
    try {
        return new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Caracas',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        }).format(new Date());
    } catch {
        return new Date().toISOString().split('T')[0];
    }
}

function diffDaysIso(fromIso, toIso) {
    const t1 = new Date(`${fromIso}T00:00:00Z`).getTime();
    const t2 = new Date(`${toIso}T00:00:00Z`).getTime();
    if (!Number.isFinite(t1) || !Number.isFinite(t2)) return null;
    return Math.round((t2 - t1) / 86400000);
}

/**
 * Revisa todas las deudas activas y envia push de OneSignal cada 6 horas cuando:
 * - Faltan 2 dias, 1 dia o vence HOY (daysLeft <= 2)
 * - O YA ESTA VENCIDA (daysLeft < 0): sigue notificando cada 6 horas hasta que se marque pagada.
 * Las deudas/cuotas SIN fecha (dueDate == null) nunca generan notificacion.
 */
async function sendDueDateReminders() {
    const db = getDatabaseInstance();
    if (!db) return { checked: 0, sent: 0 };

    const todayIso = getCaracasTodayIso();
    const nowMs = Date.now();
    const SIX_HOURS_MS = 5.5 * 60 * 60 * 1000; // margen para jitter del cron cada 6h
    let checked = 0;
    let sent = 0;

    try {
        const snap = await db.ref('finance/debts').once('value');
        const allByUser = snap.val() || {};

        for (const [uid, debtsMap] of Object.entries(allByUser)) {
            if (!debtsMap || typeof debtsMap !== 'object') continue;

            for (const [debtId, debt] of Object.entries(debtsMap)) {
                if (!debt || debt.completed) continue;
                const list = Array.isArray(debt.installments) ? debt.installments : [];
                let changed = false;

                for (let i = 0; i < list.length; i++) {
                    const inst = list[i];
                    // Regla estricta: si no tiene fecha, NO envia notificacion
                    if (!inst || inst.paid || !inst.dueDate) continue;
                    checked++;

                    const daysLeft = diffDaysIso(todayIso, inst.dueDate);
                    if (daysLeft === null || daysLeft > 2) continue;

                    const lastSent = Number(inst.lastRemindedAt || 0);
                    if (lastSent > 0 && (nowMs - lastSent) < SIX_HOURS_MS) continue;

                    const amtStr = Number(inst.amount || 0).toLocaleString('es-VE', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                    });
                    const mora = Number(debt.lateFeeUsd || 0);
                    const moraText = mora > 0
                        ? ` (+ $${mora.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mora)`
                        : '';

                    let title;
                    let body;
                    if (daysLeft < 0) {
                        const overdueDays = Math.abs(daysLeft);
                        title = `🚨 Cuota VENCIDA: ${debt.provider} (${overdueDays}d atraso)`;
                        body = `Tu cuota #${inst.number} de ${debt.provider} por $${amtStr} USD${moraText} venció el ${inst.dueDate}. Ponte al día para evitar más mora.`;
                    } else if (daysLeft === 0) {
                        title = `⏰ ¡HOY vence tu cuota de ${debt.provider}!`;
                        body = `Tu cuota #${inst.number} de ${debt.provider} por $${amtStr} USD${moraText} vence HOY (${inst.dueDate}).`;
                    } else if (daysLeft === 1) {
                        title = `⏳ Mañana vence tu cuota de ${debt.provider}`;
                        body = `Recuerda pagar tu cuota #${inst.number} de ${debt.provider} por $${amtStr} USD mañana (${inst.dueDate}).`;
                    } else {
                        title = `📅 Faltan 2 días: cuota de ${debt.provider}`;
                        body = `Tu cuota #${inst.number} de ${debt.provider} por $${amtStr} USD vence en 2 días (${inst.dueDate}).`;
                    }

                    const res = await sendFinanceDueNotification(uid, title, body, {
                        debtId,
                        provider: debt.provider,
                        installmentNumber: inst.number,
                        dueDate: inst.dueDate,
                        daysLeft
                    });

                    if (!res?.error) {
                        list[i] = {
                            ...inst,
                            overdue: daysLeft < 0 ? true : Boolean(inst.overdue),
                            remindedDate: todayIso,
                            lastRemindedAt: nowMs
                        };
                        changed = true;
                        sent++;
                    }
                }

                if (changed) {
                    await db.ref(`finance/debts/${uid}/${debtId}/installments`).set(list);
                }
            }
        }

        if (sent > 0) {
            console.log(`📅 Recordatorios de Finanzas (cada 6h) enviados: ${sent} (cuotas revisadas: ${checked})`);
        }
    } catch (err) {
        console.warn('⚠️ Error en sendDueDateReminders:', err.message);
    }

    return { checked, sent };
}

async function deleteDebt(uid, debtId) {
    const db = getDatabaseInstance();
    if (!db) {
        const all = memDebts.get(uid) || [];
        memDebts.set(uid, all.filter((d) => d.id !== debtId));
        return { ok: true };
    }
    await db.ref(`finance/debts/${uid}/${debtId}`).remove();
    return { ok: true };
}

module.exports = {
    registerFinanceUser,
    loginFinanceUser,
    verifyToken,
    listUserDebts,
    createDebt,
    toggleInstallmentPaid,
    updateDebtSchedule,
    sendDueDateReminders,
    deleteDebt
};
