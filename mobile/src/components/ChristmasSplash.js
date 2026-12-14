import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Dimensions, StatusBar, Animated, Easing, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

const SNOWFLAKES = Array.from({ length: 18 }, (_, i) => ({
    id: i,
    x: ((i * 53) % 100) / 100 * width,
    size: 6 + (i % 4) * 3,
    duration: 3600 + (i % 5) * 700,
    delay: (i % 6) * 280,
    drift: (i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 6),
}));

const SnowDot = ({ flake }) => {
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

    const translateY = fallAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, height + 20] });
    const translateX = fallAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [flake.x, flake.x + flake.drift, flake.x] });
    const opacity = fallAnim.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 0.55, 0.55, 0] });

    return (
        <Animated.View
            style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: flake.size,
                height: flake.size,
                borderRadius: flake.size / 2,
                backgroundColor: '#E2E8F0',
                opacity,
                transform: [{ translateX }, { translateY }],
            }}
        />
    );
};

const ChristmasSplash = ({ onFinish }) => {
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(0.92)).current;
    const progressAnim = useRef(new Animated.Value(0)).current;
    const [statusText, setStatusText] = useState('Sincronizando tasas en vivo');
    const finishedRef = useRef(false);

    const completeSplash = () => {
        if (finishedRef.current) return;
        finishedRef.current = true;
        onFinish?.();
    };

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
            Animated.spring(scaleAnim, { toValue: 1, friction: 8, tension: 60, useNativeDriver: true }),
        ]).start();

        Animated.timing(progressAnim, {
            toValue: 1,
            duration: 2100,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
        }).start();

        const t1 = setTimeout(() => setStatusText('¡Felices Fiestas!'), 1000);
        const t2 = setTimeout(() => completeSplash(), 2300);

        return () => {
            clearTimeout(t1);
            clearTimeout(t2);
            fadeAnim.stopAnimation();
            scaleAnim.stopAnimation();
            progressAnim.stopAnimation();
        };
    }, []);

    const barWidth = progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

    return (
        <View style={styles.container}>
            <StatusBar hidden />

            {/* Soft Frost & Winter Pine Ambient Glows */}
            <View style={[styles.orb, { top: -110, left: -70, backgroundColor: '#059669', opacity: 0.2 }]} />
            <View style={[styles.orb, { bottom: -110, right: -70, backgroundColor: '#38BDF8', opacity: 0.16 }]} />
            <View style={[styles.orb, { top: height * 0.35, right: -120, backgroundColor: '#E11D48', opacity: 0.1 }]} />

            {SNOWFLAKES.map(f => <SnowDot key={f.id} flake={f} />)}

            <Animated.View style={[styles.center, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
                <View style={styles.pill}>
                    <Text style={styles.pillText}>🎄 Navidad 2026</Text>
                </View>

                <View style={styles.logoCard}>
                    <Ionicons name="snow" size={38} color="#34D399" />
                </View>

                <Text style={styles.title}>La Tasa</Text>
                <Text style={styles.subtitle}>BCV · Euro · Binance P2P</Text>

                <View style={styles.glassNote}>
                    <Text style={styles.noteTitle}>Felices Fiestas, Venezuela</Text>
                    <Text style={styles.noteBody}>Tus tasas actualizadas al instante, con claridad y precisión.</Text>
                </View>

                <View style={styles.loaderWrap}>
                    <Text style={styles.status}>{statusText}</Text>
                    <View style={styles.track}>
                        <Animated.View style={[styles.fill, { width: barWidth }]} />
                    </View>
                </View>

                <TouchableOpacity onPress={completeSplash} style={styles.skipBtn}>
                    <Text style={styles.skipText}>Entrar</Text>
                </TouchableOpacity>
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#090B10',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
    },
    orb: {
        position: 'absolute',
        width: 300,
        height: 300,
        borderRadius: 150,
    },
    center: {
        width: '84%',
        maxWidth: 340,
        alignItems: 'center',
        zIndex: 10,
    },
    pill: {
        backgroundColor: 'rgba(52, 211, 153, 0.14)',
        borderWidth: 1,
        borderColor: 'rgba(52, 211, 153, 0.3)',
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 999,
        marginBottom: 24,
    },
    pillText: {
        color: '#6EE7B7',
        fontSize: 12,
        fontWeight: '700',
    },
    logoCard: {
        width: 84,
        height: 84,
        borderRadius: 28,
        backgroundColor: '#131722',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 18,
    },
    title: {
        fontSize: 34,
        fontWeight: '800',
        color: '#F8FAFC',
        letterSpacing: -0.8,
    },
    subtitle: {
        fontSize: 13,
        fontWeight: '600',
        color: '#8E99AD',
        marginTop: 4,
        marginBottom: 24,
    },
    glassNote: {
        width: '100%',
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.07)',
        borderRadius: 22,
        padding: 18,
        alignItems: 'center',
        marginBottom: 28,
    },
    noteTitle: {
        color: '#F8FAFC',
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 4,
    },
    noteBody: {
        color: '#8E99AD',
        fontSize: 12.5,
        textAlign: 'center',
        lineHeight: 18,
    },
    loaderWrap: {
        width: '100%',
        alignItems: 'center',
    },
    status: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '500',
        marginBottom: 10,
    },
    track: {
        width: '100%',
        height: 5,
        borderRadius: 999,
        backgroundColor: 'rgba(255,255,255,0.08)',
        overflow: 'hidden',
    },
    fill: {
        height: '100%',
        borderRadius: 999,
        backgroundColor: '#34D399',
    },
    skipBtn: {
        marginTop: 18,
        paddingHorizontal: 18,
        paddingVertical: 8,
    },
    skipText: {
        color: '#64748B',
        fontSize: 12.5,
        fontWeight: '600',
    },
});

export default ChristmasSplash;
