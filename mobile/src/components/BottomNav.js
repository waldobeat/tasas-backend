import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Barra inferior flotante moderna: Inicio, Conversor y Gráficos
const TABS = [
    { key: 'market', label: 'Inicio', icon: 'home-outline', activeIcon: 'home' },
    { key: 'converter', label: 'Conversor', icon: 'swap-horizontal-outline', activeIcon: 'swap-horizontal' },
    { key: 'charts', label: 'Gráficos', icon: 'analytics-outline', activeIcon: 'analytics' },
];

const BottomNav = ({ activeTab, onSelectTab, activeColors, theme }) => {
    const insets = useSafeAreaInsets();
    const accent = theme?.primary || '#4F8CFF';
    const navBg = activeColors?.navBg || 'rgba(22, 27, 38, 0.96)';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const muted = activeColors?.muted || '#8E99AD';

    return (
        <View
            pointerEvents="box-none"
            style={[
                styles.floatingContainer,
                { bottom: Math.max(insets.bottom, 12) },
            ]}
        >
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
                                isActive && { backgroundColor: accent + '20' },
                            ]}
                        >
                            <Ionicons
                                name={isActive ? tab.activeIcon : tab.icon}
                                size={21}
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
    floatingContainer: {
        position: 'absolute',
        left: 16,
        right: 16,
        alignItems: 'center',
        zIndex: 30,
    },
    pillBar: {
        width: '100%',
        maxWidth: 420,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 6,
        borderRadius: 26,
        borderWidth: 1,
        gap: 6,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.25,
        shadowRadius: 18,
        elevation: 16,
    },
    tabItem: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 9,
        paddingHorizontal: 6,
        borderRadius: 20,
    },
    label: {
        fontSize: 11,
        marginTop: 3,
    },
});

export default BottomNav;
