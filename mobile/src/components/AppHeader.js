import React, { useEffect, useRef } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Animated, Easing } from 'react-native';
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

    // Movimiento llamativo continuo en la burbuja de Manguanguas (anillo pulsante + rebote + balanceo)
    const ringAnim = useRef(new Animated.Value(0)).current;
    const bounceAnim = useRef(new Animated.Value(0)).current;
    const wiggleAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const ringLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(ringAnim, {
                    toValue: 1,
                    duration: 1500,
                    easing: Easing.out(Easing.quad),
                    useNativeDriver: true,
                }),
                Animated.timing(ringAnim, {
                    toValue: 0,
                    duration: 0,
                    useNativeDriver: true,
                }),
                Animated.delay(400),
            ])
        );

        const bounceLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(bounceAnim, {
                    toValue: 1,
                    duration: 700,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
                Animated.timing(bounceAnim, {
                    toValue: 0,
                    duration: 700,
                    easing: Easing.inOut(Easing.sin),
                    useNativeDriver: true,
                }),
            ])
        );

        const wiggleLoop = Animated.loop(
            Animated.sequence([
                Animated.delay(1000),
                Animated.timing(wiggleAnim, { toValue: 1, duration: 110, useNativeDriver: true }),
                Animated.timing(wiggleAnim, { toValue: -1, duration: 110, useNativeDriver: true }),
                Animated.timing(wiggleAnim, { toValue: 0.7, duration: 100, useNativeDriver: true }),
                Animated.timing(wiggleAnim, { toValue: -0.7, duration: 100, useNativeDriver: true }),
                Animated.timing(wiggleAnim, { toValue: 0, duration: 100, useNativeDriver: true }),
                Animated.delay(1400),
            ])
        );

        ringLoop.start();
        bounceLoop.start();
        wiggleLoop.start();

        return () => {
            ringLoop.stop();
            bounceLoop.stop();
            wiggleLoop.stop();
        };
    }, [ringAnim, bounceAnim, wiggleAnim]);

    const ringScale = ringAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.48],
    });
    const ringOpacity = ringAnim.interpolate({
        inputRange: [0, 0.2, 1],
        outputRange: [0.65, 0.5, 0],
    });
    const floatY = bounceAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, -3.5],
    });
    const avatarScale = bounceAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.07],
    });
    const avatarRotate = wiggleAnim.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: ['-11deg', '0deg', '11deg'],
    });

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
                <View style={styles.manguanguaWrap}>
                    {/* Anillo luminoso expansivo */}
                    <Animated.View
                        pointerEvents="none"
                        style={[
                            styles.pulseRing,
                            {
                                borderColor: accent,
                                opacity: ringOpacity,
                                transform: [{ scale: ringScale }],
                            },
                        ]}
                    />

                    <Animated.View
                        style={{
                            transform: [
                                { translateY: floatY },
                                { rotate: avatarRotate },
                                { scale: avatarScale },
                            ],
                        }}
                    >
                        <TouchableOpacity
                            activeOpacity={0.82}
                            onPress={onOpenManguangua}
                            accessibilityLabel="Abrir Manguanguas IA"
                            style={[
                                styles.manguanguaBtn,
                                {
                                    backgroundColor: surface,
                                    borderColor: accent,
                                    shadowColor: accent,
                                },
                            ]}
                        >
                            <Image source={MANGUANGUA_AVATAR} style={styles.manguanguaImg} />
                            <View style={[styles.onlineDot, { borderColor: surface }]} />
                            <Text style={styles.sparkleTiny}>✨</Text>
                        </TouchableOpacity>
                    </Animated.View>
                </View>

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
        gap: 10,
    },
    manguanguaWrap: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    pulseRing: {
        position: 'absolute',
        width: 42,
        height: 42,
        borderRadius: 21,
        borderWidth: 2,
    },
    manguanguaBtn: {
        width: 42,
        height: 42,
        borderRadius: 21,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.55,
        shadowRadius: 8,
        elevation: 6,
    },
    manguanguaImg: {
        width: 37,
        height: 37,
        borderRadius: 18.5,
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
    sparkleTiny: {
        position: 'absolute',
        top: -5,
        left: -4,
        fontSize: 11,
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
