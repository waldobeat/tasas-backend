import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, Easing } from 'react-native';

const Block = ({ style, color, pulse }) => (
    <Animated.View style={[{ backgroundColor: color, opacity: pulse, borderRadius: 12 }, style]} />
);

/**
 * Esqueleto de carga profesional mientras llegan las tasas.
 */
const MarketSkeleton = ({ activeColors }) => {
    const pulse = useRef(new Animated.Value(0.45)).current;
    const surface = activeColors?.surface || '#131722';
    const block = activeColors?.surfaceAlt || '#1B2030';
    const border = activeColors?.border || 'rgba(255,255,255,0.07)';

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(pulse, { toValue: 0.45, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [pulse]);

    return (
        <View style={styles.container}>
            <View style={[styles.card, { backgroundColor: surface, borderColor: border, height: 190 }]}>
                <View style={styles.row}>
                    <Block color={block} pulse={pulse} style={{ width: 36, height: 36, borderRadius: 12 }} />
                    <View style={{ gap: 6 }}>
                        <Block color={block} pulse={pulse} style={{ width: 110, height: 12 }} />
                        <Block color={block} pulse={pulse} style={{ width: 150, height: 10 }} />
                    </View>
                </View>
                <Block color={block} pulse={pulse} style={{ width: '62%', height: 38, marginTop: 18 }} />
                <View style={[styles.row, { marginTop: 18 }]}>
                    <Block color={block} pulse={pulse} style={{ flex: 1, height: 40, borderRadius: 999 }} />
                    <Block color={block} pulse={pulse} style={{ width: 110, height: 40, borderRadius: 999 }} />
                </View>
            </View>

            <View style={styles.row}>
                {[0, 1].map(i => (
                    <View key={i} style={[styles.card, { flex: 1, backgroundColor: surface, borderColor: border, height: 150 }]}>
                        <Block color={block} pulse={pulse} style={{ width: 32, height: 32, borderRadius: 10 }} />
                        <Block color={block} pulse={pulse} style={{ width: '55%', height: 10, marginTop: 14 }} />
                        <Block color={block} pulse={pulse} style={{ width: '80%', height: 24, marginTop: 10 }} />
                        <Block color={block} pulse={pulse} style={{ width: '100%', height: 26, marginTop: 14 }} />
                    </View>
                ))}
            </View>

            <View style={[styles.card, { backgroundColor: surface, borderColor: border, height: 96 }]}>
                <Block color={block} pulse={pulse} style={{ width: '45%', height: 14 }} />
                <Block color={block} pulse={pulse} style={{ width: '100%', height: 8, marginTop: 16, borderRadius: 999 }} />
                <Block color={block} pulse={pulse} style={{ width: '70%', height: 10, marginTop: 14 }} />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { gap: 14 },
    card: { borderRadius: 24, borderWidth: 1, padding: 16 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});

export default MarketSkeleton;
