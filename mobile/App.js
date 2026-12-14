import React, { useState, useEffect, useRef, useCallback } from 'react';
import { StyleSheet, Text, View, Image, ScrollView, Animated, TouchableOpacity, RefreshControl, ActivityIndicator, Platform, AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import * as Updates from 'expo-updates';
import * as SplashScreen from 'expo-splash-screen';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { OneSignal, LogLevel } from 'react-native-onesignal';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import AppHeader from './src/components/AppHeader';
import BottomNav from './src/components/BottomNav';
import MarketTab from './src/components/MarketTab';
import MarketSkeleton from './src/components/MarketSkeleton';
import ConverterTab from './src/components/ConverterTab';
import FinanceTab from './src/components/FinanceTab';
import ChartsTab from './src/components/ChartsTab';
import AlertsTab from './src/components/AlertsTab';
import SettingsMenu from './src/components/SettingsMenu';
import PrivacyModal from './src/components/PrivacyModal';
import AppGuideModal from './src/components/AppGuideModal';
import ChristmasSplash from './src/components/ChristmasSplash';
import ChristmasSnow from './src/components/ChristmasSnow';
import ChristmasModeModal from './src/components/ChristmasModeModal';
import FinanceComingSoonModal from './src/components/FinanceComingSoonModal';
import NativeUpdateModal from './src/components/NativeUpdateModal';
import ManguanguaModal from './src/components/ManguanguaModal';
import UpdateModal from './src/components/UpdateModal';
import { THEMES, LIGHT_PALETTE, DARK_PALETTE, CHRISTMAS_PALETTES } from './src/styles/theme';
import { useRates } from './src/hooks/useRates';
import { useAlertSettings } from './src/hooks/useAlertSettings';
import { subscribeAppOpenTracking } from './src/utils/telemetry';

const PRIVACY_KEY = 'privacy_accepted_v1';
const COOKIE_KEY = 'cookies_accepted_v1';
const THEME_KEY = 'app_theme_v1';
const DARK_MODE_KEY = 'app_dark_mode_v1';
const GUIDE_HIDE_UNTIL_KEY = 'guide_hide_until_v1';
const CHRISTMAS_PROMPT_KEY = 'christmas_mode_prompt_2026_v1';
const FINANCE_PROMO_HIDE_UNTIL_KEY = 'finance_promo_hide_until_v1';
const ACKED_NATIVE_BUILD_KEY = 'acked_native_build_v1';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MANGUANGUA_AVATAR = require('./assets/manguangua-avatar.png');

export default function App() {
  const {
    rates,
    loading,
    history,
    alerts,
    date,
    valueDate,
    lastUpdated,
    refreshing,
    isStale,
    analytics,
    onRefresh,
    fetchAlerts
  } = useRates();

  const {
    prefs,
    togglePref,
    priceTarget,
    savePriceTarget,
    triggeredTarget,
  } = useAlertSettings(rates);

  const [activeTab, setActiveTab] = useState('market');
  const [converterSelection, setConverterSelection] = useState({ key: 'bcv-usd', amount: '' });

  const [activeThemeKey, setActiveThemeKey] = useState('DEFAULT');
  const [darkMode, setDarkMode] = useState(true);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showCookies, setShowCookies] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showChristmasPrompt, setShowChristmasPrompt] = useState(false);
  const [showFinancePromo, setShowFinancePromo] = useState(false);
  const [nativeUpdateInfo, setNativeUpdateInfo] = useState(null);
  const [showNativeUpdate, setShowNativeUpdate] = useState(false);
  const [showManguangua, setShowManguangua] = useState(false);
  const [showManguanguaGreeting, setShowManguanguaGreeting] = useState(true);
  const [financeRefreshKey, setFinanceRefreshKey] = useState(0);
  const [isAppReady, setIsAppReady] = useState(false);

  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isUpdatePending, setIsUpdatePending] = useState(false);
  const [hasUpdateError, setHasUpdateError] = useState(false);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const lastOtaCheckRef = useRef(0);
  const autoReloadTriggeredRef = useRef(false);

  // Escucha el estado nativo de expo-updates (ON_LOAD descarga en segundo plano)
  const {
    isDownloading: nativeOtaDownloading,
    isUpdatePending: nativeOtaPending,
    downloadProgress: nativeOtaProgress,
    downloadError: nativeOtaError,
  } = Updates.useUpdates();

  useEffect(() => {
    if (__DEV__) return;

    if (nativeOtaDownloading) {
      setShowUpdateModal(true);
      setIsDownloading(true);
      setHasUpdateError(false);
      const pct = typeof nativeOtaProgress === 'number' && nativeOtaProgress > 0 ? nativeOtaProgress : 0.45;
      setDownloadProgress(pct);
      progressAnim.setValue(pct);
    }

    if (nativeOtaPending && !autoReloadTriggeredRef.current) {
      autoReloadTriggeredRef.current = true;
      setShowUpdateModal(true);
      setIsDownloading(false);
      setIsUpdatePending(true);
      setHasUpdateError(false);
      setDownloadProgress(1);
      progressAnim.setValue(1);

      setTimeout(async () => {
        try {
          await Updates.reloadAsync();
        } catch {
          // Si falla el reinicio automatico, queda el boton manual en UpdateModal
        }
      }, 650);
    }

    if (nativeOtaError) {
      setIsDownloading(false);
      setHasUpdateError(true);
      setShowUpdateModal(true);
    }
  }, [nativeOtaDownloading, nativeOtaPending, nativeOtaProgress, nativeOtaError, progressAnim]);

  const checkAndFetchOTA = useCallback(async (manual = false) => {
    if (__DEV__) {
      return { status: 'dev' };
    }
    const now = Date.now();
    if (!manual && now - lastOtaCheckRef.current < 180000) {
      return { status: 'throttled' };
    }
    lastOtaCheckRef.current = now;

    let updateWasAvailable = false;
    try {
      setHasUpdateError(false);
      const update = await Promise.race([
        Updates.checkForUpdateAsync(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 12000)),
      ]);
      if (update.isAvailable) {
        updateWasAvailable = true;
        setShowUpdateModal(true);
        setIsDownloading(true);
        setIsUpdatePending(false);
        setDownloadProgress(0.35);
        progressAnim.setValue(0.35);

        await Promise.race([
          Updates.fetchUpdateAsync(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('fetch_timeout')), 25000)),
        ]);

        setDownloadProgress(1);
        Animated.timing(progressAnim, { toValue: 1, duration: 350, useNativeDriver: false }).start();
        setIsDownloading(false);
        setIsUpdatePending(true);

        // Aplicar automaticamente sin obligar al usuario a tocar nada
        setTimeout(async () => {
          try {
            await Updates.reloadAsync();
          } catch {
            // Si falla el reinicio automatico, queda el boton Reiniciar / Descargar manualmente
          }
        }, 750);

        return { status: 'updated' };
      }
      return { status: 'up_to_date' };
    } catch (e) {
      console.log('Update check error:', e?.message);
      setIsDownloading(false);
      setIsUpdatePending(false);
      if (updateWasAvailable || manual) {
        setHasUpdateError(true);
        setShowUpdateModal(true);
      }
      return { status: 'error', message: e?.message };
    }
  }, [progressAnim]);

  useEffect(() => {
    (async () => {
      const [pPrivacy, pCookies, savedTheme, savedDarkMode, christmasPromptSeen, financePromoHideUntil] = await Promise.all([
        AsyncStorage.getItem(PRIVACY_KEY),
        AsyncStorage.getItem(COOKIE_KEY),
        AsyncStorage.getItem(THEME_KEY),
        AsyncStorage.getItem(DARK_MODE_KEY),
        AsyncStorage.getItem(CHRISTMAS_PROMPT_KEY),
        AsyncStorage.getItem(FINANCE_PROMO_HIDE_UNTIL_KEY),
      ]);

      if (!pPrivacy) setShowPrivacy(true);
      else if (!pCookies) setShowCookies(true);

      if (!christmasPromptSeen) {
        setShowChristmasPrompt(true);
      }

      const promoHideUntilTs = financePromoHideUntil ? parseInt(financePromoHideUntil, 10) : 0;
      if (!promoHideUntilTs || Date.now() > promoHideUntilTs) {
        setShowFinancePromo(true);
      }

      if (savedTheme && THEMES[savedTheme]) setActiveThemeKey(savedTheme);
      if (savedDarkMode !== null) setDarkMode(savedDarkMode === 'true');

      checkAndFetchOTA(false);

      // Comprobar si existe una nueva version nativa del APK (ej. versionCode 6)
      if (Platform.OS === 'android' && !__DEV__) {
        try {
          const [res, ackedStr] = await Promise.all([
            axios.get('https://tasas-backend.onrender.com/api/app-version', { timeout: 8000 }),
            AsyncStorage.getItem(ACKED_NATIVE_BUILD_KEY),
          ]);
          const info = res.data;
          const nativeBuild = parseInt(String(Constants.nativeBuildVersion || '0'), 10) || 0;
          const ackedBuild = parseInt(String(ackedStr || '0'), 10) || 0;
          const currentBuild = nativeBuild > 0 ? nativeBuild : ackedBuild;

          if (info && Number(info.latestBuild) > currentBuild) {
            setNativeUpdateInfo({
              ...info,
              currentBuild: currentBuild || 4,
              forceUpdate: Boolean(info.forceUpdate || (nativeBuild > 0 && nativeBuild < Number(info.minBuild || 0))),
            });
            setShowNativeUpdate(true);
          }
        } catch (e) {
          console.log('Native version check skipped:', e?.message);
        }
      }
    })();

    const unsubscribeTelemetry = subscribeAppOpenTracking();

    let prevAppState = AppState.currentState;
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (prevAppState && /inactive|background/.test(prevAppState) && nextState === 'active') {
        checkAndFetchOTA(false);
      }
      prevAppState = nextState;
    });

    try {
      const oneSignalAppId = Constants.expoConfig?.extra?.onesignalAppId || 'd2b69155-b19c-4d4f-a417-b7f2dfd63fe8';
      if (__DEV__) {
        OneSignal.Debug.setLogLevel(LogLevel.Warn);
      }
      OneSignal.initialize(oneSignalAppId);
    } catch (e) {
      console.log('OneSignal init skipped:', e?.message);
    }

    return () => {
      unsubscribeTelemetry?.();
      appStateSub?.remove();
    };
  }, [checkAndFetchOTA]);

  useEffect(() => {
    if (!isAppReady || showPrivacy) return;

    const onForeground = (event) => {
      try {
        const notif = event.getNotification();
        notif.display();
        const type = notif?.additionalData?.type;
        if (type === 'app_update') {
          checkAndFetchOTA(false);
        }
      } catch (e) {
        console.log('Notification display error:', e?.message);
      }
      onRefresh?.();
    };

    const onClick = (event) => {
      const type = event?.notification?.additionalData?.type;
      onRefresh?.();
      if (type === 'app_update') {
        checkAndFetchOTA(true);
      } else if (type === 'bcv_usd' || type === 'bcv_eur' || type === 'binance_p2p') {
        setActiveTab('alerts');
      }
    };

    try {
      OneSignal.Notifications.requestPermission(true).catch(() => {});
      OneSignal.User.pushSubscription.optIn();
      OneSignal.Notifications.addEventListener('foregroundWillDisplay', onForeground);
      OneSignal.Notifications.addEventListener('click', onClick);
    } catch (e) {
      console.log('OneSignal listeners error:', e?.message);
    }

    return () => {
      try {
        OneSignal.Notifications.removeEventListener('foregroundWillDisplay', onForeground);
        OneSignal.Notifications.removeEventListener('click', onClick);
      } catch {}
    };
  }, [isAppReady, showPrivacy, checkAndFetchOTA, onRefresh]);

  const onSplashFinish = useCallback(async () => {
    setIsAppReady(true);
    try {
      await SplashScreen.hideAsync();
    } catch (e) {
      console.log('Error hiding splash:', e?.message);
    }
  }, []);

  const handleToggleDarkMode = (value) => {
    setDarkMode(value);
    AsyncStorage.setItem(DARK_MODE_KEY, String(value));
  };

  const handleAcceptPrivacy = async () => {
    await AsyncStorage.setItem(PRIVACY_KEY, 'true');
    setShowPrivacy(false);
    const cookies = await AsyncStorage.getItem(COOKIE_KEY);
    if (!cookies) setShowCookies(true);
  };

  const handleAcceptCookies = async () => {
    await AsyncStorage.setItem(COOKIE_KEY, 'true');
    setShowCookies(false);
  };

  const handleCloseGuide = async (dontShow7Days) => {
    setShowGuide(false);
    if (dontShow7Days) {
      await AsyncStorage.setItem(GUIDE_HIDE_UNTIL_KEY, String(Date.now() + SEVEN_DAYS_MS));
    } else {
      await AsyncStorage.removeItem(GUIDE_HIDE_UNTIL_KEY);
    }
  };

  const handleSelectConvert = (key, amount = '') => {
    setConverterSelection({ key, amount });
    setActiveTab('converter');
  };

  const handleSelectChristmasMode = async (modeKey) => {
    changeTheme(modeKey);
    setShowChristmasPrompt(false);
    await AsyncStorage.setItem(CHRISTMAS_PROMPT_KEY, 'true');
  };

  const handleKeepNormalMode = async () => {
    setShowChristmasPrompt(false);
    await AsyncStorage.setItem(CHRISTMAS_PROMPT_KEY, 'true');
  };

  const handleCloseFinancePromo = async (snooze7Days) => {
    setShowFinancePromo(false);
    if (snooze7Days) {
      await AsyncStorage.setItem(FINANCE_PROMO_HIDE_UNTIL_KEY, String(Date.now() + SEVEN_DAYS_MS));
    }
  };

  const currentTheme = THEMES[activeThemeKey] || THEMES.DEFAULT;
  const christmasOverride = CHRISTMAS_PALETTES[activeThemeKey]?.[darkMode ? 'dark' : 'light'] || null;
  const activeColors = {
    ...(darkMode ? DARK_PALETTE : LIGHT_PALETTE),
    ...(christmasOverride || {}),
    ...currentTheme
  };

  const changeTheme = (key) => {
    setActiveThemeKey(key);
    AsyncStorage.setItem(THEME_KEY, key);
  };

  if (!isAppReady) {
    return (
      <SafeAreaProvider>
        <ChristmasSplash onFinish={onSplashFinish} />
        <UpdateModal
          visible={showUpdateModal}
          isDownloading={isDownloading}
          downloadProgress={downloadProgress}
          isUpdatePending={isUpdatePending}
          hasUpdateError={hasUpdateError}
          progressAnim={progressAnim}
          activeColors={activeColors}
          theme={currentTheme}
          onRetry={() => checkAndFetchOTA(true)}
          onClose={() => { setShowUpdateModal(false); setHasUpdateError(false); }}
        />
      </SafeAreaProvider>
    );
  }

  if (showPrivacy) {
    return (
      <SafeAreaProvider>
        <PrivacyModal visible={true} onAccept={handleAcceptPrivacy} theme={activeColors} />
        <UpdateModal
          visible={showUpdateModal}
          isDownloading={isDownloading}
          downloadProgress={downloadProgress}
          isUpdatePending={isUpdatePending}
          hasUpdateError={hasUpdateError}
          progressAnim={progressAnim}
          activeColors={activeColors}
          theme={currentTheme}
          onRetry={() => checkAndFetchOTA(true)}
          onClose={() => { setShowUpdateModal(false); setHasUpdateError(false); }}
        />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: activeColors.bg }}>
        <StatusBar style={darkMode ? 'light' : 'dark'} backgroundColor="transparent" translucent={true} />

        <SafeAreaView style={{ flex: 1 }} edges={['top']}>
          <AppHeader
            lastUpdated={lastUpdated}
            isStale={isStale}
            activeColors={activeColors}
            setMenuVisible={() => setShowSettings(true)}
            onOpenAlerts={() => setActiveTab('alerts')}
            alertsCount={alerts.length}
            theme={currentTheme}
          />

          <BottomNav
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            activeColors={activeColors}
            theme={currentTheme}
            alertsCount={alerts.length}
            hasTriggeredTarget={Boolean(triggeredTarget)}
          />

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={currentTheme.primary}
                colors={[currentTheme.primary]}
              />
            }
          >
            {date ? (
              <Text style={[styles.dateBar, { color: activeColors.secondary }]}>{date}</Text>
            ) : null}

            {loading && !rates ? (
              <MarketSkeleton activeColors={activeColors} />
            ) : (
              <>
                {activeTab === 'market' && (
                  <MarketTab
                    rates={rates}
                    history={history}
                    valueDate={valueDate}
                    analytics={analytics}
                    triggeredTarget={triggeredTarget}
                    activeColors={activeColors}
                    theme={currentTheme}
                    onSelectConvert={handleSelectConvert}
                    onOpenAlerts={() => setActiveTab('alerts')}
                  />
                )}

                {activeTab === 'converter' && (
                  <ConverterTab
                    rates={rates}
                    selectedKey={converterSelection.key}
                    initialAmount={converterSelection.amount}
                    valueDate={valueDate}
                    activeColors={activeColors}
                    theme={currentTheme}
                  />
                )}

                {activeTab === 'finance' && (
                  <FinanceTab
                    rates={rates}
                    activeColors={activeColors}
                    theme={currentTheme}
                    refreshKey={financeRefreshKey}
                    onOpenManguangua={() => {
                      setShowManguanguaGreeting(false);
                      setShowManguangua(true);
                    }}
                  />
                )}

                {activeTab === 'charts' && (
                  <ChartsTab history={history} activeColors={activeColors} />
                )}

                {activeTab === 'alerts' && (
                  <AlertsTab
                    prefs={prefs}
                    onTogglePref={togglePref}
                    priceTarget={priceTarget}
                    onSavePriceTarget={savePriceTarget}
                    triggeredTarget={triggeredTarget}
                    alerts={alerts}
                    onRefreshAlerts={fetchAlerts}
                    onCheckUpdates={() => checkAndFetchOTA(true)}
                    activeColors={activeColors}
                    theme={currentTheme}
                  />
                )}
              </>
            )}
          </ScrollView>
        </SafeAreaView>

        {/* Boton flotante con avatar caricatura de Manguangua IA (oculto en Finanzas donde ya tiene su boton integrado) */}
        {activeTab !== 'finance' && (
        <View style={styles.manguanguaFabWrap} pointerEvents="box-none">
          {showManguanguaGreeting && (
            <View
              style={[
                styles.manguanguaBubble,
                {
                  backgroundColor: activeColors.surface || '#131722',
                  borderColor: currentTheme.primary + '55',
                },
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setShowManguanguaGreeting(false);
                  setShowManguangua(true);
                }}
                style={{ flex: 1 }}
              >
                <Text style={[styles.manguanguaBubbleTitle, { color: currentTheme.primary }]}>
                  Manguangua IA
                </Text>
                <Text style={[styles.manguanguaBubbleText, { color: activeColors.textDark }]}>
                  Hola, soy Manguangua. ¿En qué puedo ayudarte?
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowManguanguaGreeting(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={{ paddingLeft: 8 }}
              >
                <Ionicons name="close" size={15} color={activeColors.secondary} />
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => {
              setShowManguanguaGreeting(false);
              setShowManguangua(true);
            }}
            style={[
              styles.manguanguaFab,
              {
                borderColor: currentTheme.primary,
                shadowColor: currentTheme.primary,
              },
            ]}
          >
            <Image source={MANGUANGUA_AVATAR} style={styles.manguanguaFabImg} />
            <View style={[styles.manguanguaDot, { borderColor: activeColors.bg || '#090B10' }]} />
          </TouchableOpacity>
        </View>
        )}

        <ManguanguaModal
          visible={showManguangua}
          onClose={() => {
            setShowManguangua(false);
            setFinanceRefreshKey((k) => k + 1);
          }}
          onAction={(act) => {
            setShowManguangua(false);
            setFinanceRefreshKey((k) => k + 1);
            if (act?.tab) setActiveTab(act.tab);
            if (act?.openSettings) setShowSettings(true);
          }}
          rates={rates}
          history={history}
          valueDate={valueDate}
          analytics={analytics}
          lastUpdated={lastUpdated}
          activeColors={activeColors}
          theme={currentTheme}
        />

        <SettingsMenu
          visible={showSettings}
          onClose={() => setShowSettings(false)}
          activeColors={activeColors}
          darkMode={darkMode}
          toggleDarkMode={handleToggleDarkMode}
          activeThemeKey={activeThemeKey}
          changeTheme={changeTheme}
          theme={currentTheme}
          onOpenPrivacy={() => setShowPrivacy(true)}
          onOpenGuide={() => setShowGuide(true)}
          onOpenFinancePromo={() => setShowFinancePromo(true)}
          onCheckUpdates={() => checkAndFetchOTA(true)}
        />

        <AppGuideModal
          visible={showGuide}
          onClose={handleCloseGuide}
          activeColors={activeColors}
          theme={currentTheme}
        />

        <ChristmasModeModal
          visible={showChristmasPrompt && !showPrivacy}
          onSelectMode={handleSelectChristmasMode}
          onKeepAsIs={handleKeepNormalMode}
          activeColors={activeColors}
        />

        <FinanceComingSoonModal
          visible={showFinancePromo && !showPrivacy && !showChristmasPrompt && !showNativeUpdate}
          onClose={handleCloseFinancePromo}
          activeColors={activeColors}
          theme={currentTheme}
        />

        <NativeUpdateModal
          visible={showNativeUpdate && !showPrivacy}
          updateInfo={nativeUpdateInfo}
          installedBuild={nativeUpdateInfo?.currentBuild || Constants.nativeBuildVersion || 4}
          activeColors={activeColors}
          theme={currentTheme}
          onDownloadStarted={async () => {
            if (nativeUpdateInfo?.latestBuild) {
              await AsyncStorage.setItem(ACKED_NATIVE_BUILD_KEY, String(nativeUpdateInfo.latestBuild));
            }
          }}
          onAlreadyUpdated={async () => {
            if (nativeUpdateInfo?.latestBuild) {
              await AsyncStorage.setItem(ACKED_NATIVE_BUILD_KEY, String(nativeUpdateInfo.latestBuild));
            }
            setShowNativeUpdate(false);
          }}
          onClose={() => setShowNativeUpdate(false)}
        />

        {currentTheme.isChristmas && (
          <ChristmasSnow variant={currentTheme.snowVariant} />
        )}

        <PrivacyModal
          visible={showPrivacy}
          onClose={() => setShowPrivacy(false)}
          onAccept={handleAcceptPrivacy}
          theme={activeColors}
        />

        <UpdateModal
          visible={showUpdateModal}
          isDownloading={isDownloading}
          downloadProgress={downloadProgress}
          isUpdatePending={isUpdatePending}
          hasUpdateError={hasUpdateError}
          progressAnim={progressAnim}
          activeColors={activeColors}
          theme={currentTheme}
          onRetry={() => checkAndFetchOTA(true)}
          onClose={() => { setShowUpdateModal(false); setHasUpdateError(false); }}
        />

        {showCookies && (
          <View style={styles.cookieBanner}>
            <Text style={styles.cookieText}>Usamos almacenamiento local para guardar tus tasas y preferencias.</Text>
            <TouchableOpacity onPress={handleAcceptCookies} style={styles.cookieButton}>
              <Text style={styles.cookieButtonText}>Aceptar</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  ambientOrb: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 92,
  },
  dateBar: {
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  cookieBanner: {
    position: 'absolute',
    bottom: 20,
    left: 14,
    right: 14,
    backgroundColor: 'rgba(15, 23, 42, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.35)',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cookieText: {
    color: '#E2E8F0',
    fontSize: 12,
    flex: 1,
  },
  cookieButton: {
    backgroundColor: '#00E5FF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  cookieButtonText: {
    color: '#05070B',
    fontWeight: '900',
    fontSize: 12,
  },
  manguanguaFabWrap: {
    position: 'absolute',
    right: 16,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 60,
  },
  manguanguaBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 230,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  manguanguaBubbleTitle: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.4,
    marginBottom: 1,
  },
  manguanguaBubbleText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  manguanguaFab: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    backgroundColor: '#0B1220',
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 12,
    position: 'relative',
  },
  manguanguaFabImg: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  manguanguaDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#22C55E',
    borderWidth: 2,
  },
});
