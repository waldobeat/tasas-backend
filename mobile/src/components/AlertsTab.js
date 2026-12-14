import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Switch, TextInput, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OneSignal } from 'react-native-onesignal';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { formatNumber } from '../utils/helpers';

const ALERT_CHANNELS = [
    { key: 'alert_bcv', title: 'Dólar BCV cambió', sub: 'Cuando el BCV publique nueva tasa USD', icon: 'logo-usd', color: '#38BDF8' },
    { key: 'alert_eur', title: 'Euro BCV cambió', sub: 'Cuando cambie el Euro oficial', icon: 'logo-euro', color: '#FB923C' },
    { key: 'alert_binance', title: 'Binance P2P cambió', sub: 'Movimientos relevantes del mercado USDT', icon: 'flash', color: '#FACC15' },
    { key: 'alert_updates', title: 'Nueva actualización', sub: 'Cuando haya mejoras listas en la app', icon: 'sparkles', color: '#34D399' },
];

const CURRENCIES = [
    { key: 'binance', label: 'Binance', color: '#FACC15' },
    { key: 'bcv_usd', label: 'BCV USD', color: '#38BDF8' },
    { key: 'bcv_eur', label: 'BCV EUR', color: '#FB923C' },
];

const getAlertStyle = (type) => {
    if (type === 'bcv_eur') return { icon: 'logo-euro', color: '#FB923C' };
    if (type === 'binance_p2p') return { icon: 'flash', color: '#FACC15' };
    if (type === 'app_update') return { icon: 'sparkles', color: '#34D399' };
    return { icon: 'logo-usd', color: '#38BDF8' };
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
    activeColors,
    theme,
}) => {
    const [hasPermission, setHasPermission] = useState(true);
    const [targetInput, setTargetInput] = useState(priceTarget?.target ? String(priceTarget.target) : '');
    const [checkingOta, setCheckingOta] = useState(false);

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const border = activeColors?.border || 'rgba(255,255,255,0.07)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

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
                Alert.alert('Notificaciones activadas', 'Recibirás alertas cuando cambien las tasas o haya actualizaciones.');
            } else {
                setHasPermission(false);
                Alert.alert('Permiso requerido', 'Activa las notificaciones para La Tasa en los ajustes del teléfono.');
            }
        } catch {
            Alert.alert('Modo local', 'Las notificaciones nativas funcionan en el APK instalado.');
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
        Alert.alert('Meta guardada', `Te avisaremos dentro de la app al alcanzar ${formatNumber(num)} Bs.`);
    };

    const handleCheckOta = async () => {
        if (!onCheckUpdates || checkingOta) return;
        setCheckingOta(true);
        try {
            const res = await onCheckUpdates();
            if (res?.status === 'up_to_date') {
                Alert.alert('Al día', 'Ya tienes la última versión instalada.');
            } else if (res?.status === 'dev') {
                Alert.alert('Modo desarrollo', 'Las actualizaciones OTA aplican en el APK instalado.');
            } else if (res?.status === 'error') {
                Alert.alert('Sin conexión', 'No se pudo comprobar si hay actualizaciones.');
            }
        } finally {
            setCheckingOta(false);
        }
    };

    const appVersion = Constants.expoConfig?.version || '1.0.0';
    const updateChannel = Updates.channel || 'production';

    return (
        <View style={styles.container}>
            {/* Push Permission Card */}
            <View style={[styles.card, { backgroundColor: surface, borderColor: border, flexDirection: 'row', alignItems: 'center' }]}>
                <View style={[
                    styles.statusIcon,
                    { backgroundColor: hasPermission ? 'rgba(34, 197, 94, 0.14)' : 'rgba(245, 158, 11, 0.14)' }
                ]}>
                    <Ionicons
                        name={hasPermission ? 'notifications' : 'notifications-off'}
                        size={20}
                        color={hasPermission ? '#22C55E' : '#F59E0B'}
                    />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: textMain }]}>
                        {hasPermission ? 'Notificaciones activas' : 'Notificaciones pausadas'}
                    </Text>
                    <Text style={[styles.cardSub, { color: textSub }]}>
                        {hasPermission
                            ? 'Alertas push listas para BCV, Euro, Binance y app.'
                            : 'Activa el permiso para recibir alertas en tiempo real.'}
                    </Text>
                </View>

                {!hasPermission && (
                    <TouchableOpacity onPress={handleEnableNotifications} style={[styles.pillBtn, { backgroundColor: accent }]}>
                        <Text style={styles.pillBtnText}>Activar</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* Granular Preferences */}
            <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                <Text style={[styles.sectionTitle, { color: textMain }]}>Alertas automáticas</Text>
                {ALERT_CHANNELS.map((ch, idx) => (
                    <View
                        key={ch.key}
                        style={[
                            styles.switchRow,
                            { borderBottomColor: border },
                            idx === ALERT_CHANNELS.length - 1 && { borderBottomWidth: 0, paddingBottom: 0 }
                        ]}
                    >
                        <View style={[styles.chIcon, { backgroundColor: ch.color + '1A' }]}>
                            <Ionicons name={ch.icon} size={17} color={ch.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.chTitle, { color: textMain }]}>{ch.title}</Text>
                            <Text style={[styles.chSub, { color: textSub }]}>{ch.sub}</Text>
                        </View>
                        <Switch
                            value={Boolean(prefs?.[ch.key])}
                            onValueChange={() => onTogglePref(ch.key)}
                            trackColor={{ false: surfaceAlt, true: ch.color }}
                            thumbColor="#FFFFFF"
                        />
                    </View>
                ))}
            </View>

            {/* Price Target Watchlist */}
            <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={[styles.sectionTitle, { color: textMain }]}>Meta de precio</Text>
                    {priceTarget?.active && (
                        <TouchableOpacity onPress={() => {
                            onSavePriceTarget({ ...priceTarget, active: false });
                            setTargetInput('');
                        }}>
                            <Text style={{ color: '#EF4444', fontSize: 12.5, fontWeight: '600' }}>Quitar</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {triggeredTarget && (
                    <View style={styles.triggeredBox}>
                        <Ionicons name="checkmark-circle" size={17} color="#22C55E" />
                        <Text style={styles.triggeredText}>
                            Meta alcanzada: {triggeredTarget.label} en {formatNumber(triggeredTarget.currentRate)} Bs.
                        </Text>
                    </View>
                )}

                <View style={[styles.segmented, { backgroundColor: surfaceAlt }]}>
                    {CURRENCIES.map(c => {
                        const active = priceTarget?.currency === c.key;
                        return (
                            <TouchableOpacity
                                key={c.key}
                                onPress={() => onSavePriceTarget({ ...priceTarget, currency: c.key })}
                                style={[styles.segItem, active && { backgroundColor: surface }]}
                            >
                                <Text style={[styles.segText, { color: active ? c.color : textSub }]}>{c.label}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <View style={styles.targetRow}>
                    <TouchableOpacity
                        onPress={() => onSavePriceTarget({
                            ...priceTarget,
                            operator: priceTarget?.operator === 'above' ? 'below' : 'above'
                        })}
                        style={[styles.opBtn, { backgroundColor: surfaceAlt }]}
                    >
                        <Text style={[styles.opText, { color: textMain }]}>
                            {priceTarget?.operator === 'below' ? '≤ Baja de' : '≥ Sube de'}
                        </Text>
                    </TouchableOpacity>

                    <TextInput
                        value={targetInput}
                        onChangeText={setTargetInput}
                        placeholder="Ej: 1100"
                        placeholderTextColor={textSub}
                        keyboardType="decimal-pad"
                        style={[styles.targetInput, { backgroundColor: surfaceAlt, color: textMain }]}
                    />

                    <TouchableOpacity onPress={handleSaveTarget} style={[styles.saveBtn, { backgroundColor: accent }]}>
                        <Text style={styles.saveBtnText}>Guardar</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* OTA Update Tile */}
            <TouchableOpacity
                onPress={handleCheckOta}
                disabled={checkingOta}
                style={[styles.card, { backgroundColor: surface, borderColor: border, flexDirection: 'row', alignItems: 'center' }]}
            >
                <View style={[styles.statusIcon, { backgroundColor: accent + '1A' }]}>
                    <Ionicons name="cloud-download-outline" size={20} color={accent} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: textMain }]}>
                        {checkingOta ? 'Buscando actualización...' : 'Buscar actualización'}
                    </Text>
                    <Text style={[styles.cardSub, { color: textSub }]}>
                        Versión {appVersion} · Canal {updateChannel}
                    </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={textSub} />
            </TouchableOpacity>

            {/* Activity Feed */}
            <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={[styles.sectionTitle, { color: textMain }]}>Actividad reciente</Text>
                    <TouchableOpacity onPress={onRefreshAlerts} style={[styles.miniRefresh, { backgroundColor: surfaceAlt }]}>
                        <Ionicons name="refresh" size={15} color={textMain} />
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
                                { borderBottomColor: border },
                                idx === Math.min(alerts.length, 10) - 1 && { borderBottomWidth: 0, paddingBottom: 0 }
                            ]}
                        >
                            <View style={[styles.feedIcon, { backgroundColor: meta.color + '1A' }]}>
                                <Ionicons name={meta.icon} size={15} color={meta.color} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.feedTitle, { color: textMain }]}>{item.title}</Text>
                                <Text style={[styles.feedBody, { color: textSub }]}>{item.body}</Text>
                                {timeStr ? <Text style={[styles.feedTime, { color: textSub }]}>{timeStr}</Text> : null}
                            </View>
                        </View>
                    );
                }) : (
                    <Text style={{ color: textSub, fontSize: 12.5, lineHeight: 18 }}>
                        Aquí aparecerá el historial en vivo de cambios en Dólar BCV, Euro, Binance P2P y nuevas versiones.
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
    card: {
        borderWidth: 1,
        borderRadius: 24,
        padding: 18,
        gap: 14,
    },
    statusIcon: {
        width: 42,
        height: 42,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardTitle: {
        fontSize: 15,
        fontWeight: '700',
    },
    cardSub: {
        fontSize: 12,
        marginTop: 2,
        lineHeight: 16,
    },
    pillBtn: {
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 12,
    },
    pillBtnText: {
        color: '#090B10',
        fontSize: 12.5,
        fontWeight: '800',
    },
    sectionTitle: {
        fontSize: 15,
        fontWeight: '700',
    },
    switchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingBottom: 12,
        borderBottomWidth: 1,
    },
    chIcon: {
        width: 34,
        height: 34,
        borderRadius: 11,
        justifyContent: 'center',
        alignItems: 'center',
    },
    chTitle: {
        fontSize: 14,
        fontWeight: '600',
    },
    chSub: {
        fontSize: 11.5,
        marginTop: 1,
    },
    segmented: {
        flexDirection: 'row',
        padding: 4,
        borderRadius: 14,
        gap: 4,
    },
    segItem: {
        flex: 1,
        paddingVertical: 8,
        borderRadius: 10,
        alignItems: 'center',
    },
    segText: {
        fontSize: 12,
        fontWeight: '700',
    },
    targetRow: {
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
    },
    opBtn: {
        paddingHorizontal: 12,
        paddingVertical: 12,
        borderRadius: 14,
    },
    opText: {
        fontSize: 12.5,
        fontWeight: '700',
    },
    targetInput: {
        flex: 1,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 11,
        fontSize: 15,
        fontWeight: '700',
    },
    saveBtn: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 14,
    },
    saveBtnText: {
        color: '#090B10',
        fontSize: 13,
        fontWeight: '800',
    },
    triggeredBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: 'rgba(34, 197, 94, 0.14)',
        borderRadius: 12,
        padding: 10,
    },
    triggeredText: {
        color: '#4ADE80',
        fontSize: 12.5,
        fontWeight: '600',
        flex: 1,
    },
    miniRefresh: {
        width: 30,
        height: 30,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
    },
    feedItem: {
        flexDirection: 'row',
        gap: 10,
        paddingBottom: 12,
        borderBottomWidth: 1,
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
        fontSize: 13.5,
        fontWeight: '700',
    },
    feedBody: {
        fontSize: 12,
        marginTop: 2,
        lineHeight: 17,
    },
    feedTime: {
        fontSize: 10.5,
        marginTop: 4,
    },
});

export default AlertsTab;
