import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const PILLS = [
    { label: 'Cashea', color: '#FACC15', bg: 'rgba(250, 204, 21, 0.14)' },
    { label: 'Krece', color: '#34D399', bg: 'rgba(52, 211, 153, 0.14)' },
    { label: 'Ubii', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.15)' },
    { label: 'Tarjetas de Crédito', color: '#A78BFA', bg: 'rgba(167, 139, 250, 0.16)' },
    { label: 'Deudas y Pagos', color: '#FB7185', bg: 'rgba(251, 113, 133, 0.15)' },
    { label: 'Gastos Diarios', color: '#FB923C', bg: 'rgba(251, 146, 60, 0.15)' },
    { label: 'Y muchos más', color: '#94A3B8', bg: 'rgba(148, 163, 184, 0.14)' },
];

const FinanceComingSoonModal = ({ visible, onClose, activeColors, theme }) => {
    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={() => onClose(false)}>
            <View style={styles.overlay}>
                <View style={[styles.card, { backgroundColor: surface, borderColor: accent + '50' }]}>
                    <TouchableOpacity
                        onPress={() => onClose(false)}
                        style={[styles.closeBtn, { backgroundColor: surfaceAlt }]}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons name="close" size={18} color={textSub} />
                    </TouchableOpacity>

                    <View style={[styles.iconWrap, { backgroundColor: accent + '20', borderColor: accent + '45' }]}>
                        <Ionicons name="wallet" size={28} color={accent} />
                    </View>

                    <View style={[styles.badge, { backgroundColor: 'rgba(52, 211, 153, 0.14)', borderColor: 'rgba(52, 211, 153, 0.4)' }]}>
                        <Ionicons name="rocket-outline" size={12} color="#34D399" />
                        <Text style={styles.badgeText}>PRÓXIMA ACTUALIZACIÓN</Text>
                    </View>

                    <Text style={[styles.title, { color: textMain }]}>
                        Pronto llevarás el control financiero en tu bolsillo
                    </Text>

                    <Text style={[styles.desc, { color: textSub }]}>
                        Recibe notificaciones de deudas, pagos, cuotas y gastos diarios en un solo lugar: <Text style={{ color: textMain, fontWeight: '700' }}>Cashea, Krece, tarjetas de crédito, Ubii</Text> y entre otros.
                    </Text>

                    <View style={styles.pillsWrap}>
                        {PILLS.map((p) => (
                            <View key={p.label} style={[styles.pill, { backgroundColor: p.bg, borderColor: p.color + '40' }]}>
                                <View style={[styles.pillDot, { backgroundColor: p.color }]} />
                                <Text style={[styles.pillText, { color: p.color }]}>{p.label}</Text>
                            </View>
                        ))}
                    </View>

                    <TouchableOpacity
                        activeOpacity={0.88}
                        onPress={() => onClose(false)}
                        style={[styles.primaryBtn, { backgroundColor: accent }]}
                    >
                        <Text style={styles.primaryBtnText}>¡Genial, continuar!</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={() => onClose(true)}
                        style={styles.snoozeBtn}
                    >
                        <Text style={[styles.snoozeText, { color: textSub }]}>No mostrar de nuevo por 7 días</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(3, 6, 12, 0.84)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    card: {
        width: '100%',
        maxWidth: 370,
        borderRadius: 28,
        padding: 22,
        borderWidth: 1.5,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.45,
        shadowRadius: 24,
        elevation: 20,
    },
    closeBtn: {
        position: 'absolute',
        top: 14,
        right: 14,
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconWrap: {
        width: 58,
        height: 58,
        borderRadius: 18,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 11,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 1,
        marginBottom: 12,
    },
    badgeText: {
        color: '#34D399',
        fontSize: 10.5,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    title: {
        fontSize: 19.5,
        fontWeight: '900',
        textAlign: 'center',
        lineHeight: 25,
        marginBottom: 8,
    },
    desc: {
        fontSize: 13,
        textAlign: 'center',
        lineHeight: 19,
        marginBottom: 16,
    },
    pillsWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 7,
        marginBottom: 18,
    },
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 10,
        borderWidth: 1,
    },
    pillDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    pillText: {
        fontSize: 11.2,
        fontWeight: '800',
    },
    primaryBtn: {
        width: '100%',
        paddingVertical: 14,
        borderRadius: 16,
        alignItems: 'center',
    },
    primaryBtnText: {
        color: '#090B10',
        fontSize: 15,
        fontWeight: '900',
    },
    snoozeBtn: {
        marginTop: 12,
        paddingVertical: 4,
    },
    snoozeText: {
        fontSize: 12,
        fontWeight: '600',
    },
});

export default FinanceComingSoonModal;
