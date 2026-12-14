import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// 4 pestañas limpias debajo de "Buenas tardes" (Alertas queda en la campana de arriba)
const TABS = [
    { key: 'market', label: 'Inicio', icon: 'home-outline', activeIcon: 'home' },
    { key: 'converter', label: 'Conversor', icon: 'swap-horizontal-outline', activeIcon: 'swap-horizontal' },
    { key: 'finance', label: 'Finanzas', icon: 'wallet-outline', activeIcon: 'wallet', featured: true },
    { key: 'charts', label: 'Gráficos', icon: 'analytics-outline', activeIcon: 'analytics' },
];

const BottomNav = ({ activeTab, onSelectTab, activeColors, theme }) => {
    const accent = theme?.primary || '#38BDF8';
    const navBg = activeColors?.surface || '#131722';
    const border = activeColors?.border || 'rgba(255,255,255,0.09)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const muted = activeColors?.muted || '#8E99AD';

    // Movimiento llamativo a la vista para el botón de Finanzas:
    // rebote suave + balanceo del ícono + destello de luz diagonal
    const gleamAnim = useRef(new Animated.Value(0)).current;
    const bounceAnim = useRef(new Animated.Value(0)).current;
    const wiggleAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const gleamLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(gleamAnim, {
                    toValue: 1,
                    duration: 1150,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.delay(950),
                Animated.timing(gleamAnim, {
                    toValue: 0,
                    duration: 0,
                    useNativeDriver: true,
                }),
            ])
        );

        const bounceLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(bounceAnim, {
                    toValue: 1,
                    duration: 650,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(bounceAnim, {
                    toValue: 0,
                    duration: 650,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
            ])
        );

        const wiggleLoop = Animated.loop(
            Animated.sequence([
                Animated.delay(900),
                Animated.timing(wiggleAnim, { toValue: 1, duration: 110, useNativeDriver: true }),
                Animated.timing(wiggleAnim, { toValue: -1, duration: 110, useNativeDriver: true }),
                Animated.timing(wiggleAnim, { toValue: 0.7, duration: 100, useNativeDriver: true }),
                Animated.timing(wiggleAnim, { toValue: -0.7, duration: 100, useNativeDriver: true }),
                Animated.timing(wiggleAnim, { toValue: 0, duration: 100, useNativeDriver: true }),
                Animated.delay(1100),
            ])
        );

        gleamLoop.start();
        bounceLoop.start();
        wiggleLoop.start();

        return () => {
            gleamLoop.stop();
            bounceLoop.stop();
            wiggleLoop.stop();
        };
    }, [gleamAnim, bounceAnim, wiggleAnim]);

    const gleamTranslateX = gleamAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [-85, 115],
    });
    const floatY = bounceAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -3.5],
    });
    const sparkleOpacity = bounceAnim.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [0.35, 1, 0.35],
    });
    const iconRotate = wiggleAnim.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: ['-12deg', '0deg', '12deg'],
    });
    const iconScale = bounceAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.1],
    });

    return (
        <View style={styles.topContainer}>
            <View style={[styles.pillBar, { backgroundColor: navBg, borderColor: border }]}>
                {TABS.map(tab => {
                    const isActive = activeTab === tab.key;

                    if (tab.featured) {
                        const finGold = '#FACC15';
                        return (
                            <Animated.View
                                key={tab.key}
                                style={[
                                    styles.featuredWrap,
                                    { transform: [{ translateY: floatY }] },
                                ]}
                            >
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => onSelectTab(tab.key)}
                                    style={[
                                        styles.featuredItem,
                                        {
                                            backgroundColor: isActive ? '#FACC15' : 'rgba(250, 204, 21, 0.20)',
                                            borderColor: finGold,
                                            shadowColor: finGold,
                                        },
                                    ]}
                                >
                                    {/* Destello diagonal continuo */}
                                    <Animated.View
                                        pointerEvents="none"
                                        style={[
                                            styles.gleamStrip,
                                            {
                                                backgroundColor: isActive
                                                    ? 'rgba(255, 255, 255, 0.45)'
                                                    : 'rgba(255, 255, 255, 0.30)',
                                                transform: [
                                                    { translateX: gleamTranslateX },
                                                    { rotate: '22deg' },
                                                ],
                                            },
                                        ]}
                                    />

                                    <Animated.Text
                                        pointerEvents="none"
                                        style={[styles.sparkleBadge, { opacity: sparkleOpacity }]}
                                    >
                                        ✨
                                    </Animated.Text>

                                    <Animated.View
                                        style={{
                                            transform: [{ rotate: iconRotate }, { scale: iconScale }],
                                        }}
                                    >
                                        <Ionicons
                                            name={isActive ? tab.activeIcon : tab.icon}
                                            size={24}
                                            color={isActive ? '#090B10' : finGold}
                                        />
                                    </Animated.View>
                                    <Text
                                        numberOfLines={1}
                                        style={[
                                            styles.featuredLabel,
                                            { color: isActive ? '#090B10' : '#FEF08A' },
                                        ]}
                                    >
                                        {tab.label}
                                    </Text>
                                </TouchableOpacity>
                            </Animated.View>
                        );
                    }

                    return (
                        <TouchableOpacity
                            key={tab.key}
                            activeOpacity={0.75}
                            onPress={() => onSelectTab(tab.key)}
                            style={[
                                styles.tabItem,
                                isActive && { backgroundColor: accent + '20' },
                            ]}
                        >
                            <Ionicons
                                name={isActive ? tab.activeIcon : tab.icon}
                                size={19}
                                color={isActive ? accent : muted}
                            />
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.label,
                                    { color: isActive ? textMain : muted, fontWeight: isActive ? '700' : '600' },
                                ]}
                            >
                                {tab.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    topContainer: {
        paddingHorizontal: 14,
        paddingTop: 2,
        paddingBottom: 8,
        alignItems: 'center',
        zIndex: 20,
    },
    pillBar: {
        width: '100%',
        maxWidth: 460,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 6,
        paddingVertical: 6,
        borderRadius: 22,
        borderWidth: 1,
        gap: 5,
    },
    tabItem: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        paddingHorizontal: 4,
        borderRadius: 16,
    },
    featuredWrap: {
        flex: 1.24,
    },
    featuredItem: {
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 9,
        paddingHorizontal: 6,
        borderRadius: 17,
        borderWidth: 1.4,
        overflow: 'hidden',
        position: 'relative',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.45,
        shadowRadius: 10,
        elevation: 8,
    },
    gleamStrip: {
        position: 'absolute',
        top: -14,
        bottom: -14,
        width: 24,
    },
    sparkleBadge: {
        position: 'absolute',
        top: 2,
        right: 6,
        fontSize: 10.5,
    },
    label: {
        fontSize: 11,
        marginTop: 3,
    },
    featuredLabel: {
        fontSize: 11.5,
        fontWeight: '900',
        marginTop: 2,
        letterSpacing: 0.2,
    },
});

export default BottomNav;
