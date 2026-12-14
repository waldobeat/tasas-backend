import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const AppHeader = ({
    lastUpdated,
    isStale,
    activeColors,
    setMenuVisible,
    onOpenAlerts,
    alertsCount = 0,
    theme
}) => {
    const accent = theme?.primary || '#00E5FF';

    return (
        <View style={styles.header}>
            <View style={styles.brandGroup}>
                <View style={[styles.logoBox, { backgroundColor: accent + '1D', borderColor: accent + '50' }]}>
                    <Ionicons name="flash" size={22} color={accent} />
                </View>

                <View>
                    <View style={styles.titleRow}>
                        <Text style={[styles.brandTitle, { color: activeColors?.textDark || '#FFFFFF' }]}>
                            La Tasa
                        </Text>
                        <View style={[
                            styles.livePill,
                            { borderColor: isStale ? 'rgba(245, 158, 11, 0.4)' : 'rgba(16, 185, 129, 0.4)' }
                        ]}>
                            <View style={[
                                styles.liveDot,
                                { backgroundColor: isStale ? '#F59E0B' : '#10B981' }
                            ]} />
                            <Text style={[
                                styles.liveText,
                                { color: isStale ? '#FBBF24' : '#34D399' }
                            ]}>
                                {isStale ? 'RESPALDO' : 'EN VIVO'}
                            </Text>
                        </View>
                    </View>

                    <Text style={styles.subText}>
                        {lastUpdated ? `🎄 Navidad • Act: ${lastUpdated}` : '🎄 Edición Navidad • Tiempo Real'}
                    </Text>
                </View>
            </View>

            <View style={styles.actions}>
                <TouchableOpacity onPress={onOpenAlerts} style={styles.iconBtn}>
                    <Ionicons name="notifications-outline" size={20} color="#E2E8F0" />
                    {alertsCount > 0 && <View style={styles.alertDot} />}
                </TouchableOpacity>

                <TouchableOpacity onPress={setMenuVisible} style={styles.iconBtn}>
                    <Ionicons name="options-outline" size={20} color="#E2E8F0" />
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.06)',
    },
    brandGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        flex: 1,
    },
    logoBox: {
        width: 42,
        height: 42,
        borderRadius: 14,
        borderWidth: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    brandTitle: {
        fontSize: 21,
        fontWeight: '900',
        letterSpacing: -0.5,
    },
    livePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderWidth: 1,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 999,
    },
    liveDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    liveText: {
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    subText: {
        color: '#7C8BA1',
        fontSize: 11,
        fontWeight: '600',
        marginTop: 2,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    iconBtn: {
        width: 38,
        height: 38,
        borderRadius: 12,
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
    },
    alertDot: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 7,
        height: 7,
        borderRadius: 3.5,
        backgroundColor: '#10B981',
    },
});

export default AppHeader;
