import React, { useEffect, useRef } from 'react';
import { Modal, View, Text, Animated, TouchableOpacity, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';

const UpdateModal = ({
    visible,
    isDownloading,
    downloadProgress,
    isUpdatePending,
    progressAnim,
    activeColors,
    theme,
    onClose
}) => {
    const spinAnim = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        if (!visible) return;

        const spinLoop = Animated.loop(
            Animated.timing(spinAnim, {
                toValue: 1,
                duration: 1400,
                easing: Easing.linear,
                useNativeDriver: true,
            })
        );

        const pulseLoop = Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.08, duration: 700, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
            ])
        );

        if (isDownloading) {
            spinLoop.start();
        } else {
            pulseLoop.start();
        }

        return () => {
            spinLoop.stop();
            pulseLoop.stop();
            spinAnim.stopAnimation();
            pulseAnim.stopAnimation();
        };
    }, [visible, isDownloading, spinAnim, pulseAnim]);

    const spin = spinAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
    });

    const accentColor = isUpdatePending ? '#10B981' : (theme?.primary || '#00E5FF');

    return (
        <Modal visible={visible} animationType="fade" transparent>
            <View style={{
                flex: 1,
                backgroundColor: 'rgba(4, 8, 16, 0.88)',
                justifyContent: 'center',
                alignItems: 'center',
                padding: 20
            }}>
                <View style={{
                    backgroundColor: '#0F172A',
                    padding: 28,
                    borderRadius: 28,
                    width: '100%',
                    maxWidth: 380,
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: accentColor + '55',
                    shadowColor: accentColor,
                    shadowOffset: { width: 0, height: 8 },
                    shadowOpacity: 0.3,
                    shadowRadius: 20,
                    elevation: 20,
                }}>
                    {!isDownloading && (
                        <TouchableOpacity
                            onPress={onClose}
                            style={{
                                position: 'absolute',
                                top: 18,
                                right: 18,
                                backgroundColor: 'rgba(255,255,255,0.06)',
                                padding: 8,
                                borderRadius: 20
                            }}
                        >
                            <Ionicons name="close" size={20} color={activeColors?.secondary || '#94A3B8'} />
                        </TouchableOpacity>
                    )}

                    <Animated.View style={{
                        width: 78,
                        height: 78,
                        borderRadius: 39,
                        backgroundColor: accentColor + '18',
                        borderWidth: 1,
                        borderColor: accentColor + '50',
                        justifyContent: 'center',
                        alignItems: 'center',
                        marginBottom: 14,
                        transform: isDownloading ? [{ rotate: spin }] : [{ scale: pulseAnim }]
                    }}>
                        <Ionicons
                            name={isUpdatePending ? 'checkmark-circle' : 'sync'}
                            size={42}
                            color={accentColor}
                        />
                    </Animated.View>

                    <Text style={{
                        color: '#F8FAFC',
                        fontSize: 22,
                        fontWeight: '900',
                        marginTop: 4,
                        textAlign: 'center',
                        letterSpacing: -0.4
                    }}>
                        {isUpdatePending ? '¡Actualización lista!' : 'Actualizando...'}
                    </Text>

                    <Text style={{
                        color: '#94A3B8',
                        textAlign: 'center',
                        marginTop: 10,
                        fontSize: 14,
                        lineHeight: 20
                    }}>
                        {isUpdatePending
                            ? 'La nueva versión de La Tasa ya está descargada. Reinicia para aplicar los cambios.'
                            : 'Descargando mejoras y novedades navideñas. Por favor espera un momento...'}
                    </Text>

                    <View style={{
                        width: '100%',
                        height: 8,
                        backgroundColor: 'rgba(255,255,255,0.08)',
                        borderRadius: 10,
                        marginTop: 24,
                        overflow: 'hidden'
                    }}>
                        <Animated.View style={{
                            width: progressAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0%', '100%']
                            }),
                            height: '100%',
                            backgroundColor: accentColor,
                            borderRadius: 10
                        }} />
                    </View>

                    {isUpdatePending ? (
                        <TouchableOpacity
                            onPress={async () => {
                                try {
                                    await Updates.reloadAsync();
                                } catch (e) {
                                    console.log("Manual reload failed:", e);
                                    onClose?.();
                                }
                            }}
                            style={{
                                marginTop: 24,
                                backgroundColor: accentColor,
                                paddingVertical: 15,
                                width: '100%',
                                borderRadius: 16,
                                shadowColor: accentColor,
                                shadowOffset: { width: 0, height: 4 },
                                shadowOpacity: 0.35,
                                shadowRadius: 8,
                                elevation: 6
                            }}
                        >
                            <Text style={{
                                color: '#052E16',
                                fontWeight: '900',
                                textAlign: 'center',
                                fontSize: 15
                            }}>
                                Reiniciar y aplicar ahora
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <Text style={{
                            color: accentColor,
                            marginTop: 12,
                            fontSize: 12,
                            fontWeight: '700'
                        }}>
                            {Math.round((downloadProgress || 0) * 100)}% completado
                        </Text>
                    )}
                </View>
            </View>
        </Modal>
    );
};

export default UpdateModal;
