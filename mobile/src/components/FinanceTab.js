import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    Image,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    Alert,
    Keyboard,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { OneSignal } from 'react-native-onesignal';
import axios from 'axios';
import BrandLogo from './BrandLogo';
import { formatNumber } from '../utils/helpers';

const MANGUANGUA_AVATAR = require('../../assets/manguangua-avatar.png');
const FINANCE_API = 'https://tasas-backend.onrender.com/api/finance-v2';
const SESSION_KEY = 'latasa_finance_session_v1';

const PROVIDER_COLORS = {
    Cashea: '#FACC15',
    Krece: '#34D399',
    Ubii: '#38BDF8',
    Tarjeta: '#A78BFA',
    'Préstamo': '#FB7185',
    Shein: '#F472B6',
    Otro: '#FB923C',
};

function daysUntil(isoDate) {
    if (!isoDate) return null;
    const todayStr = new Date().toISOString().split('T')[0];
    const t1 = new Date(`${todayStr}T00:00:00Z`).getTime();
    const t2 = new Date(`${isoDate}T00:00:00Z`).getTime();
    if (!Number.isFinite(t2)) return null;
    return Math.round((t2 - t1) / 86400000);
}

const FinanceTab = ({ rates, activeColors, theme, onOpenManguangua, refreshKey = 0 }) => {
    const [session, setSession] = useState(null); // { token, user }
    const [hydrating, setHydrating] = useState(true);

    // Auth form
    const [authAction, setAuthAction] = useState('login'); // 'login' | 'register'
    const [idMode, setIdMode] = useState('email'); // 'email' | 'phone'
    const [nameInput, setNameInput] = useState('');
    const [identifierInput, setIdentifierInput] = useState('');
    const [passwordInput, setPasswordInput] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [authLoading, setAuthLoading] = useState(false);
    const [authError, setAuthError] = useState('');

    // Debts state
    const [debts, setDebts] = useState([]);
    const [loadingDebts, setLoadingDebts] = useState(false);
    const [busyDebtId, setBusyDebtId] = useState(null);

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const bg = activeColors?.bg || '#090B10';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    const bcvUsd = parseFloat(rates?.bdv?.usd?.rate) || 0;
    const binanceUsd = parseFloat(rates?.binance?.usd?.rate) || 0;

    const loadDebts = useCallback(async (token) => {
        if (!token) return;
        setLoadingDebts(true);
        try {
            const res = await axios.get(`${FINANCE_API}/debts`, {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 10000,
            });
            if (Array.isArray(res.data?.debts)) {
                setDebts(res.data.debts);
            }
        } catch (err) {
            if (err?.response?.status === 401) {
                await AsyncStorage.removeItem(SESSION_KEY);
                setSession(null);
            }
        } finally {
            setLoadingDebts(false);
        }
    }, []);

    useEffect(() => {
        (async () => {
            try {
                const raw = await AsyncStorage.getItem(SESSION_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed?.token && parsed?.user) {
                        setSession(parsed);
                        try { OneSignal.User.addTag('finance_user', parsed.user.id); } catch {}
                        loadDebts(parsed.token);
                    }
                }
            } catch {}
            finally {
                setHydrating(false);
            }
        })();
    }, [loadDebts]);

    // Refrescar automaticamente cuando Manguangua agrega/actualiza deudas
    useEffect(() => {
        if (refreshKey > 0 && session?.token) {
            loadDebts(session.token);
        }
    }, [refreshKey, session?.token, loadDebts]);

    const handleAuthSubmit = async () => {
        setAuthError('');
        Keyboard.dismiss();

        if (authAction === 'register' && nameInput.trim().length < 2) {
            setAuthError('Escribe tu nombre.');
            return;
        }
        if (!identifierInput.trim()) {
            setAuthError(idMode === 'phone' ? 'Ingresa tu número de teléfono.' : 'Ingresa tu correo electrónico.');
            return;
        }
        if (passwordInput.length < 6) {
            setAuthError('La contraseña debe tener al menos 6 caracteres.');
            return;
        }

        setAuthLoading(true);
        try {
            const url = authAction === 'register' ? `${FINANCE_API}/auth/register` : `${FINANCE_API}/auth/login`;
            const body = authAction === 'register'
                ? { name: nameInput.trim(), identifier: identifierInput.trim(), password: passwordInput, mode: idMode }
                : { identifier: identifierInput.trim(), password: passwordInput, mode: idMode };

            const res = await axios.post(url, body, { timeout: 12000 });
            if (res.data?.ok && res.data?.token) {
                const nextSession = { token: res.data.token, user: res.data.user };
                setSession(nextSession);
                await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
                try { OneSignal.User.addTag('finance_user', res.data.user.id); } catch {}
                setPasswordInput('');
                loadDebts(res.data.token);
            } else {
                setAuthError(res.data?.error || 'No se pudo autenticar.');
            }
        } catch (err) {
            setAuthError(err?.response?.data?.error || 'Sin conexión con el servidor. Intenta de nuevo.');
        } finally {
            setAuthLoading(false);
        }
    };

    const handleLogout = async () => {
        Alert.alert('Cerrar sesión', '¿Seguro que deseas salir de tu panel de finanzas?', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Salir',
                style: 'destructive',
                onPress: async () => {
                    await AsyncStorage.removeItem(SESSION_KEY);
                    setSession(null);
                    setDebts([]);
                },
            },
        ]);
    };

    const handlePayNextInstallment = async (debt) => {
        if (!session?.token || busyDebtId) return;
        setBusyDebtId(debt.id);
        try {
            const res = await axios.post(
                `${FINANCE_API}/debts/${debt.id}/pay`,
                {},
                { headers: { Authorization: `Bearer ${session.token}` }, timeout: 10000 }
            );
            if (res.data?.ok && res.data?.debt) {
                setDebts((prev) => prev.map((d) => (d.id === debt.id ? res.data.debt : d)));
            }
        } catch (err) {
            Alert.alert('Error', err?.response?.data?.error || 'No se pudo registrar el pago.');
        } finally {
            setBusyDebtId(null);
        }
    };

    const handleDeleteDebt = (debt) => {
        Alert.alert('Eliminar deuda', `¿Eliminar "${debt.description}" (${debt.provider})?`, [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Eliminar',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await axios.delete(`${FINANCE_API}/debts/${debt.id}`, {
                            headers: { Authorization: `Bearer ${session.token}` },
                            timeout: 10000,
                        });
                        setDebts((prev) => prev.filter((d) => d.id !== debt.id));
                    } catch {
                        Alert.alert('Error', 'No se pudo eliminar.');
                    }
                },
            },
        ]);
    };

    const summary = useMemo(() => {
        let pendingUsd = 0;
        let totalLateFeeUsd = 0;
        let overdueCount = 0;
        let nextDue = null;
        const todayStr = new Date().toISOString().split('T')[0];

        for (const d of debts) {
            if (!d.completed) {
                const mora = Number(d.lateFeeUsd || 0);
                if (mora > 0) {
                    totalLateFeeUsd += mora;
                    pendingUsd += mora;
                }
            }
            const list = Array.isArray(d.installments) ? d.installments : [];
            for (const c of list) {
                if (!c.paid) {
                    pendingUsd += Number(c.amount) || 0;
                    if (c.overdue || (c.dueDate && c.dueDate < todayStr)) {
                        overdueCount += 1;
                    }
                    if (c.dueDate && (!nextDue || c.dueDate < nextDue.dueDate)) {
                        nextDue = {
                            provider: d.provider,
                            description: d.description,
                            amount: Number(c.amount) || 0,
                            dueDate: c.dueDate,
                            number: c.number,
                        };
                    }
                }
            }
        }

        return { pendingUsd, totalLateFeeUsd, overdueCount, nextDue };
    }, [debts]);

    if (hydrating) {
        return (
            <View style={{ paddingVertical: 60, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={accent} />
            </View>
        );
    }

    // --- PANTALLA DE REGISTRO / LOGIN ---
    if (!session) {
        return (
            <View style={styles.container}>
                <View style={[styles.authCard, { backgroundColor: surface, borderColor: border }]}>
                    <BrandLogo size={56} radius={16} glowColor={accent} style={{ marginBottom: 12 }} />
                    <Text style={[styles.authTitle, { color: textMain }]}>Control Financiero</Text>
                    <Text style={[styles.authSub, { color: textSub }]}>
                        Registra tus cuotas de Cashea, Krece, Ubii, tarjetas y deudas pendientes sincronizadas en la nube.
                    </Text>

                    {/* Toggle Login / Registro */}
                    <View style={[styles.segRow, { backgroundColor: surfaceAlt, borderColor: border }]}>
                        <TouchableOpacity
                            onPress={() => { setAuthAction('login'); setAuthError(''); }}
                            style={[styles.segBtn, authAction === 'login' && { backgroundColor: surface }]}
                        >
                            <Text style={[styles.segText, { color: authAction === 'login' ? accent : textSub }]}>
                                Iniciar sesión
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => { setAuthAction('register'); setAuthError(''); }}
                            style={[styles.segBtn, authAction === 'register' && { backgroundColor: surface }]}
                        >
                            <Text style={[styles.segText, { color: authAction === 'register' ? accent : textSub }]}>
                                Crear cuenta
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* Toggle Correo / Telefono */}
                    <View style={styles.modeRow}>
                        <TouchableOpacity
                            onPress={() => { setIdMode('email'); setIdentifierInput(''); setAuthError(''); }}
                            style={[
                                styles.modeChip,
                                {
                                    backgroundColor: idMode === 'email' ? accent + '20' : surfaceAlt,
                                    borderColor: idMode === 'email' ? accent : border,
                                },
                            ]}
                        >
                            <Ionicons name="mail-outline" size={14} color={idMode === 'email' ? accent : textSub} />
                            <Text style={[styles.modeChipText, { color: idMode === 'email' ? accent : textSub }]}>Correo</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => { setIdMode('phone'); setIdentifierInput(''); setAuthError(''); }}
                            style={[
                                styles.modeChip,
                                {
                                    backgroundColor: idMode === 'phone' ? accent + '20' : surfaceAlt,
                                    borderColor: idMode === 'phone' ? accent : border,
                                },
                            ]}
                        >
                            <Ionicons name="call-outline" size={14} color={idMode === 'phone' ? accent : textSub} />
                            <Text style={[styles.modeChipText, { color: idMode === 'phone' ? accent : textSub }]}>Teléfono (+58)</Text>
                        </TouchableOpacity>
                    </View>

                    {authAction === 'register' && (
                        <View style={[styles.fieldWrap, { backgroundColor: surfaceAlt, borderColor: border }]}>
                            <Ionicons name="person-outline" size={17} color={textSub} />
                            <TextInput
                                value={nameInput}
                                onChangeText={setNameInput}
                                placeholder="Tu nombre"
                                placeholderTextColor={textSub + '85'}
                                style={[styles.fieldInput, { color: textMain }]}
                            />
                        </View>
                    )}

                    <View style={[styles.fieldWrap, { backgroundColor: surfaceAlt, borderColor: border }]}>
                        <Ionicons name={idMode === 'phone' ? 'call-outline' : 'mail-outline'} size={17} color={textSub} />
                        <TextInput
                            value={identifierInput}
                            onChangeText={setIdentifierInput}
                            placeholder={idMode === 'phone' ? '04141234567 o +584141234567' : 'tucorreo@gmail.com'}
                            placeholderTextColor={textSub + '85'}
                            keyboardType={idMode === 'phone' ? 'phone-pad' : 'email-address'}
                            autoCapitalize="none"
                            autoCorrect={false}
                            style={[styles.fieldInput, { color: textMain }]}
                        />
                    </View>

                    <View style={[styles.fieldWrap, { backgroundColor: surfaceAlt, borderColor: border }]}>
                        <Ionicons name="lock-closed-outline" size={17} color={textSub} />
                        <TextInput
                            value={passwordInput}
                            onChangeText={setPasswordInput}
                            placeholder="Contraseña (mín. 6 caracteres)"
                            placeholderTextColor={textSub + '85'}
                            secureTextEntry={!showPassword}
                            style={[styles.fieldInput, { color: textMain }]}
                        />
                        <TouchableOpacity onPress={() => setShowPassword((s) => !s)}>
                            <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={textSub} />
                        </TouchableOpacity>
                    </View>

                    {authError ? <Text style={styles.errorText}>{authError}</Text> : null}

                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={handleAuthSubmit}
                        disabled={authLoading}
                        style={[styles.primaryBtn, { backgroundColor: accent, opacity: authLoading ? 0.7 : 1 }]}
                    >
                        {authLoading ? (
                            <ActivityIndicator size="small" color="#090B10" />
                        ) : (
                            <Text style={styles.primaryBtnText}>
                                {authAction === 'register' ? 'Crear mi cuenta gratis' : 'Entrar a Finanzas'}
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    // --- PANEL DE FINANZAS / DEUDAS PENDIENTES ---
    const nextDays = summary.nextDue ? daysUntil(summary.nextDue.dueDate) : null;

    return (
        <View style={styles.container}>
            {/* Header usuario */}
            <View style={[styles.userBar, { backgroundColor: surface, borderColor: border }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.userGreeting, { color: textMain }]} numberOfLines={1}>
                        Hola, {session.user?.name}
                    </Text>
                    <Text style={[styles.userIdText, { color: textSub }]} numberOfLines={1}>
                        {session.user?.identifier}
                    </Text>
                </View>
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => onOpenManguangua?.()}
                    style={[styles.aiAddBtn, { backgroundColor: accent }]}
                >
                    <Image source={MANGUANGUA_AVATAR} style={styles.aiAddAvatar} />
                    <Text style={styles.addBtnText}>Manguangua</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={handleLogout}
                    style={[styles.logoutBtn, { backgroundColor: surfaceAlt }]}
                >
                    <Ionicons name="log-out-outline" size={18} color={textSub} />
                </TouchableOpacity>
            </View>

            {/* Tarjeta resumen total pendiente */}
            <View style={[styles.summaryCard, { backgroundColor: surface, borderColor: accent + '45' }]}>
                <Text style={[styles.summaryLabel, { color: textSub }]}>TOTAL DEUDAS PENDIENTES</Text>
                <Text style={[styles.summaryUsd, { color: textMain }]} numberOfLines={1} adjustsFontSizeToFit>
                    ${formatNumber(summary.pendingUsd)}
                    <Text style={{ fontSize: 15, color: textSub, fontWeight: '700' }}> USD</Text>
                </Text>

                <View style={styles.equivRow}>
                    <View style={[styles.equivPill, { backgroundColor: surfaceAlt }]}>
                        <Text style={[styles.equivLabel, { color: textSub }]}>Hoy a BCV</Text>
                        <Text
                            style={[styles.equivVal, { color: '#38BDF8' }]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.78}
                        >
                            {bcvUsd > 0 ? `${formatNumber(summary.pendingUsd * bcvUsd)} Bs` : '--'}
                        </Text>
                    </View>
                    <View style={[styles.equivPill, { backgroundColor: surfaceAlt }]}>
                        <Text style={[styles.equivLabel, { color: textSub }]}>Hoy a Binance</Text>
                        <Text
                            style={[styles.equivVal, { color: '#FACC15' }]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.78}
                        >
                            {binanceUsd > 0 ? `${formatNumber(summary.pendingUsd * binanceUsd)} Bs` : '--'}
                        </Text>
                    </View>
                </View>

                {(summary.overdueCount > 0 || summary.totalLateFeeUsd > 0) && (
                    <View style={[styles.overdueSummaryBanner]}>
                        <Ionicons name="warning" size={16} color="#FCA5A5" />
                        <Text style={styles.overdueSummaryText} numberOfLines={2}>
                            {summary.overdueCount > 0 ? `${summary.overdueCount} cuota(s) vencida(s)` : 'Pago con retraso'}
                            {summary.totalLateFeeUsd > 0 ? ` · Mora/Recargo: $${formatNumber(summary.totalLateFeeUsd)} USD` : ''}
                        </Text>
                    </View>
                )}

                {summary.nextDue && (
                    <View style={[styles.nextDueBanner, { backgroundColor: surfaceAlt }]}>
                        <Ionicons
                            name="calendar-outline"
                            size={16}
                            color={nextDays !== null && nextDays <= 2 ? '#EF4444' : '#FBBF24'}
                        />
                        <Text style={[styles.nextDueText, { color: textMain }]} numberOfLines={2}>
                            Próxima cuota: <Text style={{ fontWeight: '800' }}>{summary.nextDue.provider}</Text> (${formatNumber(summary.nextDue.amount)}) · {summary.nextDue.dueDate}
                            {nextDays !== null ? (nextDays < 0 ? ' (Vencida)' : nextDays === 0 ? ' (Hoy)' : ` (en ${nextDays}d)`) : ''}
                        </Text>
                    </View>
                )}
            </View>

            {/* Lista de deudas */}
            <View style={styles.sectionHead}>
                <Text style={[styles.sectionTitle, { color: textMain }]}>Mis Deudas ({debts.length})</Text>
                <TouchableOpacity onPress={() => loadDebts(session.token)}>
                    <Ionicons name="refresh" size={17} color={textSub} />
                </TouchableOpacity>
            </View>

            {loadingDebts && debts.length === 0 ? (
                <ActivityIndicator size="small" color={accent} style={{ marginTop: 24 }} />
            ) : debts.length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: surface, borderColor: border }]}>
                    <Image source={MANGUANGUA_AVATAR} style={[styles.emptyAvatar, { borderColor: accent }]} />
                    <Text style={[styles.emptyTitle, { color: textMain }]}>Agrega tus deudas con Manguangua</Text>
                    <Text style={[styles.emptySub, { color: textSub }]}>
                        Escríbele natural (ej: "Debo 26$ en Cashea") o envíale una captura de pantalla con el botón 📷 para agregar tus cuotas, fechas y retrasos al instante.
                    </Text>
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => onOpenManguangua?.()}
                        style={[styles.primaryBtn, { backgroundColor: accent, marginTop: 10, flexDirection: 'row', gap: 8 }]}
                    >
                        <Ionicons name="chatbubble-ellipses" size={17} color="#090B10" />
                        <Text style={styles.primaryBtnText}>Hablar con Manguangua</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                debts.map((debt) => {
                    const list = Array.isArray(debt.installments) ? debt.installments : [];
                    const paidCount = list.filter((c) => c.paid).length;
                    const totalCount = list.length || 1;
                    const nextCuota = list.find((c) => !c.paid);
                    const mora = debt.completed ? 0 : Number(debt.lateFeeUsd || 0);
                    const remainingUsd = list.reduce((sum, c) => sum + (c.paid ? 0 : Number(c.amount) || 0), 0) + mora;
                    const hasOverdueInst = !debt.completed && (
                        mora > 0
                        || Boolean(debt.hasOverdue)
                        || list.some((c) => !c.paid && (c.overdue || (c.dueDate && daysUntil(c.dueDate) < 0)))
                    );
                    const pColor = PROVIDER_COLORS[debt.provider] || accent;
                    const pct = Math.round((paidCount / totalCount) * 100);

                    return (
                        <View key={debt.id} style={[styles.debtCard, { backgroundColor: surface, borderColor: hasOverdueInst ? 'rgba(239,68,68,0.45)' : border }]}>
                            <View style={styles.debtTop}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                    <View style={[styles.providerBadge, { backgroundColor: pColor + '20', borderColor: pColor + '50' }]}>
                                        <Text style={[styles.providerBadgeText, { color: pColor }]}>{debt.provider}</Text>
                                    </View>
                                    {hasOverdueInst && (
                                        <View style={styles.overdueTag}>
                                            <Text style={styles.overdueTagText}>
                                                {mora > 0 ? `⚠️ Mora +$${formatNumber(mora)}` : '⚠️ Vencida'}
                                            </Text>
                                        </View>
                                    )}
                                </View>
                                <TouchableOpacity onPress={() => handleDeleteDebt(debt)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                    <Ionicons name="trash-outline" size={16} color={textSub} />
                                </TouchableOpacity>
                            </View>

                            <View style={styles.debtMainRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.debtDesc, { color: textMain }]} numberOfLines={1}>
                                        {debt.description}
                                    </Text>
                                    <Text style={[styles.debtMeta, { color: textSub }]}>
                                        {paidCount}/{totalCount} cuotas pagadas · Total ${formatNumber(debt.totalAmount)}
                                    </Text>
                                </View>
                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text style={[styles.debtRemUsd, { color: debt.completed ? '#22C55E' : textMain }]}>
                                        {debt.completed ? 'Pagada' : `$${formatNumber(remainingUsd)}`}
                                    </Text>
                                    {!debt.completed && bcvUsd > 0 && (
                                        <Text style={[styles.debtRemBs, { color: textSub }]}>
                                            {formatNumber(remainingUsd * bcvUsd)} Bs BCV
                                        </Text>
                                    )}
                                </View>
                            </View>

                            <View style={[styles.progressTrack, { backgroundColor: surfaceAlt }]}>
                                <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: debt.completed ? '#22C55E' : pColor }]} />
                            </View>

                            {nextCuota && (
                                <View style={styles.debtFooter}>
                                    <Text style={[styles.cuotaInfo, { color: textSub }]} numberOfLines={2}>
                                        Cuota #{nextCuota.number}: <Text style={{ color: textMain, fontWeight: '700' }}>${formatNumber(nextCuota.amount)}</Text> · {nextCuota.dueDate || 'Sin fecha (sin aviso)'}
                                    </Text>
                                    <TouchableOpacity
                                        disabled={busyDebtId === debt.id}
                                        onPress={() => handlePayNextInstallment(debt)}
                                        style={[styles.payBtn, { backgroundColor: '#22C55E22', borderColor: '#22C55E60' }]}
                                    >
                                        <Ionicons name="checkmark-circle-outline" size={14} color="#22C55E" />
                                        <Text style={styles.payBtnText}>
                                            {busyDebtId === debt.id ? '...' : 'Pagar cuota'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    );
                })
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { gap: 12, paddingBottom: 16 },
    authCard: { borderRadius: 24, borderWidth: 1, padding: 18, alignItems: 'center', gap: 10 },
    authTitle: { fontSize: 20, fontWeight: '900', textAlign: 'center' },
    authSub: { fontSize: 12.5, textAlign: 'center', lineHeight: 17.5, marginBottom: 2 },
    segRow: { width: '100%', flexDirection: 'row', borderRadius: 14, borderWidth: 1, padding: 4, gap: 4 },
    segBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
    segText: { fontSize: 12.5, fontWeight: '800' },
    modeRow: { width: '100%', flexDirection: 'row', gap: 8 },
    modeChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
    modeChipText: { fontSize: 12.5, fontWeight: '700' },
    fieldWrap: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 10 },
    fieldInput: { flex: 1, fontSize: 14, padding: 0 },
    errorText: { color: '#EF4444', fontSize: 12, fontWeight: '700', textAlign: 'center' },
    primaryBtn: { width: '100%', paddingVertical: 13, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    primaryBtnText: { color: '#090B10', fontSize: 14, fontWeight: '900' },
    userBar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 18, borderWidth: 1 },
    userGreeting: { fontSize: 15, fontWeight: '800' },
    userIdText: { fontSize: 11, marginTop: 1 },
    aiAddBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 6, paddingRight: 11, paddingVertical: 6, borderRadius: 999 },
    aiAddAvatar: { width: 24, height: 24, borderRadius: 12 },
    addBtnText: { color: '#090B10', fontSize: 12, fontWeight: '900' },
    logoutBtn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    summaryCard: { borderRadius: 22, borderWidth: 1.2, padding: 16, gap: 9 },
    summaryLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.7 },
    summaryUsd: { fontSize: 31, fontWeight: '900', letterSpacing: -0.8 },
    equivRow: { flexDirection: 'row', gap: 8 },
    equivPill: { flex: 1, borderRadius: 13, padding: 10, gap: 2, minWidth: 0 },
    equivLabel: { fontSize: 10, fontWeight: '600' },
    equivVal: { fontSize: 13, fontWeight: '800' },
    nextDueBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12, marginTop: 2 },
    nextDueText: { flex: 1, fontSize: 11.8, lineHeight: 16.5 },
    overdueSummaryBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12, backgroundColor: 'rgba(239,68,68,0.16)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.42)' },
    overdueSummaryText: { flex: 1, color: '#FCA5A5', fontSize: 12, fontWeight: '800', lineHeight: 16.5 },
    overdueTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(239,68,68,0.18)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.45)' },
    overdueTagText: { color: '#FCA5A5', fontSize: 10.5, fontWeight: '900' },
    sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 },
    sectionTitle: { fontSize: 15.5, fontWeight: '800' },
    emptyCard: { borderRadius: 22, borderWidth: 1, padding: 20, alignItems: 'center', gap: 8 },
    emptyAvatar: { width: 58, height: 58, borderRadius: 29, borderWidth: 2, marginBottom: 2 },
    emptyTitle: { fontSize: 15.5, fontWeight: '800', textAlign: 'center' },
    emptySub: { fontSize: 12.2, textAlign: 'center', lineHeight: 17.5 },
    debtCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 9 },
    debtTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    providerBadge: { paddingHorizontal: 10, paddingVertical: 3.5, borderRadius: 999, borderWidth: 1 },
    providerBadgeText: { fontSize: 11, fontWeight: '900' },
    debtMainRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
    debtDesc: { fontSize: 15, fontWeight: '800' },
    debtMeta: { fontSize: 11.2, marginTop: 2 },
    debtRemUsd: { fontSize: 17.5, fontWeight: '900' },
    debtRemBs: { fontSize: 10.8, fontWeight: '600' },
    progressTrack: { height: 6.5, borderRadius: 999, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 999 },
    debtFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 2 },
    cuotaInfo: { fontSize: 11.2, flex: 1 },
    payBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
    payBtnText: { color: '#22C55E', fontSize: 11.5, fontWeight: '800' },
});

export default FinanceTab;
