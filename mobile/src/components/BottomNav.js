import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TABS = [
    { key: 'market', label: 'Mercado', icon: 'pulse-outline', activeIcon: 'pulse' },
    { key: 'converter', label: 'Conversor', icon: 'swap-horizontal-outline', activeIcon: 'swap-horizontal' },
    { key: 'charts', label: 'Gráficos', icon: 'stats-chart-outline', activeIcon: 'stats-chart' },
    { key: 'alerts', label: 'Alertas', icon: 'notifications-outline', activeIcon: 'notifications' },
];

const BottomNav = ({ activeTab, onSelectTab, theme, alertsCount = 0, hasTriggeredTarget = false }) => {
    const insets = useSafeAreaInsets();
    const accent = theme?.primary || '#00E5FF';

    return (
        <View style={[
            styles.wrapper,
            { paddingBottom: Math.max(insets.bottom, 10) }
        ]}>
            <View style={styles.bar}>
                {TABS.map(tab => {
                    const isActive = activeTab === tab.key;
                    const showBadge = tab.key === 'alerts' && (alertsCount > 0 || hasTriggeredTarget);

                    return (
                        <TouchableOpacity
                            key={tab.key}
                            activeOpacity={0.8}
                            onPress={() => onSelectTab(tab.key)}
                            style={[
                                styles.tabBtn,
                                isActive && { backgroundColor: accent + '1C', borderColor: accent + '45' }
                            ]}
                        >
                            <View style={{ position: 'relative' }}>
                                <Ionicons
                                    name={isActive ? tab.activeIcon : tab.icon}
                                    size={21}
                                    color={isActive ? accent : '#7C8BA1'}
                                />
                                {showBadge && (
                                    <View style={[
                                        styles.badgeDot,
                                        { backgroundColor: hasTriggeredTarget ? '#EF4444' : '#10B981' }
                                    ]} />
                                )}
                            </View>
                            <Text style={[
                                styles.tabLabel,
                                { color: isActive ? '#F8FAFC' : '#7C8BA1', fontWeight: isActive ? '800' : '600' }
                            ]}>
                                {tab.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingHorizontal: 14,
        paddingTop: 6,
        backgroundColor: 'rgba(5, 7, 11, 0.92)',
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.08)',
    },
    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 6,
    },
    tabBtn: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'transparent',
    },
    tabLabel: {
        fontSize: 11,
        marginTop: 3,
        letterSpacing: 0.2,
    },
    badgeDot: {
        position: 'absolute',
        top: -2,
        right: -4,
        width: 8,
        height: 8,
        borderRadius: 4,
        borderWidth: 1.5,
        borderColor: '#05070B',
    },
});

export default BottomNav;
