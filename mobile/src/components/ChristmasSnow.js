import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, Dimensions, Easing } from 'react-native';

const { width, height } = Dimensions.get('window');

const VARIANTS = {
    classic: ['❄️', '❄️', '✨', '🎄', '❄️', '⭐'],
    gold: ['❄️', '✨', '⭐', '❄️', '🌟', '✨'],
};

const COUNT = 16;

const SnowFlake = ({ delay, duration, startX, drift, flakeScale, symbol }) => {
    const anim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        let mounted = true;
        const run = () => {
            if (!mounted) return;
            anim.setValue(0);
            Animated.sequence([
                Animated.delay(delay),
                Animated.timing(anim, {
                    toValue: 1,
                    duration,
                    easing: Easing.linear,
                    useNativeDriver: true,
                }),
            ]).start(({ finished }) => {
                if (finished && mounted) run();
            });
        };
        run();
        return () => {
            mounted = false;
            anim.stopAnimation();
        };
    }, [anim, delay, duration]);

    const translateY = anim.interpolate({
        inputRange: [0, 1],
        outputRange: [-40, height + 40],
    });

    const translateX = anim.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [startX, startX + drift, startX - drift * 0.6],
    });

    const opacity = anim.interpolate({
        inputRange: [0, 0.15, 0.8, 1],
        outputRange: [0, 0.72, 0.65, 0],
    });

    return (
        <Animated.Text
            style={[
                styles.flake,
                {
                    transform: [{ translateY }, { translateX }, { scale: flakeScale }],
                    opacity,
                },
            ]}
        >
            {symbol}
        </Animated.Text>
    );
};

const ChristmasSnow = ({ variant = 'classic' }) => {
    const symbols = VARIANTS[variant] || VARIANTS.classic;
    const flakes = useRef(
        Array.from({ length: COUNT }).map((_, i) => ({
            id: i,
            delay: Math.random() * 4500,
            duration: 5500 + Math.random() * 4500,
            startX: Math.random() * width,
            drift: (Math.random() - 0.5) * 44,
            flakeScale: 0.65 + Math.random() * 0.6,
            symbolIndex: i % symbols.length,
        }))
    ).current;

    return (
        <View style={styles.container} pointerEvents="none">
            {flakes.map((f) => (
                <SnowFlake
                    key={`${variant}-${f.id}`}
                    delay={f.delay}
                    duration={f.duration}
                    startX={f.startX}
                    drift={f.drift}
                    flakeScale={f.flakeScale}
                    symbol={symbols[f.symbolIndex]}
                />
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999,
        elevation: 999,
    },
    flake: {
        position: 'absolute',
        top: 0,
        fontSize: 16,
    },
});

export default ChristmasSnow;
