import React, { useEffect, useRef } from 'react';
import { Modal, View, Text, Animated, TouchableOpacity, Easing, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import BrandLogo from './BrandLogo';

const MANUAL_APK_URL = 'https://tasas-backend.onrender.com/api/download';

const UpdateModal = ({
    visible,
    isDownloading,
    downloadProgress,
    isUpdatePending,
    hasUpdateError = false,
    progressAnim,
    activeColors,
    theme,
    onRetry,
    onClose
}) => {
    const spinAnim = useRef(new Animated.Value(0)).current;
    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const accent = hasUpdateError
        ? '#F59E0B'
        : isUpdatePending
            ? '#22C55E'
            : (theme?.primary || '#38BDF8');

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

    const handleManualDownload = async () => {
        try {
            await Linking.openURL(MANUAL_APK_URL);
        } catch (e) {
            console.log('Manual download link error:', e?.message);
        }
    };

    const titleText = hasUpdateError
        ? 'No se pudo actualizar'
        : isUpdatePending
            ? 'Actualización lista'
            : 'Actualizando...';

    const bodyText = hasUpdateError
        ? 'No pudimos aplicar la actualización automática. Puedes descargar la actualización manualmente.'
        : isUpdatePending
            ? 'La nueva versión ya está descargada. Reinicia para aplicarla.'
            : 'Buscando y descargando las últimas mejoras de La Tasa. Un momento...';

    return (
        <Modal visible={visible} animationType="fade" transparent>
            <View style={{
                flex: 1,
                backgroundColor: 'rgba(9, 11, 16, 0.84)',
                justifyContent: 'center',
                alignItems: 'center',
                padding: 22
            }}>
                <View style={{
                    backgroundColor: surface,
                    padding: 26,
                    borderRadius: 28,
                    width: '100%',
                    maxWidth: 365,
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

                    <BrandLogo size={54} radius={16} glowColor={accent} style={{ marginBottom: 14 }} />

                    <Animated.View style={{
                        width: 48,
                        height: 48,
                        borderRadius: 16,
                        backgroundColor: accent + '1A',
                        justifyContent: 'center',
                        alignItems: 'center',
                        marginBottom: 12,
                        transform: isDownloading ? [{ rotate: spin }] : []
                    }}>
                        <Ionicons
                            name={
                                hasUpdateError
                                    ? 'warning-outline'
                                    : isUpdatePending
                                        ? 'checkmark-circle'
                                        : 'sync'
                            }
                            size={26}
                            color={accent}
                        />
                    </Animated.View>

                    <Text style={{
                        color: textMain,
                        fontSize: 20,
                        fontWeight: '800',
                        textAlign: 'center',
                    }}>
                        {titleText}
                    </Text>

                    <Text style={{
                        color: textSub,
                        textAlign: 'center',
                        marginTop: 8,
                        fontSize: 13.5,
                        lineHeight: 20
                    }}>
                        {bodyText}
                    </Text>

                    {!hasUpdateError && (
                        <View style={{
                            width: '100%',
                            height: 6,
                            backgroundColor: 'rgba(255,255,255,0.08)',
                            borderRadius: 999,
                            marginTop: 20,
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
                    )}

                    {hasUpdateError ? (
                        <View style={{ width: '100%', marginTop: 20, gap: 10 }}>
                            <TouchableOpacity
                                onPress={handleManualDownload}
                                activeOpacity={0.85}
                                style={{
                                    backgroundColor: theme?.primary || '#38BDF8',
                                    paddingVertical: 14,
                                    width: '100%',
                                    borderRadius: 16,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                }}
                            >
                                <Ionicons name="cloud-download-outline" size={19} color="#090B10" />
                                <Text style={{
                                    color: '#090B10',
                                    fontWeight: '900',
                                    fontSize: 14.5
                                }}>
                                    Descargar actualización manualmente
                                </Text>
                            </TouchableOpacity>

                            {onRetry && (
                                <TouchableOpacity
                                    onPress={onRetry}
                                    activeOpacity={0.8}
                                    style={{
                                        backgroundColor: surfaceAlt,
                                        borderWidth: 1,
                                        borderColor: border,
                                        paddingVertical: 12,
                                        width: '100%',
                                        borderRadius: 14,
                                        alignItems: 'center',
                                    }}
                                >
                                    <Text style={{ color: textMain, fontWeight: '700', fontSize: 13.5 }}>
                                        Reintentar actualización automática
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    ) : isUpdatePending ? (
                        <View style={{ width: '100%', marginTop: 20, gap: 10 }}>
                            <TouchableOpacity
                                onPress={async () => {
                                    try {
                                        await Updates.reloadAsync();
                                    } catch {
                                        handleManualDownload();
                                    }
                                }}
                                style={{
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
                        </View>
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
