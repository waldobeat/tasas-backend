import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Buenos días';
    if (h < 19) return 'Buenas tardes';
    return 'Buenas noches';
};

const AppHeader = ({
    lastUpdated,
    isStale,
    activeColors,
    setMenuVisible,
    onOpenAlerts,
    alertsCount = 0,
    theme
}) => {
    const accent = theme?.primary || '#38BDF8';
    const surface = activeColors?.surface || '#131722';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const border = activeColors?.border || 'rgba(255,255,255,0.07)';

    return (
        <View style={styles.header}>
            <View style={styles.leftCol}>
                <View style={styles.brandRow}>
                    <View style={[styles.brandBadge, { backgroundColor: accent }]}>
                        <Ionicons name="sparkles" size={15} color="#090B10" />
                    </View>
                    <Text style={[styles.brandName, { color: textMain }]}>La Tasa</Text>
                    <View style={[styles.statusChip, { backgroundColor: surface, borderColor: border }]}>
                        <View style={[styles.dot, { backgroundColor: isStale ? '#F59E0B' : '#22C55E' }]} />
                        <Text style={[styles.statusText, { color: textSub }]}>
                            {isStale ? 'Respaldo' : 'En vivo'}
                        </Text>
                    </View>
                </View>

                <Text style={[styles.greetingText, { color: textSub }]}>
                    {getGreeting()} {lastUpdated ? `· Act. ${lastUpdated}` : '· Edición Navidad'}
                </Text>
            </View>

            <View style={styles.actions}>
                <TouchableOpacity
                    onPress={onOpenAlerts}
                    style={[styles.circleBtn, { backgroundColor: surface, borderColor: border }]}
                >
                    <Ionicons name="notifications-outline" size={19} color={textMain} />
                    {alertsCount > 0 && <View style={styles.notifDot} />}
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={setMenuVisible}
                    style={[styles.circleBtn, { backgroundColor: surface, borderColor: border }]}
                >
                    <Ionicons name="ellipsis-horizontal" size={19} color={textMain} />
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
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: 12,
    },
    leftCol: {
        flex: 1,
        gap: 3,
    },
    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    brandBadge: {
        width: 28,
        height: 28,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    brandName: {
        fontSize: 21,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    statusChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: 1,
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    statusText: {
        fontSize: 11,
        fontWeight: '600',
    },
    greetingText: {
        fontSize: 12,
        fontWeight: '500',
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    circleBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1,
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
    },
    notifDot: {
        position: 'absolute',
        top: 9,
        right: 10,
        width: 7,
        height: 7,
        borderRadius: 3.5,
        backgroundColor: '#22C55E',
    },
});

export default AppHeader;
