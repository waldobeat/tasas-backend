import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// 3 pestañas limpias y modernas debajo del saludo (Alertas permanece en la campana superior)
const TABS = [
    { key: 'market', label: 'Inicio', icon: 'home-outline', activeIcon: 'home' },
    { key: 'converter', label: 'Conversor', icon: 'swap-horizontal-outline', activeIcon: 'swap-horizontal' },
    { key: 'charts', label: 'Gráficos', icon: 'analytics-outline', activeIcon: 'analytics' },
];

const BottomNav = ({ activeTab, onSelectTab, activeColors, theme }) => {
    const accent = theme?.primary || '#4F8CFF';
    const navBg = activeColors?.surface || '#161B26';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const muted = activeColors?.muted || '#8E99AD';

    return (
        <View style={styles.topContainer}>
            <View style={[styles.pillBar, { backgroundColor: navBg, borderColor: border }]}>
                {TABS.map(tab => {
                    const isActive = activeTab === tab.key;
                    return (
                        <TouchableOpacity
                            key={tab.key}
                            activeOpacity={0.78}
                            onPress={() => onSelectTab(tab.key)}
                            style={[
                                styles.tabItem,
                                isActive && { backgroundColor: accent + '1F' },
                            ]}
                        >
                            <Ionicons
                                name={isActive ? tab.activeIcon : tab.icon}
                                size={19}
                                color={isActive ? accent : muted}
                            />
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.label,
                                    { color: isActive ? textMain : muted, fontWeight: isActive ? '700' : '600' },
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
    topContainer: {
        paddingHorizontal: 14,
        paddingTop: 2,
        paddingBottom: 8,
        alignItems: 'center',
        zIndex: 20,
    },
    pillBar: {
        width: '100%',
        maxWidth: 460,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 5,
        borderRadius: 20,
        borderWidth: 1,
        gap: 6,
    },
    tabItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        paddingVertical: 10,
        paddingHorizontal: 8,
        borderRadius: 15,
    },
    label: {
        fontSize: 12.5,
    },
});

export default BottomNav;
