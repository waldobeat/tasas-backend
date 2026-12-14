import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const PILLS = [
    { label: 'Cashea', color: '#FACC15', bg: 'rgba(250, 204, 21, 0.14)' },
    { label: 'Krece', color: '#34D399', bg: 'rgba(52, 211, 153, 0.14)' },
    { label: 'Ubii', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.15)' },
    { label: 'Tarjetas de Crédito', color: '#A78BFA', bg: 'rgba(167, 139, 250, 0.16)' },
    { label: 'Deudas y Pagos', color: '#FB7185', bg: 'rgba(251, 113, 133, 0.15)' },
    { label: 'Gastos Diarios', color: '#FB923C', bg: 'rgba(251, 146, 60, 0.15)' },
];

const FinanceComingSoonCard = ({ activeColors, theme }) => {
    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    return (
        <View style={[styles.card, { backgroundColor: surface, borderColor: accent + '45' }]}>
            <View style={styles.topRow}>
                <View style={[styles.badge, { backgroundColor: accent + '20', borderColor: accent + '55' }]}>
                    <Ionicons name="rocket-outline" size={12} color={accent} />
                    <Text style={[styles.badgeText, { color: accent }]}>PRÓXIMA ACTUALIZACIÓN</Text>
                </View>
                <View style={[styles.iconCircle, { backgroundColor: surfaceAlt }]}>
                    <Ionicons name="wallet-outline" size={18} color="#34D399" />
                </View>
            </View>

            <Text style={[styles.title, { color: textMain }]}>
                Pronto llevarás el control financiero en tu bolsillo
            </Text>

            <Text style={[styles.desc, { color: textSub }]}>
                Lleva al día tus cuotas, notificaciones de deudas, pagos y gastos en un solo lugar: <Text style={{ color: textMain, fontWeight: '700' }}>Cashea, Krece, tarjetas de crédito, Ubii</Text> y mucho más.
            </Text>

            <View style={styles.pillsWrap}>
                {PILLS.map((p) => (
                    <View key={p.label} style={[styles.pill, { backgroundColor: p.bg, borderColor: p.color + '40' }]}>
                        <View style={[styles.pillDot, { backgroundColor: p.color }]} />
                        <Text style={[styles.pillText, { color: p.color }]}>{p.label}</Text>
                    </View>
                ))}
            </View>

            <View style={[styles.footerBanner, { backgroundColor: surfaceAlt }]}>
                <Ionicons name="notifications-outline" size={15} color="#FBBF24" />
                <Text style={[styles.footerText, { color: textSub }]}>
                    Mantén tus notificaciones activas para enterarte apenas salga disponible.
                </Text>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        borderRadius: 22,
        borderWidth: 1.2,
        padding: 16,
        gap: 11,
    },
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 1,
    },
    badgeText: {
        fontSize: 10.5,
        fontWeight: '900',
        letterSpacing: 0.7,
    },
    iconCircle: {
        width: 34,
        height: 34,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 16.5,
        fontWeight: '900',
        lineHeight: 22,
        letterSpacing: -0.2,
    },
    desc: {
        fontSize: 12.8,
        lineHeight: 18.5,
    },
    pillsWrap: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 7,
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
    footerBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 11,
        paddingVertical: 9,
        borderRadius: 12,
        marginTop: 2,
    },
    footerText: {
        flex: 1,
        fontSize: 11.5,
        fontWeight: '600',
        lineHeight: 16,
    },
});

export default FinanceComingSoonCard;
