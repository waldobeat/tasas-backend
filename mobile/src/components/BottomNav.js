import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const TABS = [
    { key: 'market', label: 'Inicio', icon: 'home-outline', activeIcon: 'home' },
    { key: 'converter', label: 'Conversor', icon: 'swap-horizontal-outline', activeIcon: 'swap-horizontal' },
    { key: 'finance', label: 'Finanzas', icon: 'wallet-outline', activeIcon: 'wallet' },
    { key: 'charts', label: 'Gráficos', icon: 'analytics-outline', activeIcon: 'analytics' },
    { key: 'alerts', label: 'Alertas', icon: 'notifications-outline', activeIcon: 'notifications' },
];

const BottomNav = ({ activeTab, onSelectTab, activeColors, theme, alertsCount = 0, hasTriggeredTarget = false }) => {
    const insets = useSafeAreaInsets();
    const accent = theme?.primary || '#38BDF8';
    const navBg = activeColors?.navBg || 'rgba(19, 23, 34, 0.94)';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const muted = activeColors?.muted || '#64748B';

    return (
        <View
            pointerEvents="box-none"
            style={[
                styles.floatingContainer,
                { bottom: Math.max(insets.bottom, 12) }
            ]}
        >
            <View style={[styles.pillBar, { backgroundColor: navBg, borderColor: border }]}>
                {TABS.map(tab => {
                    const isActive = activeTab === tab.key;
                    const showBadge = tab.key === 'alerts' && (alertsCount > 0 || hasTriggeredTarget);

                    return (
                        <TouchableOpacity
                            key={tab.key}
                            activeOpacity={0.75}
                            onPress={() => onSelectTab(tab.key)}
                            style={[
                                styles.tabItem,
                                isActive && { backgroundColor: accent + '1C' }
                            ]}
                        >
                            <View style={{ position: 'relative' }}>
                                <Ionicons
                                    name={isActive ? tab.activeIcon : tab.icon}
                                    size={20}
                                    color={isActive ? accent : muted}
                                />
                                {showBadge && (
                                    <View style={[
                                        styles.dot,
                                        { backgroundColor: hasTriggeredTarget ? '#EF4444' : '#22C55E' }
                                    ]} />
                                )}
                            </View>
                            <Text
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.8}
                                style={[
                                    styles.label,
                                    { color: isActive ? textMain : muted, fontWeight: isActive ? '700' : '500' }
                                ]}
                            >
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
    floatingContainer: {
        position: 'absolute',
        left: 12,
        right: 12,
        alignItems: 'center',
    },
    pillBar: {
        width: '100%',
        maxWidth: 440,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 5,
        borderRadius: 26,
        borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.28,
        shadowRadius: 20,
        elevation: 16,
    },
    tabItem: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 8,
        paddingHorizontal: 2,
        borderRadius: 20,
    },
    label: {
        fontSize: 10,
        marginTop: 2,
    },
    dot: {
        position: 'absolute',
        top: -2,
        right: -4,
        width: 7,
        height: 7,
        borderRadius: 3.5,
    },
});

export default BottomNav;
