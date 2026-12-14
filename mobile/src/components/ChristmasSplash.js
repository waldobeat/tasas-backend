import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, StatusBar, Animated, Easing, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

const SNOWFLAKES = Array.from({ length: 24 }, (_, i) => ({
    id: i,
    x: ((i * 47) % 100) / 100 * width,
    size: 8 + (i % 4) * 4,
    duration: 3200 + (i % 5) * 750,
    delay: (i % 6) * 320,
    drift: (i % 2 === 0 ? 1 : -1) * (14 + (i % 3) * 8),
    glyph: i % 3 === 0 ? '❄' : i % 3 === 1 ? '✦' : '•',
}));

const TWINKLES = [
    { top: height * 0.10, left: width * 0.14, color: '#FBBF24', size: 12, delay: 0 },
    { top: height * 0.14, right: width * 0.16, color: '#F87171', size: 10, delay: 250 },
    { top: height * 0.21, left: width * 0.24, color: '#34D399', size: 9, delay: 500 },
    { top: height * 0.18, right: width * 0.26, color: '#FBBF24', size: 11, delay: 180 },
    { top: height * 0.27, left: width * 0.10, color: '#FBBF24', size: 8, delay: 420 },
    { top: height * 0.25, right: width * 0.10, color: '#34D399', size: 10, delay: 320 },
];

const SnowParticle = ({ flake }) => {
    const fallAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.delay(flake.delay),
                Animated.timing(fallAnim, {
                    toValue: 1,
                    duration: flake.duration,
                    easing: Easing.linear,
                    useNativeDriver: true,
                }),
            ])
        );
        loop.start();
        return () => {
            loop.stop();
            fallAnim.stopAnimation();
        };
    }, [fallAnim, flake.delay, flake.duration]);

    const translateY = fallAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [-30, height + 30],
    });

    const translateX = fallAnim.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [flake.x, flake.x + flake.drift, flake.x],
    });

    const opacity = fallAnim.interpolate({
        inputRange: [0, 0.15, 0.85, 1],
        outputRange: [0, 0.85, 0.85, 0],
    });

    return (
        <Animated.Text
            style={{
                position: 'absolute',
                top: 0,
                left: 0,
                fontSize: flake.size,
                color: flake.glyph === '✦' ? '#FDE68A' : '#E2E8F0',
                opacity,
                transform: [{ translateX }, { translateY }],
            }}
        >
            {flake.glyph}
        </Animated.Text>
    );
};

const TwinkleStar = ({ star }) => {
    const anim = useRef(new Animated.Value(0.25)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.delay(star.delay),
                Animated.timing(anim, { toValue: 1, duration: 750, useNativeDriver: true }),
                Animated.timing(anim, { toValue: 0.25, duration: 750, useNativeDriver: true }),
            ])
        );
        loop.start();
        return () => {
            loop.stop();
            anim.stopAnimation();
        };
    }, [anim, star.delay]);

    return (
        <Animated.Text
            style={{
                position: 'absolute',
                top: star.top,
                left: star.left,
                right: star.right,
                fontSize: star.size,
                color: star.color,
                opacity: anim,
                transform: [{ scale: anim.interpolate({ inputRange: [0.25, 1], outputRange: [0.75, 1.2] }) }],
            }}
        >
            ✦
        </Animated.Text>
    );
};

const ChristmasSplash = ({ onFinish }) => {
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const emblemScale = useRef(new Animated.Value(0.75)).current;
    const haloPulse = useRef(new Animated.Value(1)).current;
    const bellSwing = useRef(new Animated.Value(0)).current;
    const progressAnim = useRef(new Animated.Value(0)).current;

    const [statusText, setStatusText] = useState('Encendiendo luces navideñas...');
    const [percent, setPercent] = useState(0);
    const finishedRef = useRef(false);

    const completeSplash = () => {
        if (finishedRef.current) return;
        finishedRef.current = true;
        onFinish?.();
    };

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 550, useNativeDriver: true }),
            Animated.spring(emblemScale, { toValue: 1, friction: 6, tension: 65, useNativeDriver: true }),
        ]).start();

        const pulseLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(haloPulse, { toValue: 1.12, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(haloPulse, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
            ])
        );
        pulseLoop.start();

        const swingLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(bellSwing, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(bellSwing, { toValue: -1, duration: 600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(bellSwing, { toValue: 0, duration: 500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
            ])
        );
        swingLoop.start();

        Animated.timing(progressAnim, {
            toValue: 1,
            duration: 2800,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
        }).start();

        const listenerId = progressAnim.addListener(({ value }) => {
            setPercent(Math.round(value * 100));
        });

        const t1 = setTimeout(() => setStatusText('Sincronizando tasas BCV y Binance...'), 900);
        const t2 = setTimeout(() => setStatusText('¡Felices Fiestas, Venezuela!'), 1900);
        const t3 = setTimeout(() => completeSplash(), 3000);

        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
            clearTimeout(t3);
            progressAnim.removeListener(listenerId);
            pulseLoop.stop();
            swingLoop.stop();
            fadeAnim.stopAnimation();
            emblemScale.stopAnimation();
            haloPulse.stopAnimation();
            bellSwing.stopAnimation();
            progressAnim.stopAnimation();
        };
    }, []);

    const barWidth = progressAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0%', '100%'],
    });

    const emblemRotate = bellSwing.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: ['-6deg', '0deg', '6deg'],
    });

    return (
        <View style={styles.container}>
            <StatusBar hidden />

            {/* Ambient Christmas Aurora */}
            <View style={[styles.glowOrb, { top: -80, left: -70, backgroundColor: '#DC2626', opacity: 0.22 }]} />
            <View style={[styles.glowOrb, { top: height * 0.28, right: -90, backgroundColor: '#059669', opacity: 0.20 }]} />
            <View style={[styles.glowOrb, { bottom: -90, left: width * 0.15, backgroundColor: '#F59E0B', opacity: 0.14 }]} />

            {/* Twinkling Stars & Snow */}
            {TWINKLES.map((star, idx) => (
                <TwinkleStar key={idx} star={star} />
            ))}
            {SNOWFLAKES.map((flake) => (
                <SnowParticle key={flake.id} flake={flake} />
            ))}

            {/* Center Content */}
            <Animated.View style={[styles.centerContent, { opacity: fadeAnim, transform: [{ scale: emblemScale }] }]}>
                <View style={styles.seasonBadge}>
                    <Text style={styles.seasonBadgeText}>✨ EDICIÓN NAVIDAD 2026 ✨</Text>
                </View>

                <View style={styles.emblemWrapper}>
                    <Animated.View style={[styles.outerHalo, { transform: [{ scale: haloPulse }] }]} />
                    <Animated.View style={[styles.ornamentCap]} />
                    <Animated.View style={[styles.ornamentBall, { transform: [{ rotate: emblemRotate }] }]}>
                        <Ionicons name="snow" size={44} color="#FDE68A" />
                        <View style={styles.miniSparkle}>
                            <Ionicons name="sparkles" size={18} color="#34D399" />
                        </View>
                    </Animated.View>
                </View>

                <Text style={styles.brandTitle}>LA TASA</Text>
                <Text style={styles.brandSubtitle}>Dólar BCV • Euro • Binance P2P</Text>

                <View style={styles.greetingCard}>
                    <Text style={styles.greetingTitle}>🎄 ¡Feliz Navidad!</Text>
                    <Text style={styles.greetingBody}>
                        Que estas fiestas traigan prosperidad, paz y buenas cuentas.
                    </Text>
                </View>

                <View style={styles.progressSection}>
                    <Text style={styles.statusText}>{statusText}</Text>
                    <View style={styles.progressTrack}>
                        <Animated.View style={[styles.progressFill, { width: barWidth }]} />
                    </View>
                    <Text style={styles.percentText}>{percent}%</Text>
                </View>

                <TouchableOpacity onPress={completeSplash} style={styles.skipBtn}>
                    <Text style={styles.skipText}>Entrar ahora →</Text>
                </TouchableOpacity>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#060D17',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
    glowOrb: {
        position: 'absolute',
        width: 280,
        height: 280,
        borderRadius: 140,
    },
    centerContent: {
        width: '86%',
        maxWidth: 360,
        alignItems: 'center',
        zIndex: 10,
    },
    seasonBadge: {
        backgroundColor: 'rgba(251, 191, 36, 0.14)',
        borderColor: 'rgba(251, 191, 36, 0.45)',
        borderWidth: 1,
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 999,
        marginBottom: 22,
    },
    seasonBadgeText: {
        color: '#FDE68A',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.5,
    },
    emblemWrapper: {
        width: 130,
        height: 130,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 18,
    },
    outerHalo: {
        position: 'absolute',
        width: 122,
        height: 122,
        borderRadius: 61,
        backgroundColor: 'rgba(220, 38, 38, 0.16)',
        borderWidth: 1,
        borderColor: 'rgba(251, 191, 36, 0.35)',
    },
    ornamentCap: {
        position: 'absolute',
        top: 6,
        width: 22,
        height: 12,
        borderRadius: 4,
        backgroundColor: '#F59E0B',
    },
    ornamentBall: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: '#991B1B',
        borderWidth: 2,
        borderColor: '#FBBF24',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#FBBF24',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.45,
        shadowRadius: 16,
        elevation: 10,
    },
    miniSparkle: {
        position: 'absolute',
        bottom: 10,
        right: 12,
    },
    brandTitle: {
        fontSize: 36,
        fontWeight: '900',
        color: '#FFFFFF',
        letterSpacing: 1,
    },
    brandSubtitle: {
        fontSize: 12,
        fontWeight: '700',
        color: '#34D399',
        letterSpacing: 1.4,
        textTransform: 'uppercase',
        marginTop: 4,
        marginBottom: 20,
    },
    greetingCard: {
        width: '100%',
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        borderWidth: 1,
        borderColor: 'rgba(52, 211, 153, 0.3)',
        borderRadius: 18,
        paddingVertical: 14,
        paddingHorizontal: 18,
        marginBottom: 24,
        alignItems: 'center',
    },
    greetingTitle: {
        color: '#FDE68A',
        fontSize: 16,
        fontWeight: '800',
        marginBottom: 4,
    },
    greetingBody: {
        color: '#CBD5E1',
        fontSize: 13,
        textAlign: 'center',
        lineHeight: 18,
    },
    progressSection: {
        width: '100%',
        alignItems: 'center',
    },
    statusText: {
        color: '#E2E8F0',
        fontSize: 13,
        fontWeight: '600',
        marginBottom: 10,
    },
    progressTrack: {
        width: '100%',
        height: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 999,
        backgroundColor: '#10B981',
    },
    percentText: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '700',
        marginTop: 8,
    },
    skipBtn: {
        marginTop: 18,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: 'rgba(255, 255, 255, 0.06)',
    },
    skipText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '700',
    },
});

export default ChristmasSplash;
