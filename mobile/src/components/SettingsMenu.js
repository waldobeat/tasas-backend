import React, { useState, useEffect } from 'react';
import { Modal, TouchableOpacity, View, Text, ScrollView, Switch, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { OneSignal } from 'react-native-onesignal';
import { scale, moderateScale, THEMES } from '../styles/theme';
import BrandLogo from './BrandLogo';

const SettingsMenu = ({
    visible,
    onClose,
    activeColors,
    darkMode,
    toggleDarkMode,
    isPremium,
    activeThemeKey,
    changeTheme,
    setActiveModule,
    onOpenPrivacy,
    onOpenGuide,
    onOpenAlerts,
    onCheckUpdates,
    theme
}) => {
    const [checkingUpdate, setCheckingUpdate] = useState(false);
    const [pushEnabled, setPushEnabled] = useState(true);
    const appVersion = Constants.expoConfig?.version || '1.0.0';
    const updateChannel = Updates.channel || 'default';

    useEffect(() => {
        if (!visible) return;
        (async () => {
            try {
                const [hasPerm, optedIn] = await Promise.all([
                    OneSignal.Notifications.getPermissionAsync(),
                    OneSignal.User.pushSubscription.getOptedInAsync()
                ]);
                setPushEnabled(Boolean(hasPerm && optedIn));
            } catch {
                // Ignore in Expo Go / web
            }
        })();
    }, [visible]);

    const handleTogglePush = async (value) => {
        try {
            if (value) {
                const granted = await OneSignal.Notifications.requestPermission(true);
                if (granted) {
                    OneSignal.User.pushSubscription.optIn();
                    setPushEnabled(true);
                } else {
                    setPushEnabled(false);
                    Alert.alert('Permiso requerido', 'Activa las notificaciones para La Tasa en los ajustes de tu teléfono.');
                }
            } else {
                OneSignal.User.pushSubscription.optOut();
                setPushEnabled(false);
            }
        } catch {
            Alert.alert('No disponible', 'Las notificaciones push solo funcionan en el APK instalado.');
        }
    };

    const handleManualUpdateCheck = async () => {
        if (!onCheckUpdates || checkingUpdate) return;
        setCheckingUpdate(true);
        try {
            const res = await onCheckUpdates();
            if (res?.status === 'up_to_date') {
                Alert.alert('Actualizado', 'Ya tienes la última versión disponible.');
            } else if (res?.status === 'dev') {
                Alert.alert('Modo desarrollo', 'Las actualizaciones OTA solo se ejecutan en builds compilados (APK).');
            } else if (res?.status === 'error') {
                Alert.alert('Sin respuesta', 'No se pudo comprobar si hay actualizaciones.');
            } else if (res?.status === 'updated') {
                onClose?.();
            }
        } finally {
            setCheckingUpdate(false);
        }
    };
    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <TouchableOpacity
                style={{ flex: 1, backgroundColor: 'rgba(9, 11, 16, 0.65)', justifyContent: 'flex-end' }}
                activeOpacity={1}
                onPress={onClose}
            >
                <TouchableOpacity
                    activeOpacity={1}
                    style={{
                        backgroundColor: activeColors.surface || activeColors.cardCtx,
                        width: '100%',
                        maxHeight: '82%',
                        borderTopLeftRadius: 28,
                        borderTopRightRadius: 28,
                        paddingTop: 12,
                        paddingHorizontal: 20,
                        paddingBottom: 34,
                        borderTopWidth: 1,
                        borderColor: activeColors.border,
                    }}
                >
                    <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: activeColors.border, alignSelf: 'center', marginBottom: 14 }} />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <BrandLogo size={36} radius={11} glowColor={theme.primary} />
                            <View>
                                <Text style={{ fontSize: moderateScale(17), fontWeight: '800', color: activeColors.textDark, lineHeight: 20 }}>La Tasa - Venezuela</Text>
                                <Text style={{ fontSize: 11.5, color: activeColors.secondary }}>Configuración · v{appVersion}</Text>
                            </View>
                        </View>
                        <TouchableOpacity onPress={onClose} style={{ padding: 6, borderRadius: 16, backgroundColor: activeColors.surfaceAlt || 'rgba(255,255,255,0.06)' }}>
                            <Ionicons name="close" size={20} color={activeColors.secondary} />
                        </TouchableOpacity>
                    </View>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <View style={{ backgroundColor: activeColors.surfaceAlt || activeColors.bg, borderRadius: 20, overflow: 'hidden' }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', padding: scale(12), borderBottomWidth: 1, borderBottomColor: activeColors.border }}>
                                <Ionicons name="moon" size={18} color={activeColors.textDark} style={{ marginRight: 12 }} />
                                <Text style={{ flex: 1, color: activeColors.textDark }}>Modo Oscuro</Text>
                                <Switch
                                    value={darkMode}
                                    onValueChange={toggleDarkMode}
                                    trackColor={{ false: '#CBD5E1', true: theme.primary }}
                                    thumbColor="white"
                                />
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', padding: scale(12), borderBottomWidth: 1, borderBottomColor: activeColors.border }}>
                                <Ionicons name="notifications-outline" size={18} color={theme.primary} style={{ marginRight: 12 }} />
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: activeColors.textDark }}>Notificaciones de Tasa</Text>
                                    <Text style={{ color: activeColors.secondary, fontSize: 11 }}>Alertas cuando cambie el BCV</Text>
                                </View>
                                <Switch
                                    value={pushEnabled}
                                    onValueChange={handleTogglePush}
                                    trackColor={{ false: '#CBD5E1', true: theme.primary }}
                                    thumbColor="white"
                                />
                            </View>

                            <View style={{ padding: scale(12), borderBottomWidth: 1, borderBottomColor: activeColors.border }}>
                                <Text style={{ marginBottom: 10, color: activeColors.textDark, fontWeight: '700' }}>🎄 Modo Navideño</Text>
                                <View style={{ flexDirection: 'row', gap: 8 }}>
                                    {[
                                        { key: 'DEFAULT', label: 'Normal', accent: '#38BDF8' },
                                        { key: 'CHRISTMAS_CLASSIC', label: '🎄 Clásica', accent: '#E11D48' },
                                        { key: 'CHRISTMAS_GOLD', label: '✨ Dorada', accent: '#F59E0B' },
                                    ].map(opt => {
                                        const isSelected = opt.key === 'DEFAULT'
                                            ? !THEMES[activeThemeKey]?.isChristmas
                                            : activeThemeKey === opt.key;
                                        return (
                                            <TouchableOpacity
                                                key={opt.key}
                                                onPress={() => changeTheme(opt.key)}
                                                style={{
                                                    flex: 1,
                                                    paddingVertical: 10,
                                                    paddingHorizontal: 8,
                                                    borderRadius: 12,
                                                    alignItems: 'center',
                                                    backgroundColor: isSelected ? opt.accent : activeColors.surface,
                                                    borderWidth: 1,
                                                    borderColor: isSelected ? opt.accent : activeColors.border,
                                                }}
                                            >
                                                <Text style={{
                                                    fontSize: 12,
                                                    fontWeight: '800',
                                                    color: isSelected
                                                        ? (opt.key === 'CHRISTMAS_GOLD' ? '#0B1120' : '#FFFFFF')
                                                        : activeColors.textDark,
                                                }}>
                                                    {opt.label}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </View>

                            <View style={{ padding: scale(12), borderBottomWidth: 1, borderBottomColor: activeColors.border }}>
                                <Text style={{ marginBottom: 10, color: activeColors.textDark, fontWeight: '700' }}>🎨 Temas Modernos</Text>
                                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                                    {Object.values(THEMES).filter(t => !t.isChristmas).map(t => {
                                        const isSelected = activeThemeKey === t.key;
                                        return (
                                            <TouchableOpacity
                                                key={t.key}
                                                activeOpacity={0.8}
                                                onPress={() => changeTheme(t.key)}
                                                style={{
                                                    width: '31%',
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    gap: 7,
                                                    paddingVertical: 9,
                                                    paddingHorizontal: 9,
                                                    borderRadius: 13,
                                                    backgroundColor: isSelected ? t.primary + '22' : activeColors.surface,
                                                    borderWidth: 1.3,
                                                    borderColor: isSelected ? t.primary : activeColors.border,
                                                }}
                                            >
                                                <View style={{
                                                    width: 14,
                                                    height: 14,
                                                    borderRadius: 7,
                                                    backgroundColor: t.primary,
                                                }} />
                                                <Text
                                                    numberOfLines={1}
                                                    style={{
                                                        flex: 1,
                                                        fontSize: 11.5,
                                                        fontWeight: isSelected ? '800' : '600',
                                                        color: isSelected ? t.primary : activeColors.textDark,
                                                    }}
                                                >
                                                    {t.label}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            </View>

                            <TouchableOpacity
                                onPress={handleManualUpdateCheck}
                                disabled={checkingUpdate}
                                style={{ flexDirection: 'row', alignItems: 'center', padding: scale(12), borderBottomWidth: 1, borderBottomColor: activeColors.border }}
                            >
                                <Ionicons name="cloud-download-outline" size={18} color={theme.primary} style={{ marginRight: 12 }} />
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: activeColors.textDark, fontWeight: '600' }}>
                                        {checkingUpdate ? 'Buscando actualización...' : 'Buscar actualización'}
                                    </Text>
                                    <Text style={{ color: activeColors.secondary, fontSize: 11 }}>
                                        v{appVersion} · Canal: {updateChannel}
                                    </Text>
                                </View>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => { onOpenAlerts?.(); onClose(); }}
                                style={{ flexDirection: 'row', alignItems: 'center', padding: scale(12), borderBottomWidth: 1, borderBottomColor: activeColors.border }}
                            >
                                <Ionicons name="notifications-outline" size={18} color={theme.primary} style={{ marginRight: 12 }} />
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: activeColors.textDark, fontWeight: '600' }}>Alertas y Metas de Precio</Text>
                                    <Text style={{ color: activeColors.secondary, fontSize: 11 }}>Configura avisos y alertas de tasas</Text>
                                </View>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => { onOpenGuide?.(); onClose(); }}
                                style={{ flexDirection: 'row', alignItems: 'center', padding: scale(12), borderBottomWidth: 1, borderBottomColor: activeColors.border }}
                            >
                                <Ionicons name="book-outline" size={18} color={theme.primary} style={{ marginRight: 12 }} />
                                <Text style={{ flex: 1, color: activeColors.textDark, fontWeight: '600' }}>Guía e introducción de la app</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                onPress={() => { onOpenPrivacy(); onClose(); }}
                                style={{ flexDirection: 'row', padding: scale(12) }}
                            >
                                <Ionicons name="shield-checkmark-outline" size={18} color={activeColors.primary} style={{ marginRight: 12 }} />
                                <Text style={{ flex: 1, color: activeColors.primary }}>Términos y Privacidad</Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </TouchableOpacity>
            </TouchableOpacity>
        </Modal>
    );
};

export default SettingsMenu;
