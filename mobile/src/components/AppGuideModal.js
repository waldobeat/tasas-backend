import React, { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AIRTM_INVITE_URL } from './AirtmPromoCard';

const STEPS = [
    {
        icon: 'pulse',
        color: '#38BDF8',
        badge: 'Paso 1 de 4 · Mercado',
        title: 'Tasas en vivo y brecha cambiaria',
        body: 'Consulta al instante el Dólar BCV, Euro BCV y Binance P2P. En la pantalla de Inicio también ves la brecha cambiaria y equivalencias rápidas de $5 a $100.',
        tip: 'Toca cualquier tarjeta para convertir ese monto al instante o compartirla como imagen.',
    },
    {
        icon: 'swap-horizontal',
        color: '#34D399',
        badge: 'Paso 2 de 4 · Conversor Pro',
        title: 'Convierte en las 3 tasas a la vez',
        body: 'Usa el teclado rápido, invierte entre Divisa y Bolívares con el botón central y compara en tiempo real cuánto equivale en BCV USD, BCV EUR y Binance.',
        tip: 'Toca "Compartir cálculo" para enviar un comprobante en imagen por WhatsApp.',
    },
    {
        icon: 'analytics',
        color: '#A78BFA',
        badge: 'Paso 3 de 4 · Gráficos y Alertas',
        title: 'Tendencias y alertas de precio',
        body: 'En Gráficos revisas el historial de 7 días, 14 días o todo el período. En Alertas puedes activar avisos push para BCV, Euro, Binance, actualizaciones o fijar una meta de precio.',
        tip: 'Activa las notificaciones push para enterarte en segundos cuando el BCV o Binance cambien.',
    },
    {
        icon: 'gift',
        color: '#FBBF24',
        badge: 'Paso 4 de 4 · Extra con Airtm',
        title: 'Cambia y gana bonos con Airtm',
        body: '¿Necesitas mover saldo entre bolívares, dólares digitales, Binance, PayPal o Zinli? Crea tu cuenta en Airtm con nuestra invitación oficial y empieza a intercambiar.',
        tip: 'Puedes acceder en cualquier momento desde la tarjeta de Airtm en Inicio.',
        hasAirtmBtn: true,
    },
];

const AppGuideModal = ({ visible, onClose, activeColors, theme }) => {
    const [stepIndex, setStepIndex] = useState(0);
    const [dontShow7Days, setDontShow7Days] = useState(false);

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    const current = STEPS[stepIndex] || STEPS[0];
    const isLast = stepIndex === STEPS.length - 1;

    const handleFinish = () => {
        setStepIndex(0);
        onClose?.(dontShow7Days);
    };

    return (
        <Modal visible={visible} animationType="fade" transparent onRequestClose={handleFinish}>
            <View style={styles.overlay}>
                <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                    {/* Top header */}
                    <View style={styles.topBar}>
                        <View style={[styles.stepBadge, { backgroundColor: current.color + '1D' }]}>
                            <Text style={[styles.stepBadgeText, { color: current.color }]}>{current.badge}</Text>
                        </View>
                        <TouchableOpacity onPress={handleFinish} style={styles.closeBtn}>
                            <Ionicons name="close" size={20} color={textSub} />
                        </TouchableOpacity>
                    </View>

                    {/* Icon & Title */}
                    <View style={[styles.heroIcon, { backgroundColor: current.color + '18' }]}>
                        <Ionicons name={current.icon} size={34} color={current.color} />
                    </View>

                    <Text style={[styles.title, { color: textMain }]}>{current.title}</Text>
                    <Text style={[styles.body, { color: textSub }]}>{current.body}</Text>

                    <View style={[styles.tipBox, { backgroundColor: surfaceAlt }]}>
                        <Ionicons name="bulb-outline" size={16} color={current.color} />
                        <Text style={[styles.tipText, { color: textMain }]}>{current.tip}</Text>
                    </View>

                    {current.hasAirtmBtn && (
                        <TouchableOpacity
                            onPress={() => Linking.openURL(AIRTM_INVITE_URL)}
                            style={styles.airtmBtn}
                        >
                            <Text style={styles.airtmBtnText}>Abrir invitación Airtm</Text>
                            <Ionicons name="open-outline" size={15} color="#FFFFFF" />
                        </TouchableOpacity>
                    )}

                    {/* Step Dots */}
                    <View style={styles.dotsRow}>
                        {STEPS.map((_, idx) => (
                            <TouchableOpacity
                                key={idx}
                                onPress={() => setStepIndex(idx)}
                                style={[
                                    styles.dot,
                                    { backgroundColor: idx === stepIndex ? current.color : surfaceAlt },
                                    idx === stepIndex && { width: 22 }
                                ]}
                            />
                        ))}
                    </View>

                    {/* Don't show for 7 days checkbox */}
                    <TouchableOpacity
                        onPress={() => setDontShow7Days(v => !v)}
                        activeOpacity={0.8}
                        style={[styles.snoozeRow, { backgroundColor: surfaceAlt }]}
                    >
                        <View style={[
                            styles.checkbox,
                            { borderColor: dontShow7Days ? accent : textSub },
                            dontShow7Days && { backgroundColor: accent }
                        ]}>
                            {dontShow7Days && <Ionicons name="checkmark" size={13} color="#090B10" />}
                        </View>
                        <Text style={[styles.snoozeText, { color: textMain }]}>
                            No volver a mostrar durante 7 días
                        </Text>
                    </TouchableOpacity>

                    {/* Navigation buttons */}
                    <View style={styles.navRow}>
                        {stepIndex > 0 ? (
                            <TouchableOpacity
                                onPress={() => setStepIndex(i => i - 1)}
                                style={[styles.secBtn, { backgroundColor: surfaceAlt }]}
                            >
                                <Text style={[styles.secBtnText, { color: textMain }]}>Anterior</Text>
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity
                                onPress={handleFinish}
                                style={[styles.secBtn, { backgroundColor: surfaceAlt }]}
                            >
                                <Text style={[styles.secBtnText, { color: textSub }]}>Omitir</Text>
                            </TouchableOpacity>
                        )}

                        <TouchableOpacity
                            onPress={() => {
                                if (isLast) {
                                    handleFinish();
                                } else {
                                    setStepIndex(i => i + 1);
                                }
                            }}
                            style={[styles.priBtn, { backgroundColor: accent }]}
                        >
                            <Text style={styles.priBtnText}>
                                {isLast ? '¡Entendido, empezar!' : 'Siguiente'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(9, 11, 16, 0.8)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 18,
    },
    card: {
        width: '100%',
        maxWidth: 390,
        borderRadius: 28,
        borderWidth: 1,
        padding: 22,
        gap: 12,
    },
    topBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    stepBadge: {
        paddingHorizontal: 11,
        paddingVertical: 5,
        borderRadius: 999,
    },
    stepBadgeText: {
        fontSize: 11,
        fontWeight: '700',
    },
    closeBtn: {
        padding: 6,
    },
    heroIcon: {
        width: 64,
        height: 64,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        alignSelf: 'center',
        marginTop: 4,
    },
    title: {
        fontSize: 20,
        fontWeight: '800',
        textAlign: 'center',
    },
    body: {
        fontSize: 13.5,
        lineHeight: 20,
        textAlign: 'center',
    },
    tipBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        borderRadius: 14,
        padding: 12,
    },
    tipText: {
        flex: 1,
        fontSize: 12,
        lineHeight: 17,
        fontWeight: '500',
    },
    airtmBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: '#2563EB',
        paddingVertical: 11,
        borderRadius: 14,
    },
    airtmBtnText: {
        color: '#FFFFFF',
        fontSize: 13,
        fontWeight: '800',
    },
    dotsRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 6,
        marginVertical: 2,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    snoozeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderRadius: 14,
        paddingHorizontal: 14,
        paddingVertical: 11,
    },
    checkbox: {
        width: 20,
        height: 20,
        borderRadius: 6,
        borderWidth: 1.5,
        justifyContent: 'center',
        alignItems: 'center',
    },
    snoozeText: {
        fontSize: 12.5,
        fontWeight: '600',
    },
    navRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 2,
    },
    secBtn: {
        flex: 0.9,
        paddingVertical: 13,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
    },
    secBtnText: {
        fontSize: 13.5,
        fontWeight: '700',
    },
    priBtn: {
        flex: 1.4,
        paddingVertical: 13,
        borderRadius: 15,
        alignItems: 'center',
        justifyContent: 'center',
    },
    priBtnText: {
        color: '#090B10',
        fontSize: 13.5,
        fontWeight: '800',
    },
});

export default AppGuideModal;
