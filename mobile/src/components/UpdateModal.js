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
    const surface = activeColors?.surface || '#131722';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const accent = isUpdatePending ? '#22C55E' : (theme?.primary || '#38BDF8');

    useEffect(() => {
        if (!visible || !isDownloading) return;
        const loop = Animated.loop(
            Animated.timing(spinAnim, {
                toValue: 1,
                duration: 1300,
                easing: Easing.linear,
                useNativeDriver: true,
            })
        );
        loop.start();
        return () => {
            loop.stop();
            spinAnim.stopAnimation();
        };
    }, [visible, isDownloading, spinAnim]);

    const spin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

    return (
        <Modal visible={visible} animationType="fade" transparent>
            <View style={{
                flex: 1,
                backgroundColor: 'rgba(9, 11, 16, 0.78)',
                justifyContent: 'center',
                alignItems: 'center',
                padding: 22
            }}>
                <View style={{
                    backgroundColor: surface,
                    padding: 26,
                    borderRadius: 28,
                    width: '100%',
                    maxWidth: 360,
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: border,
                }}>
                    {!isDownloading && (
                        <TouchableOpacity
                            onPress={onClose}
                            style={{
                                position: 'absolute',
                                top: 16,
                                right: 16,
                                padding: 8,
                            }}
                        >
                            <Ionicons name="close" size={20} color={textSub} />
                        </TouchableOpacity>
                    )}

                    <Animated.View style={{
                        width: 64,
                        height: 64,
                        borderRadius: 22,
                        backgroundColor: accent + '1A',
                        justifyContent: 'center',
                        alignItems: 'center',
                        marginBottom: 14,
                        transform: isDownloading ? [{ rotate: spin }] : []
                    }}>
                        <Ionicons
                            name={isUpdatePending ? 'checkmark-circle' : 'sync'}
                            size={34}
                            color={accent}
                        />
                    </Animated.View>

                    <Text style={{
                        color: textMain,
                        fontSize: 20,
                        fontWeight: '800',
                        textAlign: 'center',
                    }}>
                        {isUpdatePending ? 'Actualización lista' : 'Actualizando...'}
                    </Text>

                    <Text style={{
                        color: textSub,
                        textAlign: 'center',
                        marginTop: 8,
                        fontSize: 13.5,
                        lineHeight: 20
                    }}>
                        {isUpdatePending
                            ? 'La nueva versión ya está descargada. Reinicia para aplicarla.'
                            : 'Descargando las últimas mejoras de La Tasa. Un momento...'}
                    </Text>

                    <View style={{
                        width: '100%',
                        height: 6,
                        backgroundColor: 'rgba(255,255,255,0.08)',
                        borderRadius: 999,
                        marginTop: 22,
                        overflow: 'hidden'
                    }}>
                        <Animated.View style={{
                            width: progressAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: ['0%', '100%']
                            }),
                            height: '100%',
                            backgroundColor: accent,
                            borderRadius: 999
                        }} />
                    </View>

                    {isUpdatePending ? (
                        <TouchableOpacity
                            onPress={async () => {
                                try {
                                    await Updates.reloadAsync();
                                } catch {
                                    onClose?.();
                                }
                            }}
                            style={{
                                marginTop: 22,
                                backgroundColor: accent,
                                paddingVertical: 14,
                                width: '100%',
                                borderRadius: 16,
                            }}
                        >
                            <Text style={{
                                color: '#090B10',
                                fontWeight: '800',
                                textAlign: 'center',
                                fontSize: 14.5
                            }}>
                                Reiniciar ahora
                            </Text>
                        </TouchableOpacity>
                    ) : (
                        <Text style={{
                            color: textSub,
                            marginTop: 10,
                            fontSize: 12,
                            fontWeight: '600'
                        }}>
                            {Math.round((downloadProgress || 0) * 100)}%
                        </Text>
                    )}
                </View>
            </View>
        </Modal>
    );
};

export default UpdateModal;
