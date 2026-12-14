import React from 'react';
import { View, Image, StyleSheet } from 'react-native';

const LOGO = require('../../assets/icon.png');

/**
 * Logo oficial de La Tasa (mismo arte del icono de la app).
 */
const BrandLogo = ({ size = 32, radius, glowColor, style }) => {
    const r = radius ?? Math.round(size * 0.28);
    return (
        <View
            style={[
                styles.wrap,
                {
                    width: size,
                    height: size,
                    borderRadius: r,
                    shadowColor: glowColor || '#38BDF8',
                },
                style,
            ]}
        >
            <Image
                source={LOGO}
                style={{ width: size, height: size, borderRadius: r }}
                resizeMode="cover"
                fadeDuration={0}
            />
        </View>
    );
};

const styles = StyleSheet.create({
    wrap: {
        overflow: 'visible',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 10,
        elevation: 6,
        backgroundColor: '#0B1220',
    },
});

export default BrandLogo;
