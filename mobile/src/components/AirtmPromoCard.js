import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Text as SvgText } from 'react-native-svg';

export const AIRTM_INVITE_URL = 'https://app.airtm-2.com/ivt/coinomatick';

const AirtmWordmark = ({ color = '#F8FAFC' }) => (
    <Svg width={96} height={24} viewBox="0 0 110 26">
        {/* Stylized Airtm "A" mark matching brand geometry */}
        <Path
            d="M3 22 L12.5 4 L22 22 M7 16 L17.5 11.5"
            stroke={color}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
        />
        <SvgText
            x="27"
            y="21"
            fill={color}
            fontSize="20"
            fontWeight="800"
            letterSpacing="1"
        >
            IRTM
        </SvgText>
    </Svg>
);

const AirtmPromoCard = ({ activeColors, compact = false }) => {
    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const isDark = activeColors?.isDark !== false;

    const handleOpenAirtm = () => {
        Linking.openURL(AIRTM_INVITE_URL).catch(err => console.log('Error opening Airtm:', err));
    };

    return (
        <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
            <View style={styles.topRow}>
                <View style={[styles.logoPill, { backgroundColor: isDark ? '#FFFFFF' : '#0F172A' }]}>
                    <AirtmWordmark color={isDark ? '#0F172A' : '#FFFFFF'} />
                </View>

                <View style={styles.partnerBadge}>
                    <Ionicons name="gift-outline" size={12} color="#34D399" />
                    <Text style={styles.partnerBadgeText}>Bono de bienvenida</Text>
                </View>
            </View>

            <Text style={[styles.headline, { color: textMain }]}>
                Intercambia dólares digitales, ahorra y gana con Airtm
            </Text>

            {!compact && (
                <Text style={[styles.body, { color: textSub }]}>
                    Regístrate gratis con nuestra invitación, mueve tu dinero entre bancos de Venezuela, Binance, Zinli o PayPal y obtén recompensas por tus primeras operaciones.
                </Text>
            )}

            <View style={styles.perksRow}>
                <View style={[styles.perkPill, { backgroundColor: surfaceAlt }]}>
                    <Ionicons name="swap-horizontal" size={13} color="#38BDF8" />
                    <Text style={[styles.perkText, { color: textMain }]}>P2P rápido</Text>
                </View>
                <View style={[styles.perkPill, { backgroundColor: surfaceAlt }]}>
                    <Ionicons name="cash-outline" size={13} color="#34D399" />
                    <Text style={[styles.perkText, { color: textMain }]}>Gana bonos</Text>
                </View>
                <View style={[styles.perkPill, { backgroundColor: surfaceAlt }]}>
                    <Ionicons name="shield-checkmark-outline" size={13} color="#A78BFA" />
                    <Text style={[styles.perkText, { color: textMain }]}>Cuenta en USD</Text>
                </View>
            </View>

            <TouchableOpacity onPress={handleOpenAirtm} activeOpacity={0.85} style={styles.ctaBtn}>
                <Text style={styles.ctaText}>Registrarme y ganar en Airtm</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        borderRadius: 24,
        borderWidth: 1,
        padding: 18,
        gap: 12,
    },
    topRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
    },
    logoPill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    partnerBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: 'rgba(52, 211, 153, 0.14)',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
    },
    partnerBadgeText: {
        color: '#34D399',
        fontSize: 11,
        fontWeight: '700',
    },
    headline: {
        fontSize: 16,
        fontWeight: '800',
        lineHeight: 21,
    },
    body: {
        fontSize: 12.5,
        lineHeight: 18,
    },
    perksRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    perkPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 10,
    },
    perkText: {
        fontSize: 11.5,
        fontWeight: '600',
    },
    ctaBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: '#2563EB',
        paddingVertical: 13,
        borderRadius: 16,
        marginTop: 2,
    },
    ctaText: {
        color: '#FFFFFF',
        fontSize: 13.5,
        fontWeight: '800',
    },
});

export default AirtmPromoCard;
