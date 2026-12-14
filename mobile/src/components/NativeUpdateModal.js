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
    const isForced = updateInfo.forceUpdate !== false;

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

                    <BrandLogo size={68} radius={20} glowColor={accent} style={{ marginBottom: 14 }} />

                    <View style={styles.badge}>
                        <Ionicons name="alert-circle-outline" size={13} color="#FBBF24" />
                        <Text style={styles.badgeText}>ACTUALIZACIÓN OBLIGATORIA</Text>
                    </View>

                    <Text style={[styles.title, { color: textMain }]}>
                        {updateInfo.title || '¡Actualización necesaria!'}
                    </Text>

                    <Text style={[styles.versionMeta, { color: textSub }]}>
                        Nueva versión oficial disponible · v{updateInfo.latestVersion || '1.0.0'} (Build {updateInfo.latestBuild})
                    </Text>

                    <View style={[styles.notesBox, { backgroundColor: surfaceAlt, borderColor: border }]}>
                        <Text style={[styles.notesText, { color: textMain }]}>
                            {updateInfo.notes || 'Para continuar usando La Tasa, actualiza ahora a la versión más reciente.'}
                        </Text>
                    </View>

                    <TouchableOpacity
                        activeOpacity={0.88}
                        onPress={handleDownloadApk}
                        style={[styles.primaryBtn, { backgroundColor: accent }]}
                    >
                        <Ionicons name="cloud-download-outline" size={20} color="#090B10" />
                        <Text style={styles.primaryBtnText}>
                            {startedDownload ? 'Descargar nuevamente' : 'Actualizar ahora'}
                        </Text>
                    </TouchableOpacity>

                    {startedDownload ? (
                        <Text style={styles.helperHint}>
                            Descarga iniciada. Abre el archivo app.apk al terminar para instalar la actualización encima sin perder tus datos.
                        </Text>
                    ) : (
                        <Text style={[styles.lockNote, { color: textSub }]}>
                            Debes actualizar la aplicación para continuar.
                        </Text>
                    )}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(3, 6, 12, 0.94)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    card: {
        width: '100%',
        maxWidth: 365,
        borderRadius: 28,
        padding: 24,
        borderWidth: 1.5,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.55,
        shadowRadius: 24,
        elevation: 24,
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
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 1,
        backgroundColor: 'rgba(245, 158, 11, 0.16)',
        borderColor: 'rgba(245, 158, 11, 0.45)',
        marginBottom: 12,
    },
    badgeText: {
        color: '#FBBF24',
        fontSize: 10.5,
        fontWeight: '900',
        letterSpacing: 0.7,
    },
    title: {
        fontSize: 21,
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
        marginBottom: 18,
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
        fontSize: 15.5,
        fontWeight: '900',
    },
    helperHint: {
        color: '#34D399',
        fontSize: 11.8,
        textAlign: 'center',
        lineHeight: 17,
        marginTop: 12,
        fontWeight: '600',
    },
    lockNote: {
        fontSize: 11.5,
        textAlign: 'center',
        marginTop: 12,
        fontWeight: '600',
    },
});

export default NativeUpdateModal;
