import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Switch, TextInput, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OneSignal } from 'react-native-onesignal';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { formatNumber } from '../utils/helpers';

const ALERT_CHANNELS = [
    { key: 'alert_bcv', title: 'Dólar BCV cambió', sub: 'Aviso inmediato cuando el BCV publique tasa USD', icon: 'logo-usd', color: '#00E5FF' },
    { key: 'alert_eur', title: 'Euro BCV cambió', sub: 'Aviso inmediato cuando cambie el Euro oficial', icon: 'logo-euro', color: '#FB923C' },
    { key: 'alert_binance', title: 'Binance P2P cambió', sub: 'Alerta inteligente ante movimientos del mercado USDT', icon: 'swap-vertical', color: '#F0B90B' },
    { key: 'alert_updates', title: 'Nueva actualización de la app', sub: 'Aviso push cuando haya mejoras o funciones nuevas', icon: 'rocket-outline', color: '#10B981' },
];

const CURRENCIES = [
    { key: 'binance', label: 'Binance', color: '#F0B90B' },
    { key: 'bcv_usd', label: 'BCV USD', color: '#00E5FF' },
    { key: 'bcv_eur', label: 'BCV EUR', color: '#FB923C' },
];

const getAlertStyle = (type) => {
    if (type === 'bcv_eur') return { icon: 'logo-euro', color: '#FB923C' };
    if (type === 'binance_p2p') return { icon: 'swap-vertical', color: '#F0B90B' };
    if (type === 'app_update') return { icon: 'rocket', color: '#10B981' };
    return { icon: 'logo-usd', color: '#00E5FF' };
};

const AlertsTab = ({
    prefs,
    onTogglePref,
    priceTarget,
    onSavePriceTarget,
    triggeredTarget,
    alerts = [],
    onRefreshAlerts,
    onCheckUpdates,
}) => {
    const [hasPermission, setHasPermission] = useState(true);
    const [targetInput, setTargetInput] = useState(priceTarget?.target ? String(priceTarget.target) : '');
    const [checkingOta, setCheckingOta] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                const perm = await OneSignal.Notifications.getPermissionAsync();
                setHasPermission(Boolean(perm));
            } catch {}
        })();
    }, []);

    const handleEnableNotifications = async () => {
        try {
            const granted = await OneSignal.Notifications.requestPermission(true);
            if (granted) {
                OneSignal.User.pushSubscription.optIn();
                setHasPermission(true);
                Alert.alert('¡Listo!', 'Notificaciones push activadas para BCV, Euro, Binance y actualizaciones.');
            } else {
                setHasPermission(false);
                Alert.alert('Permiso denegado', 'Activa las notificaciones para La Tasa en Ajustes del teléfono.');
            }
        } catch {
            Alert.alert('Modo local', 'Las notificaciones push nativas requieren el APK instalado.');
        }
    };

    const handleSaveTarget = () => {
        const num = parseFloat(targetInput.replace(',', '.'));
        if (!Number.isFinite(num) || num <= 0) {
            Alert.alert('Monto inválido', 'Ingresa una tasa objetivo mayor a 0.');
            return;
        }
        onSavePriceTarget({
            ...priceTarget,
            target: String(num),
            active: true,
        });
        Alert.alert('Alerta guardada', `Te avisaremos dentro de la app al alcanzar ${formatNumber(num)} Bs.`);
    };

    const handleCheckOta = async () => {
        if (!onCheckUpdates || checkingOta) return;
        setCheckingOta(true);
        try {
            const res = await onCheckUpdates();
            if (res?.status === 'up_to_date') {
                Alert.alert('Al día', 'Ya tienes la última versión instalada.');
            } else if (res?.status === 'dev') {
                Alert.alert('Modo desarrollo', 'Las actualizaciones OTA aplican en el APK compilado.');
            } else if (res?.status === 'error') {
                Alert.alert('Sin conexión', 'No se pudo comprobar si hay actualizaciones ahora.');
            }
        } finally {
            setCheckingOta(false);
        }
    };

    const appVersion = Constants.expoConfig?.version || '1.0.0';
    const updateChannel = Updates.channel || 'production';

    return (
        <View style={styles.container}>
            {/* Push Permission Banner */}
            <View style={[
                styles.statusCard,
                { borderColor: hasPermission ? 'rgba(16, 185, 129, 0.4)' : 'rgba(245, 158, 11, 0.5)' }
            ]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    <View style={[
                        styles.statusIcon,
                        { backgroundColor: hasPermission ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)' }
                    ]}>
                        <Ionicons
                            name={hasPermission ? 'notifications' : 'notifications-off'}
                            size={22}
                            color={hasPermission ? '#10B981' : '#F59E0B'}
                        />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.statusTitle}>
                            {hasPermission ? 'Notificaciones Push Activas' : 'Notificaciones Desactivadas'}
                        </Text>
                        <Text style={styles.statusSub}>
                            {hasPermission
                                ? 'Recibirás alertas cuando cambie BCV, Euro, Binance o haya actualización.'
                                : 'Actívalas para enterarte al instante de cada cambio.'}
                        </Text>
                    </View>
                </View>

                {!hasPermission && (
                    <TouchableOpacity onPress={handleEnableNotifications} style={styles.enableBtn}>
                        <Text style={styles.enableBtnText}>Activar</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Granular Alert Channel Switches */}
            <View style={styles.card}>
                <Text style={styles.sectionLabel}>TIPOS DE ALERTA PUSH</Text>
                {ALERT_CHANNELS.map((ch, idx) => (
                    <View
                        key={ch.key}
                        style={[
                            styles.switchRow,
                            idx === ALERT_CHANNELS.length - 1 && { borderBottomWidth: 0, paddingBottom: 0 }
                        ]}
                    >
                        <View style={[styles.chIcon, { backgroundColor: ch.color + '18' }]}>
                            <Ionicons name={ch.icon} size={18} color={ch.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.chTitle}>{ch.title}</Text>
                            <Text style={styles.chSub}>{ch.sub}</Text>
                        </View>
                        <Switch
                            value={Boolean(prefs?.[ch.key])}
                            onValueChange={() => onTogglePref(ch.key)}
                            trackColor={{ false: '#334155', true: ch.color }}
                            thumbColor="#FFFFFF"
                        />
                    </View>
                ))}
            </View>

            {/* Custom Price Target Watchlist */}
            <View style={styles.card}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.sectionLabel}>ALERTA DE PRECIO OBJETIVO</Text>
                    {priceTarget?.active && (
                        <TouchableOpacity onPress={() => {
                            onSavePriceTarget({ ...priceTarget, active: false });
                            setTargetInput('');
                        }}>
                            <Text style={{ color: '#F87171', fontSize: 12, fontWeight: '700' }}>Quitar</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {triggeredTarget && (
                    <View style={styles.triggeredBox}>
                        <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                        <Text style={styles.triggeredText}>
                            ¡Meta alcanzada! {triggeredTarget.label} está en {formatNumber(triggeredTarget.currentRate)} Bs.
                        </Text>
                    </View>
                )}

                <View style={styles.pillsRow}>
                    {CURRENCIES.map(c => {
                        const active = priceTarget?.currency === c.key;
                        return (
                            <TouchableOpacity
                                key={c.key}
                                onPress={() => onSavePriceTarget({ ...priceTarget, currency: c.key })}
                                style={[
                                    styles.miniPill,
                                    active && { backgroundColor: c.color + '20', borderColor: c.color }
                                ]}
                            >
                                <Text style={[styles.miniPillText, { color: active ? c.color : '#94A3B8' }]}>
                                    {c.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <View style={styles.targetInputRow}>
                    <TouchableOpacity
                        onPress={() => onSavePriceTarget({
                            ...priceTarget,
                            operator: priceTarget?.operator === 'above' ? 'below' : 'above'
                        })}
                        style={styles.opBtn}
                    >
                        <Text style={styles.opBtnText}>
                            {priceTarget?.operator === 'below' ? '≤ Baja de' : '≥ Sube de'}
                        </Text>
                    </TouchableOpacity>

                    <TextInput
                        value={targetInput}
                        onChangeText={setTargetInput}
                        placeholder="Ej: 1100"
                        placeholderTextColor="#64748B"
                        keyboardType="decimal-pad"
                        style={styles.targetInput}
                    />

                    <TouchableOpacity onPress={handleSaveTarget} style={styles.saveTargetBtn}>
                        <Text style={styles.saveTargetText}>Fijar</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* OTA Update Check Card */}
            <TouchableOpacity onPress={handleCheckOta} disabled={checkingOta} style={styles.otaCard}>
                <View style={styles.otaIcon}>
                    <Ionicons name="cloud-download-outline" size={22} color="#00E5FF" />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.otaTitle}>
                        {checkingOta ? 'Buscando actualización...' : 'Buscar nueva actualización OTA'}
                    </Text>
                    <Text style={styles.otaSub}>
                        Versión {appVersion} · Canal {updateChannel}
                    </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#64748B" />
            </TouchableOpacity>

            {/* Server Alerts Timeline Feed */}
            <View style={styles.card}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <Text style={styles.sectionLabel}>ÚLTIMOS AVISOS DEL MERCADO</Text>
                    <TouchableOpacity onPress={onRefreshAlerts}>
                        <Ionicons name="refresh" size={16} color="#00E5FF" />
                    </TouchableOpacity>
                </View>

                {alerts.length > 0 ? alerts.slice(0, 10).map((item, idx) => {
                    const meta = getAlertStyle(item.type);
                    const timeStr = item.timestamp
                        ? new Date(item.timestamp).toLocaleString('es-VE', {
                            month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true
                        })
                        : '';
                    return (
                        <View
                            key={item.id || idx}
                            style={[
                                styles.feedItem,
                                idx === Math.min(alerts.length, 10) - 1 && { borderBottomWidth: 0, paddingBottom: 0 }
                            ]}
                        >
                            <View style={[styles.feedIcon, { backgroundColor: meta.color + '1A' }]}>
                                <Ionicons name={meta.icon} size={16} color={meta.color} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.feedTitle}>{item.title}</Text>
                                <Text style={styles.feedBody}>{item.body}</Text>
                                {timeStr ? <Text style={styles.feedTime}>{timeStr}</Text> : null}
                            </View>
                        </View>
                    );
                }) : (
                    <Text style={{ color: '#64748B', fontSize: 12, paddingVertical: 10 }}>
                        Los cambios de Dólar BCV, Euro BCV, Binance P2P y nuevas actualizaciones aparecerán aquí automáticamente.
                    </Text>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        gap: 14,
    },
    statusCard: {
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderRadius: 20,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    statusIcon: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    statusTitle: {
        color: '#F8FAFC',
        fontSize: 15,
        fontWeight: '800',
    },
    statusSub: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 2,
        lineHeight: 16,
    },
    enableBtn: {
        backgroundColor: '#F59E0B',
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 12,
    },
    enableBtnText: {
        color: '#05070B',
        fontWeight: '900',
        fontSize: 12,
    },
    card: {
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        borderRadius: 20,
        padding: 16,
        gap: 12,
    },
    sectionLabel: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.1,
    },
    switchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    chIcon: {
        width: 36,
        height: 36,
        borderRadius: 11,
        justifyContent: 'center',
        alignItems: 'center',
    },
    chTitle: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '700',
    },
    chSub: {
        color: '#7C8BA1',
        fontSize: 11,
        marginTop: 1,
    },
    pillsRow: {
        flexDirection: 'row',
        gap: 8,
    },
    miniPill: {
        flex: 1,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        alignItems: 'center',
    },
    miniPillText: {
        fontSize: 12,
        fontWeight: '800',
    },
    targetInputRow: {
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
    },
    opBtn: {
        backgroundColor: 'rgba(255,255,255,0.06)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        paddingHorizontal: 12,
        paddingVertical: 12,
        borderRadius: 12,
    },
    opBtnText: {
        color: '#E2E8F0',
        fontSize: 12,
        fontWeight: '800',
    },
    targetInput: {
        flex: 1,
        backgroundColor: '#05070B',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        color: '#F8FAFC',
        fontSize: 15,
        fontWeight: '800',
    },
    saveTargetBtn: {
        backgroundColor: '#00E5FF',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 12,
    },
    saveTargetText: {
        color: '#05070B',
        fontSize: 13,
        fontWeight: '900',
    },
    triggeredBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: 'rgba(16, 185, 129, 0.14)',
        borderRadius: 12,
        padding: 10,
    },
    triggeredText: {
        color: '#34D399',
        fontSize: 12,
        fontWeight: '700',
        flex: 1,
    },
    otaCard: {
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderColor: 'rgba(0, 229, 255, 0.3)',
        borderRadius: 18,
        padding: 15,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    otaIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: 'rgba(0, 229, 255, 0.14)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    otaTitle: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '800',
    },
    otaSub: {
        color: '#7C8BA1',
        fontSize: 11,
        marginTop: 2,
    },
    feedItem: {
        flexDirection: 'row',
        gap: 10,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    feedIcon: {
        width: 32,
        height: 32,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 2,
    },
    feedTitle: {
        color: '#F8FAFC',
        fontSize: 13,
        fontWeight: '800',
    },
    feedBody: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 2,
        lineHeight: 17,
    },
    feedTime: {
        color: '#64748B',
        fontSize: 10,
        marginTop: 4,
    },
});

export default AlertsTab;
