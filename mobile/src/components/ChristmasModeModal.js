import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const ChristmasModeModal = ({ visible, onSelectMode, onKeepAsIs, activeColors }) => {
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onKeepAsIs}>
            <View style={styles.overlay}>
                <View style={[styles.card, { backgroundColor: activeColors.surface || '#131722', borderColor: 'rgba(251, 191, 36, 0.35)' }]}>
                    <View style={styles.topLightsRow}>
                        <View style={[styles.lightBulb, { backgroundColor: '#EF4444' }]} />
                        <View style={[styles.lightBulb, { backgroundColor: '#FBBF24' }]} />
                        <View style={[styles.lightBulb, { backgroundColor: '#22C55E' }]} />
                        <View style={[styles.lightBulb, { backgroundColor: '#38BDF8' }]} />
                        <View style={[styles.lightBulb, { backgroundColor: '#EF4444' }]} />
                        <View style={[styles.lightBulb, { backgroundColor: '#FBBF24' }]} />
                        <View style={[styles.lightBulb, { backgroundColor: '#22C55E' }]} />
                    </View>

                    <View style={styles.badge}>
                        <Text style={styles.badgeText}>🎄 EDICIÓN NAVIDAD 2026</Text>
                    </View>

                    <Text style={[styles.title, { color: activeColors.textDark }]}>
                        ¿Quieres activar el Modo Navideño?
                    </Text>

                    <Text style={[styles.subtitle, { color: activeColors.secondary }]}>
                        Elige entre nuestros 2 estilos festivos con nieve animada o deja la app tal cual está. Puedes cambiarlo en cualquier momento desde Ajustes.
                    </Text>

                    {/* Opcion 1: Navidad Clasica */}
                    <TouchableOpacity
                        activeOpacity={0.88}
                        onPress={() => onSelectMode('CHRISTMAS_CLASSIC')}
                        style={[styles.modeBtn, styles.classicBtn]}
                    >
                        <View style={[styles.modeIconWrap, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
                            <Text style={{ fontSize: 22 }}>🎄</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.modeTitle}>Cambiar a Navidad Clásica</Text>
                            <Text style={styles.modeDesc}>Rojo festivo, verde pino y nieve cayendo</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
                    </TouchableOpacity>

                    {/* Opcion 2: Navidad Dorada (Segundo modo navideno) */}
                    <TouchableOpacity
                        activeOpacity={0.88}
                        onPress={() => onSelectMode('CHRISTMAS_GOLD')}
                        style={[styles.modeBtn, styles.goldBtn]}
                    >
                        <View style={[styles.modeIconWrap, { backgroundColor: 'rgba(15, 23, 42, 0.22)' }]}>
                            <Text style={{ fontSize: 22 }}>✨</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.modeTitle, { color: '#0B1120' }]}>Cambiar a Navidad Dorada</Text>
                            <Text style={[styles.modeDesc, { color: 'rgba(11, 17, 32, 0.78)' }]}>Noche polar, destellos dorados y copos</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color="#0B1120" />
                    </TouchableOpacity>

                    {/* Opcion 3: Dejar tal cual */}
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={onKeepAsIs}
                        style={[styles.keepBtn, { borderColor: activeColors.border, backgroundColor: activeColors.surfaceAlt || 'rgba(255,255,255,0.05)' }]}
                    >
                        <Text style={[styles.keepBtnText, { color: activeColors.textDark }]}>
                            Dejar tal cual
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(3, 6, 12, 0.82)',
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
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.45,
        shadowRadius: 24,
        elevation: 20,
    },
    topLightsRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginBottom: 16,
        paddingHorizontal: 14,
    },
    lightBulb: {
        width: 9,
        height: 9,
        borderRadius: 5,
        shadowColor: '#FBBF24',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 6,
    },
    badge: {
        alignSelf: 'center',
        backgroundColor: 'rgba(225, 29, 72, 0.16)',
        borderWidth: 1,
        borderColor: 'rgba(225, 29, 72, 0.4)',
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 999,
        marginBottom: 12,
    },
    badgeText: {
        color: '#FB7185',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.8,
    },
    title: {
        fontSize: 21,
        fontWeight: '900',
        textAlign: 'center',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 13,
        textAlign: 'center',
        lineHeight: 19,
        marginBottom: 18,
    },
    modeBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 13,
        borderRadius: 18,
        marginBottom: 11,
        gap: 12,
    },
    classicBtn: {
        backgroundColor: '#E11D48',
        borderWidth: 1,
        borderColor: 'rgba(251, 191, 36, 0.5)',
    },
    goldBtn: {
        backgroundColor: '#F59E0B',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.45)',
    },
    modeIconWrap: {
        width: 42,
        height: 42,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modeTitle: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '900',
    },
    modeDesc: {
        color: 'rgba(255,255,255,0.85)',
        fontSize: 11.5,
        fontWeight: '600',
        marginTop: 2,
    },
    keepBtn: {
        marginTop: 4,
        paddingVertical: 14,
        borderRadius: 16,
        borderWidth: 1,
        alignItems: 'center',
    },
    keepBtnText: {
        fontSize: 14.5,
        fontWeight: '700',
    },
});

export default ChristmasModeModal;
