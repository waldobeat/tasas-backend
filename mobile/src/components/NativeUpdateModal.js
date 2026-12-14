import React, { useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import BrandLogo from './BrandLogo';

const NativeUpdateModal = ({
    visible,
    updateInfo,
    installedBuild,
    activeColors,
    theme,
    onDownloadStarted,
    onAlreadyUpdated,
    onClose,
}) => {
    const [startedDownload, setStartedDownload] = useState(false);

    if (!visible || !updateInfo) return null;

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const accent = theme?.primary || '#38BDF8';
    const isForced = Boolean(updateInfo.forceUpdate);

    const handleDownloadApk = async () => {
        setStartedDownload(true);
        try {
            await onDownloadStarted?.();
            const url = updateInfo.downloadUrl || 'https://tasas-backend.onrender.com/api/download';
            await Linking.openURL(url);
        } catch (e) {
            console.log('Error opening APK download URL:', e?.message);
        }
    };

    const handleDownloadUptodown = async () => {
        try {
            await onDownloadStarted?.();
            const url = updateInfo.uptodownUrl || 'https://tasas-backend.onrender.com/api/download-uptodown';
            await Linking.openURL(url);
        } catch (e) {
            console.log('Error opening Uptodown URL:', e?.message);
        }
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={() => {
                if (!isForced) onClose?.();
            }}
        >
            <View style={styles.overlay}>
                <View style={[styles.card, { backgroundColor: surface, borderColor: accent + '55' }]}>
                    {!isForced && (
                        <TouchableOpacity
                            onPress={onClose}
                            style={[styles.closeBtn, { backgroundColor: surfaceAlt }]}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Ionicons name="close" size={18} color={textSub} />
                        </TouchableOpacity>
                    )}

                    <BrandLogo size={66} radius={19} glowColor={accent} style={{ marginBottom: 14 }} />

                    <View style={[
                        styles.badge,
                        isForced
                            ? { backgroundColor: 'rgba(245, 158, 11, 0.16)', borderColor: 'rgba(245, 158, 11, 0.45)' }
                            : { backgroundColor: 'rgba(52, 211, 153, 0.14)', borderColor: 'rgba(52, 211, 153, 0.4)' }
                    ]}>
                        <Ionicons
                            name={isForced ? 'alert-circle-outline' : 'rocket-outline'}
                            size={13}
                            color={isForced ? '#FBBF24' : '#34D399'}
                        />
                        <Text style={[styles.badgeText, { color: isForced ? '#FBBF24' : '#34D399' }]}>
                            {isForced ? 'ACTUALIZACIÓN NECESARIA' : 'NUEVA VERSIÓN DISPONIBLE'}
                        </Text>
                    </View>

                    <Text style={[styles.title, { color: textMain }]}>
                        {updateInfo.title || '¡Nueva actualización disponible!'}
                    </Text>

                    <Text style={[styles.versionMeta, { color: textSub }]}>
                        Tu versión: Build {installedBuild || '?'} → Nueva: v{updateInfo.latestVersion || '1.0.0'} (Build {updateInfo.latestBuild})
                    </Text>

                    <View style={[styles.notesBox, { backgroundColor: surfaceAlt, borderColor: border }]}>
                        <Text style={[styles.notesText, { color: textMain }]}>
                            {updateInfo.notes || 'Instala la nueva versión de La Tasa para disfrutar de las últimas mejoras.'}
                        </Text>
                    </View>

                    <TouchableOpacity
                        activeOpacity={0.88}
                        onPress={handleDownloadApk}
                        style={[styles.primaryBtn, { backgroundColor: accent }]}
                    >
                        <Ionicons name="cloud-download-outline" size={20} color="#090B10" />
                        <Text style={styles.primaryBtnText}>
                            {startedDownload ? 'Descargar nuevamente (APK)' : 'Actualizar ahora (APK)'}
                        </Text>
                    </TouchableOpacity>

                    {startedDownload && (
                        <Text style={[styles.helperHint, { color: '#34D399' }]}>
                            Descarga iniciada en tu navegador. Al terminar, abre el archivo app.apk para instalar encima sin perder tus datos.
                        </Text>
                    )}

                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={handleDownloadUptodown}
                        style={[styles.secondaryBtn, { backgroundColor: surfaceAlt, borderColor: border }]}
                    >
                        <Ionicons name="storefront-outline" size={16} color={textMain} />
                        <Text style={[styles.secondaryBtnText, { color: textMain }]}>
                            Actualizar por Uptodown
                        </Text>
                    </TouchableOpacity>

                    {!isForced && (
                        <View style={{ flexDirection: 'row', gap: 18, marginTop: 12 }}>
                            <TouchableOpacity onPress={onClose} style={styles.laterBtn}>
                                <Text style={[styles.laterText, { color: textSub }]}>Más tarde</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={onAlreadyUpdated} style={styles.laterBtn}>
                                <Text style={[styles.laterText, { color: accent }]}>Ya actualicé</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(3, 6, 12, 0.88)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    card: {
        width: '100%',
        maxWidth: 370,
        borderRadius: 28,
        padding: 22,
        borderWidth: 1.5,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.5,
        shadowRadius: 24,
        elevation: 22,
    },
    closeBtn: {
        position: 'absolute',
        top: 14,
        right: 14,
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 11,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 1,
        marginBottom: 10,
    },
    badgeText: {
        fontSize: 10.5,
        fontWeight: '900',
        letterSpacing: 0.7,
    },
    title: {
        fontSize: 20,
        fontWeight: '900',
        textAlign: 'center',
        lineHeight: 26,
        marginBottom: 6,
    },
    versionMeta: {
        fontSize: 11.5,
        fontWeight: '600',
        marginBottom: 14,
        textAlign: 'center',
    },
    notesBox: {
        width: '100%',
        borderRadius: 16,
        borderWidth: 1,
        padding: 13,
        marginBottom: 16,
    },
    notesText: {
        fontSize: 13,
        lineHeight: 19,
        textAlign: 'center',
    },
    primaryBtn: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        paddingVertical: 15,
        borderRadius: 16,
    },
    primaryBtnText: {
        color: '#090B10',
        fontSize: 15,
        fontWeight: '900',
    },
    helperHint: {
        fontSize: 11.5,
        textAlign: 'center',
        lineHeight: 16,
        marginTop: 10,
        fontWeight: '600',
    },
    secondaryBtn: {
        width: '100%',
        marginTop: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 12,
        borderRadius: 14,
        borderWidth: 1,
    },
    secondaryBtnText: {
        fontSize: 13,
        fontWeight: '700',
    },
    laterBtn: {
        marginTop: 12,
        paddingVertical: 4,
    },
    laterText: {
        fontSize: 12.5,
        fontWeight: '700',
    },
});

export default NativeUpdateModal;
