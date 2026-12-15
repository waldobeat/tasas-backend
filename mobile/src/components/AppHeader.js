import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BrandLogo from './BrandLogo';

const MANGUANGUA_AVATAR = require('../../assets/manguangua-avatar.png');

const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
};

const AppHeader = ({
    lastUpdated,
    activeColors,
    setMenuVisible,
    onOpenManguangua,
    theme
}) => {
    const accent = theme?.primary || '#4F8CFF';
    const surface = activeColors?.surface || '#161B26';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#9CA7BA';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';

    return (
        <View style={styles.header}>
            <View style={styles.leftCol}>
                <View style={styles.brandRow}>
                    <BrandLogo size={30} radius={10} glowColor={accent} />
                    <Text
                        style={[styles.brandName, { color: textMain }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                    >
                        La Tasa - Venezuela
                    </Text>
                </View>

                <Text style={[styles.greetingText, { color: textSub }]}>
                    {getGreeting()}{lastUpdated ? ` · Act. ${lastUpdated}` : ''}
                </Text>
            </View>

            <View style={styles.actions}>
                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={onOpenManguangua}
                    accessibilityLabel="Abrir Manguanguas IA"
                    style={[styles.manguanguaBtn, { backgroundColor: surface, borderColor: accent }]}
                >
                    <Image source={MANGUANGUA_AVATAR} style={styles.manguanguaImg} />
                    <View style={[styles.onlineDot, { borderColor: surface }]} />
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={setMenuVisible}
                    accessibilityLabel="Configuración"
                    style={[styles.circleBtn, { backgroundColor: surface, borderColor: border }]}
                >
                    <Ionicons name="settings-outline" size={20} color={textMain} />
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 10,
        gap: 10,
    },
    leftCol: {
        flex: 1,
        minWidth: 0,
        gap: 3,
    },
    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    brandName: {
        flex: 1,
        fontSize: 18.5,
        fontWeight: '800',
        letterSpacing: -0.4,
    },
    greetingText: {
        fontSize: 12,
        fontWeight: '500',
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    manguanguaBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1.8,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    manguanguaImg: {
        width: 36,
        height: 36,
        borderRadius: 18,
    },
    onlineDot: {
        position: 'absolute',
        bottom: -1,
        right: -1,
        width: 11,
        height: 11,
        borderRadius: 5.5,
        backgroundColor: '#22C55E',
        borderWidth: 2,
    },
    circleBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default AppHeader;
