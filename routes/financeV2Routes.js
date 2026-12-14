const express = require('express');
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
