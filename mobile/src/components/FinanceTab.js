import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    Modal,
    ScrollView,
    Alert,
    Keyboard,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { OneSignal } from 'react-native-onesignal';
import axios from 'axios';
import BrandLogo from './BrandLogo';
import { formatNumber } from '../utils/helpers';

const FINANCE_API = 'https://tasas-backend.onrender.com/api/finance-v2';
const SESSION_KEY = 'latasa_finance_session_v1';

const PROVIDERS = [
    { key: 'Cashea', color: '#FACC15', icon: 'bag-handle-outline', defaultCuotas: 3, defaultInterval: 14 },
    { key: 'Krece', color: '#34D399', icon: 'trending-up-outline', defaultCuotas: 4, defaultInterval: 14 },
    { key: 'Ubii', color: '#38BDF8', icon: 'card-outline', defaultCuotas: 1, defaultInterval: 30 },
    { key: 'Tarjeta', color: '#A78BFA', icon: 'card', defaultCuotas: 1, defaultInterval: 30 },
    { key: 'Préstamo', color: '#FB7185', icon: 'cash-outline', defaultCuotas: 4, defaultInterval: 15 },
    { key: 'Otro', color: '#FB923C', icon: 'receipt-outline', defaultCuotas: 1, defaultInterval: 30 },
];

const PROVIDER_COLORS = PROVIDERS.reduce((acc, p) => {
    acc[p.key] = p.color;
    return acc;
}, {});

function addDaysIso(days) {
    const d = new Date(Date.now() + days * 86400000);
    return d.toISOString().split('T')[0];
}

function daysUntil(isoDate) {
    if (!isoDate) return null;
    const todayStr = new Date().toISOString().split('T')[0];
    const t1 = new Date(`${todayStr}T00:00:00Z`).getTime();
    const t2 = new Date(`${isoDate}T00:00:00Z`).getTime();
    if (!Number.isFinite(t2)) return null;
    return Math.round((t2 - t1) / 86400000);
}

const FinanceTab = ({ rates, activeColors, theme }) => {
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
    const [showAddModal, setShowAddModal] = useState(false);
    const [savingDebt, setSavingDebt] = useState(false);
    const [busyDebtId, setBusyDebtId] = useState(null);

    // Add debt form
    const [provider, setProvider] = useState('Cashea');
    const [description, setDescription] = useState('');
    const [totalAmount, setTotalAmount] = useState('');
    const [installmentsCount, setInstallmentsCount] = useState('3');
    const [intervalDays, setIntervalDays] = useState(14);
    const [firstDueDate, setFirstDueDate] = useState(addDaysIso(14));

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

    const handleSelectProvider = (p) => {
        setProvider(p.key);
        setInstallmentsCount(String(p.defaultCuotas));
        setIntervalDays(p.defaultInterval);
        setFirstDueDate(addDaysIso(p.defaultInterval));
    };

    const handleAddDebt = async () => {
        const amt = parseFloat(totalAmount.replace(',', '.'));
        if (!Number.isFinite(amt) || amt <= 0) {
            Alert.alert('Monto inválido', 'Ingresa el monto pendiente en USD mayor a 0.');
            return;
        }
        setSavingDebt(true);
        try {
            const res = await axios.post(
                `${FINANCE_API}/debts`,
                {
                    provider,
                    description: description.trim() || provider,
                    totalAmount: amt,
                    installmentsCount: parseInt(installmentsCount, 10) || 1,
                    intervalDays,
                    firstDueDate,
                },
                {
                    headers: { Authorization: `Bearer ${session.token}` },
                    timeout: 10000,
                }
            );
            if (res.data?.ok && res.data?.debt) {
                setDebts((prev) => [res.data.debt, ...prev]);
                setShowAddModal(false);
                setDescription('');
                setTotalAmount('');
            }
        } catch (err) {
            Alert.alert('Error', err?.response?.data?.error || 'No se pudo guardar la deuda.');
        } finally {
            setSavingDebt(false);
        }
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
        let nextDue = null;

        for (const d of debts) {
            const list = Array.isArray(d.installments) ? d.installments : [];
            for (const c of list) {
                if (!c.paid) {
                    pendingUsd += Number(c.amount) || 0;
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

        return { pendingUsd, nextDue };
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
                <View style={{ flex: 1 }}>
                    <Text style={[styles.userGreeting, { color: textMain }]}>Hola, {session.user?.name}</Text>
                    <Text style={[styles.userIdText, { color: textSub }]}>{session.user?.identifier}</Text>
                </View>
                <TouchableOpacity
                    onPress={() => setShowAddModal(true)}
                    style={[styles.addBtn, { backgroundColor: accent }]}
                >
                    <Ionicons name="add" size={18} color="#090B10" />
                    <Text style={styles.addBtnText}>Deuda</Text>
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
                    <Text style={{ fontSize: 16, color: textSub, fontWeight: '700' }}> USD</Text>
                </Text>

                <View style={styles.equivRow}>
                    <View style={[styles.equivPill, { backgroundColor: surfaceAlt }]}>
                        <Text style={[styles.equivLabel, { color: textSub }]}>Hoy a BCV</Text>
                        <Text style={[styles.equivVal, { color: '#38BDF8' }]}>
                            {bcvUsd > 0 ? `${formatNumber(summary.pendingUsd * bcvUsd)} Bs` : '--'}
                        </Text>
                    </View>
                    <View style={[styles.equivPill, { backgroundColor: surfaceAlt }]}>
                        <Text style={[styles.equivLabel, { color: textSub }]}>Hoy a Binance</Text>
                        <Text style={[styles.equivVal, { color: '#FACC15' }]}>
                            {binanceUsd > 0 ? `${formatNumber(summary.pendingUsd * binanceUsd)} Bs` : '--'}
                        </Text>
                    </View>
                </View>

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
                    <Ionicons name="wallet-outline" size={34} color={textSub} />
                    <Text style={[styles.emptyTitle, { color: textMain }]}>Sin deudas registradas</Text>
                    <Text style={[styles.emptySub, { color: textSub }]}>
                        Agrega tus cuotas de Cashea, Krece, Ubii o tarjetas para ver cuánto debes en USD y Bolívares al día.
                    </Text>
                    <TouchableOpacity
                        onPress={() => setShowAddModal(true)}
                        style={[styles.primaryBtn, { backgroundColor: accent, marginTop: 12 }]}
                    >
                        <Text style={styles.primaryBtnText}>+ Agregar mi primera deuda</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                debts.map((debt) => {
                    const list = Array.isArray(debt.installments) ? debt.installments : [];
                    const paidCount = list.filter((c) => c.paid).length;
                    const totalCount = list.length || 1;
                    const nextCuota = list.find((c) => !c.paid);
                    const remainingUsd = list.reduce((sum, c) => sum + (c.paid ? 0 : Number(c.amount) || 0), 0);
                    const pColor = PROVIDER_COLORS[debt.provider] || accent;
                    const pct = Math.round((paidCount / totalCount) * 100);

                    return (
                        <View key={debt.id} style={[styles.debtCard, { backgroundColor: surface, borderColor: border }]}>
                            <View style={styles.debtTop}>
                                <View style={[styles.providerBadge, { backgroundColor: pColor + '20', borderColor: pColor + '50' }]}>
                                    <Text style={[styles.providerBadgeText, { color: pColor }]}>{debt.provider}</Text>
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
                                    <Text style={[styles.cuotaInfo, { color: textSub }]}>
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

            {/* Modal Agregar Deuda */}
            <Modal visible={showAddModal} transparent animationType="slide" onRequestClose={() => setShowAddModal(false)}>
                <View style={styles.modalBackdrop}>
                    <View style={[styles.modalSheet, { backgroundColor: surface, borderColor: border }]}>
                        <View style={styles.modalHead}>
                            <Text style={[styles.modalTitle, { color: textMain }]}>Nueva deuda pendiente</Text>
                            <TouchableOpacity onPress={() => setShowAddModal(false)}>
                                <Ionicons name="close" size={22} color={textSub} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                            <Text style={[styles.formLabel, { color: textSub }]}>Proveedor</Text>
                            <View style={styles.providerGrid}>
                                {PROVIDERS.map((p) => {
                                    const active = provider === p.key;
                                    return (
                                        <TouchableOpacity
                                            key={p.key}
                                            onPress={() => handleSelectProvider(p)}
                                            style={[
                                                styles.providerOption,
                                                {
                                                    backgroundColor: active ? p.color + '22' : surfaceAlt,
                                                    borderColor: active ? p.color : border,
                                                },
                                            ]}
                                        >
                                            <Text style={[styles.providerOptionText, { color: active ? p.color : textMain }]}>
                                                {p.key}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            <Text style={[styles.formLabel, { color: textSub }]}>Descripción (opcional)</Text>
                            <View style={[styles.fieldWrap, { backgroundColor: surfaceAlt, borderColor: border }]}>
                                <TextInput
                                    value={description}
                                    onChangeText={setDescription}
                                    placeholder="Ej: Compra en tienda, Mercado, Teléfono..."
                                    placeholderTextColor={textSub + '85'}
                                    style={[styles.fieldInput, { color: textMain }]}
                                />
                            </View>

                            <Text style={[styles.formLabel, { color: textSub }]}>Monto total pendiente (USD)</Text>
                            <View style={[styles.fieldWrap, { backgroundColor: surfaceAlt, borderColor: border }]}>
                                <Text style={{ color: accent, fontWeight: '900', fontSize: 16 }}>$</Text>
                                <TextInput
                                    value={totalAmount}
                                    onChangeText={(t) => setTotalAmount(t.replace(/[^0-9.,]/g, ''))}
                                    placeholder="0.00"
                                    placeholderTextColor={textSub + '85'}
                                    keyboardType="decimal-pad"
                                    style={[styles.fieldInput, { color: textMain, fontSize: 18, fontWeight: '800' }]}
                                />
                            </View>

                            <Text style={[styles.formLabel, { color: textSub }]}>Cantidad de cuotas pendientes</Text>
                            <View style={styles.cuotasRow}>
                                {['1', '2', '3', '4', '6', '12'].map((n) => (
                                    <TouchableOpacity
                                        key={n}
                                        onPress={() => setInstallmentsCount(n)}
                                        style={[
                                            styles.cuotaPill,
                                            {
                                                backgroundColor: installmentsCount === n ? accent : surfaceAlt,
                                                borderColor: installmentsCount === n ? accent : border,
                                            },
                                        ]}
                                    >
                                        <Text style={{ color: installmentsCount === n ? '#090B10' : textMain, fontWeight: '800', fontSize: 13 }}>
                                            {n}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <Text style={[styles.formLabel, { color: textSub }]}>Frecuencia de cuotas</Text>
                            <View style={styles.cuotasRow}>
                                {[
                                    { label: 'Cada 14 días', days: 14 },
                                    { label: 'Quincenal', days: 15 },
                                    { label: 'Mensual', days: 30 },
                                ].map((f) => (
                                    <TouchableOpacity
                                        key={f.days}
                                        onPress={() => {
                                            setIntervalDays(f.days);
                                            setFirstDueDate(addDaysIso(f.days));
                                        }}
                                        style={[
                                            styles.freqPill,
                                            {
                                                backgroundColor: intervalDays === f.days ? accent + '22' : surfaceAlt,
                                                borderColor: intervalDays === f.days ? accent : border,
                                            },
                                        ]}
                                    >
                                        <Text style={{ color: intervalDays === f.days ? accent : textMain, fontWeight: '700', fontSize: 12 }}>
                                            {f.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <Text style={[styles.formLabel, { color: textSub }]}>Fecha de próxima cuota (AAAA-MM-DD)</Text>
                            <View style={[styles.fieldWrap, { backgroundColor: surfaceAlt, borderColor: border }]}>
                                <Ionicons name="calendar-outline" size={16} color={textSub} />
                                <TextInput
                                    value={firstDueDate}
                                    onChangeText={setFirstDueDate}
                                    placeholder="2026-12-28"
                                    placeholderTextColor={textSub + '85'}
                                    style={[styles.fieldInput, { color: textMain }]}
                                />
                            </View>

                            <TouchableOpacity
                                onPress={handleAddDebt}
                                disabled={savingDebt}
                                style={[styles.primaryBtn, { backgroundColor: accent, marginTop: 14, opacity: savingDebt ? 0.7 : 1 }]}
                            >
                                {savingDebt ? (
                                    <ActivityIndicator size="small" color="#090B10" />
                                ) : (
                                    <Text style={styles.primaryBtnText}>Guardar deuda</Text>
                                )}
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { gap: 14 },
    authCard: { borderRadius: 26, borderWidth: 1, padding: 20, alignItems: 'center', gap: 11 },
    authTitle: { fontSize: 21, fontWeight: '900', textAlign: 'center' },
    authSub: { fontSize: 12.8, textAlign: 'center', lineHeight: 18, marginBottom: 4 },
    segRow: { width: '100%', flexDirection: 'row', borderRadius: 14, borderWidth: 1, padding: 4, gap: 4 },
    segBtn: { flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: 'center' },
    segText: { fontSize: 13, fontWeight: '800' },
    modeRow: { width: '100%', flexDirection: 'row', gap: 8 },
    modeChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 12, borderWidth: 1 },
    modeChipText: { fontSize: 12.5, fontWeight: '700' },
    fieldWrap: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11 },
    fieldInput: { flex: 1, fontSize: 14.5, padding: 0 },
    errorText: { color: '#EF4444', fontSize: 12, fontWeight: '700', textAlign: 'center' },
    primaryBtn: { width: '100%', paddingVertical: 14, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
    primaryBtnText: { color: '#090B10', fontSize: 14.5, fontWeight: '900' },
    userBar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: 20, borderWidth: 1 },
    userGreeting: { fontSize: 16, fontWeight: '800' },
    userIdText: { fontSize: 11.5, marginTop: 1 },
    addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 13 },
    addBtnText: { color: '#090B10', fontSize: 13, fontWeight: '900' },
    logoutBtn: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
    summaryCard: { borderRadius: 24, borderWidth: 1.2, padding: 18, gap: 10 },
    summaryLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
    summaryUsd: { fontSize: 34, fontWeight: '900', letterSpacing: -1 },
    equivRow: { flexDirection: 'row', gap: 8 },
    equivPill: { flex: 1, borderRadius: 14, padding: 10, gap: 2 },
    equivLabel: { fontSize: 10.5, fontWeight: '600' },
    equivVal: { fontSize: 13.5, fontWeight: '800' },
    nextDueBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11, borderRadius: 13, marginTop: 2 },
    nextDueText: { flex: 1, fontSize: 12, lineHeight: 17 },
    sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 },
    sectionTitle: { fontSize: 16, fontWeight: '800' },
    emptyCard: { borderRadius: 22, borderWidth: 1, padding: 24, alignItems: 'center', gap: 8 },
    emptyTitle: { fontSize: 16, fontWeight: '800' },
    emptySub: { fontSize: 12.5, textAlign: 'center', lineHeight: 18 },
    debtCard: { borderRadius: 20, borderWidth: 1, padding: 15, gap: 10 },
    debtTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    providerBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
    providerBadgeText: { fontSize: 11, fontWeight: '900' },
    debtMainRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
    debtDesc: { fontSize: 15.5, fontWeight: '800' },
    debtMeta: { fontSize: 11.5, marginTop: 2 },
    debtRemUsd: { fontSize: 18, fontWeight: '900' },
    debtRemBs: { fontSize: 11, fontWeight: '600' },
    progressTrack: { height: 7, borderRadius: 999, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 999 },
    debtFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 4 },
    cuotaInfo: { fontSize: 11.5, flex: 1 },
    payBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 11, borderWidth: 1 },
    payBtnText: { color: '#22C55E', fontSize: 12, fontWeight: '800' },
    modalBackdrop: { flex: 1, backgroundColor: 'rgba(3,6,12,0.78)', justifyContent: 'flex-end' },
    modalSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderTopWidth: 1, padding: 20, maxHeight: '88%' },
    modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
    modalTitle: { fontSize: 18, fontWeight: '900' },
    formLabel: { fontSize: 11.5, fontWeight: '700', marginTop: 12, marginBottom: 6 },
    providerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    providerOption: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
    providerOptionText: { fontSize: 12.5, fontWeight: '800' },
    cuotasRow: { flexDirection: 'row', gap: 7 },
    cuotaPill: { flex: 1, paddingVertical: 9, borderRadius: 11, borderWidth: 1, alignItems: 'center' },
    freqPill: { flex: 1, paddingVertical: 9, borderRadius: 11, borderWidth: 1, alignItems: 'center' },
});

export default FinanceTab;
