import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const TABS = [
    { key: 'market', label: 'Inicio', icon: 'home-outline', activeIcon: 'home' },
    { key: 'converter', label: 'Conversor', icon: 'swap-horizontal-outline', activeIcon: 'swap-horizontal' },
    { key: 'finance', label: 'Finanzas', icon: 'wallet-outline', activeIcon: 'wallet', featured: true },
    { key: 'charts', label: 'Gráficos', icon: 'analytics-outline', activeIcon: 'analytics' },
    { key: 'alerts', label: 'Alertas', icon: 'notifications-outline', activeIcon: 'notifications' },
];

const BottomNav = ({ activeTab, onSelectTab, activeColors, theme, alertsCount = 0, hasTriggeredTarget = false }) => {
    const accent = theme?.primary || '#38BDF8';
    const navBg = activeColors?.surface || '#131722';
    const border = activeColors?.border || 'rgba(255,255,255,0.09)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const muted = activeColors?.muted || '#64748B';

    // Animacion de destello continuo y respiracion suave para destacar Finanzas
    const gleamAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const gleamLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(gleamAnim, {
                    toValue: 1,
                    duration: 1400,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.delay(1400),
                Animated.timing(gleamAnim, {
                    toValue: 0,
                    duration: 0,
                    useNativeDriver: true,
                }),
            ])
        );

        const pulseLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 1000,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 0,
                    duration: 1000,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
            ])
        );

        gleamLoop.start();
        pulseLoop.start();

        return () => {
            gleamLoop.stop();
            pulseLoop.stop();
        };
    }, [gleamAnim, pulseAnim]);

    const gleamTranslateX = gleamAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [-75, 95],
    });
    const sparkleOpacity = pulseAnim.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [0.35, 1, 0.35],
    });
    const iconScale = pulseAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.09],
    });

    return (
        <View style={styles.topContainer}>
            <View style={[styles.pillBar, { backgroundColor: navBg, borderColor: border }]}>
                {TABS.map(tab => {
                    const isActive = activeTab === tab.key;
                    const showBadge = tab.key === 'alerts' && (alertsCount > 0 || hasTriggeredTarget);

                    if (tab.featured) {
                        const finHighlight = '#FACC15';
                        return (
                            <TouchableOpacity
                                key={tab.key}
                                activeOpacity={0.82}
                                onPress={() => onSelectTab(tab.key)}
                                style={[
                                    styles.featuredItem,
                                    {
                                        backgroundColor: isActive ? finHighlight + '2E' : finHighlight + '18',
                                        borderColor: isActive ? finHighlight : finHighlight + '66',
                                        shadowColor: finHighlight,
                                    },
                                ]}
                            >
                                {/* Haz de luz (destello) recorriendo el botón de Finanzas */}
                                <Animated.View
                                    pointerEvents="none"
                                    style={[
                                        styles.gleamStrip,
                                        {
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

                                <Animated.View style={{ transform: [{ scale: iconScale }] }}>
                                    <Ionicons
                                        name={isActive ? tab.activeIcon : tab.icon}
                                        size={24}
                                        color={finHighlight}
                                    />
                                </Animated.View>
                                <Text
                                    numberOfLines={1}
                                    adjustsFontSizeToFit
                                    minimumFontScale={0.82}
                                    style={[
                                        styles.featuredLabel,
                                        { color: isActive ? '#FEF08A' : finHighlight },
                                    ]}
                                >
                                    {tab.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    }

                    return (
                        <TouchableOpacity
                            key={tab.key}
                            activeOpacity={0.75}
                            onPress={() => onSelectTab(tab.key)}
                            style={[
                                styles.tabItem,
                                isActive && { backgroundColor: accent + '1C' }
                            ]}
                        >
                            <View style={{ position: 'relative' }}>
                                <Ionicons
                                    name={isActive ? tab.activeIcon : tab.icon}
                                    size={18}
                                    color={isActive ? accent : muted}
                                />
                                {showBadge && (
                                    <View style={[
                                        styles.dot,
                                        { backgroundColor: hasTriggeredTarget ? '#EF4444' : '#22C55E' }
                                    ]} />
                                )}
                            </View>
                            <Text
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.78}
                                style={[
                                    styles.label,
                                    { color: isActive ? textMain : muted, fontWeight: isActive ? '700' : '500' }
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
        paddingHorizontal: 12,
        paddingTop: 4,
        paddingBottom: 6,
        alignItems: 'center',
        zIndex: 20,
    },
    pillBar: {
        width: '100%',
        maxWidth: 460,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 5,
        paddingVertical: 5,
        borderRadius: 22,
        borderWidth: 1,
        gap: 3,
    },
    tabItem: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 7,
        paddingHorizontal: 2,
        borderRadius: 16,
    },
    featuredItem: {
        flex: 1.32,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        paddingHorizontal: 4,
        marginVertical: -2,
        borderRadius: 18,
        borderWidth: 1.2,
        overflow: 'hidden',
        position: 'relative',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.45,
        shadowRadius: 10,
        elevation: 6,
    },
    gleamStrip: {
        position: 'absolute',
        top: -12,
        bottom: -12,
        width: 22,
        backgroundColor: 'rgba(255, 255, 255, 0.28)',
    },
    sparkleBadge: {
        position: 'absolute',
        top: 2,
        right: 5,
        fontSize: 10,
    },
    label: {
        fontSize: 9.8,
        marginTop: 2,
    },
    featuredLabel: {
        fontSize: 10.8,
        fontWeight: '900',
        marginTop: 1,
        letterSpacing: 0.2,
    },
    dot: {
        position: 'absolute',
        top: -2,
        right: -4,
        width: 7,
        height: 7,
        borderRadius: 3.5,
    },
});

export default BottomNav;
