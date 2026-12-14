import React, { useRef, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Share, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import Sparkline from './Sparkline';
import AirtmPromoCard from './AirtmPromoCard';
import FinanceComingSoonCard from './FinanceComingSoonCard';
import { formatNumber } from '../utils/helpers';

const MarketTab = ({
    rates,
    history,
    valueDate,
    analytics,
    triggeredTarget,
    activeColors,
    theme,
    onSelectConvert,
    onOpenAlerts,
}) => {
    const heroRef = useRef();
    const [quickMode, setQuickMode] = useState('bcv'); // 'bcv' | 'binance'

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const border = activeColors?.border || 'rgba(255,255,255,0.07)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    const bcvUsd = parseFloat(rates?.bdv?.usd?.rate) || 0;
    const bcvEur = parseFloat(rates?.bdv?.eur?.rate) || 0;
    const binanceUsd = parseFloat(rates?.binance?.usd?.rate) || 0;

    const sparkSeries = useMemo(() => {
        const list = history || [];
        return {
            bcvUsd: list.map(i => parseFloat(i?.rates?.bdv?.usd?.rate)),
            bcvEur: list.map(i => parseFloat(i?.rates?.bdv?.eur?.rate)),
            binance: list.map(i => parseFloat(i?.rates?.binance?.usd?.rate)),
        };
    }, [history]);

    const spread = analytics?.spread;
    const ratio = analytics?.eurUsdRatio;
    const usdDelta = analytics?.deltas?.bcvUsd;
    const eurDelta = analytics?.deltas?.bcvEur;
    const binDelta = analytics?.deltas?.binanceUsd;

    const handleShareHero = async () => {
        try {
            const uri = await captureRef(heroRef, { format: 'png', quality: 1, result: 'tmpfile' });
            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(uri, {
                    mimeType: 'image/png',
                    dialogTitle: 'Compartir tasas de hoy',
                    UTI: 'public.png'
                });
                return;
            }
        } catch (e) {
            console.log('Share image fallback:', e?.message);
        }

        try {
            await Share.share({
                message: `Tasas de hoy en La Tasa:\nDólar BCV: ${formatNumber(bcvUsd)} Bs\nEuro BCV: ${formatNumber(bcvEur)} Bs\nBinance P2P: ${formatNumber(binanceUsd)} Bs`
            });
        } catch {}
    };

    const renderDeltaPill = (delta) => {
        if (!delta || !Number.isFinite(delta.pct) || Math.abs(delta.pct) < 0.01) return null;
        const up = delta.pct >= 0;
        const fg = up ? '#22C55E' : '#EF4444';
        const bg = up ? 'rgba(34, 197, 94, 0.14)' : 'rgba(239, 68, 68, 0.14)';
        return (
            <View style={[styles.deltaChip, { backgroundColor: bg }]}>
                <Ionicons name={up ? 'arrow-up' : 'arrow-down'} size={11} color={fg} />
                <Text style={{ color: fg, fontSize: 11, fontWeight: '700' }}>
                    {Math.abs(delta.pct).toFixed(2)}%
                </Text>
            </View>
        );
    };

    const quickBaseRate = quickMode === 'bcv' ? bcvUsd : binanceUsd;
    const quickColor = quickMode === 'bcv' ? '#38BDF8' : '#FACC15';

    return (
        <View style={styles.container}>
            {/* Triggered Target Alert Banner */}
            {triggeredTarget && (
                <TouchableOpacity
                    onPress={onOpenAlerts}
                    style={[styles.alertPillBanner, { backgroundColor: 'rgba(245, 158, 11, 0.14)', borderColor: 'rgba(245, 158, 11, 0.35)' }]}
                >
                    <Ionicons name="sparkles" size={16} color="#FBBF24" />
                    <Text style={[styles.alertBannerText, { color: textMain }]} numberOfLines={1}>
                        Meta alcanzada: {triggeredTarget.label} en {formatNumber(triggeredTarget.currentRate)} Bs
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color="#FBBF24" />
                </TouchableOpacity>
            )}

            {/* Hero Primary Rate Card (BCV USD) */}
            <View
                ref={heroRef}
                collapsable={false}
                style={[styles.heroCard, { backgroundColor: surface, borderColor: border }]}
            >
                <View style={styles.heroTopRow}>
                    <View style={styles.heroBadgeGroup}>
                        <View style={[styles.currencyDot, { backgroundColor: 'rgba(56, 189, 248, 0.16)' }]}>
                            <Ionicons name="logo-usd" size={17} color="#38BDF8" />
                        </View>
                        <View>
                            <Text style={[styles.heroLabel, { color: textMain }]}>Dólar oficial</Text>
                            <Text style={[styles.heroSub, { color: textSub }]}>Banco Central de Venezuela</Text>
                        </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {renderDeltaPill(usdDelta)}
                        <TouchableOpacity
                            onPress={handleShareHero}
                            style={[styles.miniCircleBtn, { backgroundColor: surfaceAlt }]}
                        >
                            <Ionicons name="share-outline" size={16} color={textMain} />
                        </TouchableOpacity>
                    </View>
                </View>

                <View style={styles.heroMidRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.heroPrice, { color: textMain }]} numberOfLines={1} adjustsFontSizeToFit>
                            {bcvUsd > 0 ? formatNumber(bcvUsd) : '--'}
                            <Text style={[styles.heroCurrency, { color: textSub }]}> Bs</Text>
                        </Text>
                        {valueDate ? (
                            <View style={[styles.dateChip, { backgroundColor: surfaceAlt }]}>
                                <Ionicons name="calendar-outline" size={12} color={accent} />
                                <Text style={[styles.dateChipText, { color: textSub }]}>{valueDate}</Text>
                            </View>
                        ) : null}
                    </View>

                    <Sparkline data={sparkSeries.bcvUsd} color="#38BDF8" width={100} height={44} idSuffix="hero-usd" />
                </View>

                <View style={styles.heroActions}>
                    <TouchableOpacity
                        onPress={() => onSelectConvert('bcv-usd')}
                        style={[styles.primaryPillBtn, { backgroundColor: accent }]}
                    >
                        <Ionicons name="swap-horizontal" size={16} color="#090B10" />
                        <Text style={styles.primaryPillText}>Convertir USD</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        onPress={() => onSelectConvert('binance-usd')}
                        style={[styles.secondaryPillBtn, { backgroundColor: surfaceAlt }]}
                    >
                        <Text style={[styles.secondaryPillText, { color: textMain }]}>Ir a Binance</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* 2-Column Modern Bento Row: Euro BCV & Binance P2P */}
            <View style={styles.bentoRow}>
                {/* Euro BCV Tile */}
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => onSelectConvert('bcv-eur')}
                    style={[styles.bentoTile, { backgroundColor: surface, borderColor: border }]}
                >
                    <View style={styles.tileTop}>
                        <View style={[styles.tileIcon, { backgroundColor: 'rgba(251, 146, 60, 0.15)' }]}>
                            <Ionicons name="logo-euro" size={16} color="#FB923C" />
                        </View>
                        {renderDeltaPill(eurDelta)}
                    </View>

                    <Text style={[styles.tileTitle, { color: textSub }]}>Euro BCV</Text>
                    <Text style={[styles.tilePrice, { color: textMain }]} numberOfLines={1} adjustsFontSizeToFit>
                        {bcvEur > 0 ? `${formatNumber(bcvEur)}` : '--'}
                        <Text style={{ fontSize: 13, color: textSub, fontWeight: '600' }}> Bs</Text>
                    </Text>

                    <View style={styles.tileSpark}>
                        <Sparkline data={sparkSeries.bcvEur} color="#FB923C" width={118} height={32} idSuffix="bento-eur" />
                    </View>

                    <Text style={[styles.tileMeta, { color: textSub }]}>
                        {ratio ? `1 EUR = ${ratio.toFixed(2)} USD` : 'Oficial BCV'}
                    </Text>
                </TouchableOpacity>

                {/* Binance P2P Tile */}
                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => onSelectConvert('binance-usd')}
                    style={[styles.bentoTile, { backgroundColor: surface, borderColor: border }]}
                >
                    <View style={styles.tileTop}>
                        <View style={[styles.tileIcon, { backgroundColor: 'rgba(250, 204, 21, 0.15)' }]}>
                            <Ionicons name="flash" size={16} color="#FACC15" />
                        </View>
                        {renderDeltaPill(binDelta)}
                    </View>

                    <Text style={[styles.tileTitle, { color: textSub }]}>Binance P2P</Text>
                    <Text style={[styles.tilePrice, { color: textMain }]} numberOfLines={1} adjustsFontSizeToFit>
                        {binanceUsd > 0 ? `${formatNumber(binanceUsd)}` : '--'}
                        <Text style={{ fontSize: 13, color: textSub, fontWeight: '600' }}> Bs</Text>
                    </Text>

                    <View style={styles.tileSpark}>
                        <Sparkline data={sparkSeries.binance} color="#FACC15" width={118} height={32} idSuffix="bento-bin" />
                    </View>

                    <Text style={[styles.tileMeta, { color: textSub }]} numberOfLines={1}>
                        Promedio USDT
                    </Text>
                </TouchableOpacity>
            </View>

            {/* Clean Spread / Brecha Card */}
            {spread && (
                <View style={[styles.spreadCard, { backgroundColor: surface, borderColor: border }]}>
                    <View style={styles.spreadTop}>
                        <View>
                            <Text style={[styles.spreadTitle, { color: textMain }]}>Brecha cambiaria</Text>
                            <Text style={[styles.spreadSub, { color: textSub }]}>
                                Diferencia Binance vs BCV · {formatNumber(spread.diffBs)} Bs
                            </Text>
                        </View>
                        <View style={[styles.spreadBadge, { backgroundColor: 'rgba(52, 211, 153, 0.14)' }]}>
                            <Text style={styles.spreadBadgeText}>+{spread.percentage.toFixed(2)}%</Text>
                        </View>
                    </View>

                    <View style={[styles.barTrack, { backgroundColor: surfaceAlt }]}>
                        <View style={[
                            styles.barFill,
                            { width: `${Math.min(92, Math.max(30, (bcvUsd / binanceUsd) * 100)).toFixed(0)}%`, backgroundColor: accent }
                        ]} />
                    </View>

                    <Text style={[styles.spreadFoot, { color: textSub }]}>
                        Por cada $100 la diferencia es de <Text style={{ color: textMain, fontWeight: '700' }}>{formatNumber(spread.diffBs * 100)} Bs</Text>
                    </Text>
                </View>
            )}

            {/* Quick Conversion Horizontal Strip */}
            {quickBaseRate > 0 && (
                <View style={styles.quickSection}>
                    <View style={styles.quickHeader}>
                        <Text style={[styles.sectionTitle, { color: textMain }]}>Equivalencias rápidas</Text>
                        <View style={[styles.segmentWrap, { backgroundColor: surface }]}>
                            <TouchableOpacity
                                onPress={() => setQuickMode('bcv')}
                                style={[styles.segmentBtn, quickMode === 'bcv' && { backgroundColor: surfaceAlt }]}
                            >
                                <Text style={[styles.segmentText, { color: quickMode === 'bcv' ? '#38BDF8' : textSub }]}>BCV</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={() => setQuickMode('binance')}
                                style={[styles.segmentBtn, quickMode === 'binance' && { backgroundColor: surfaceAlt }]}
                            >
                                <Text style={[styles.segmentText, { color: quickMode === 'binance' ? '#FACC15' : textSub }]}>Binance</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickScroll}>
                        {[5, 10, 20, 50, 100].map(amt => (
                            <TouchableOpacity
                                key={amt}
                                onPress={() => onSelectConvert(quickMode === 'bcv' ? 'bcv-usd' : 'binance-usd', String(amt))}
                                style={[styles.quickChipCard, { backgroundColor: surface, borderColor: border }]}
                            >
                                <Text style={[styles.quickUsd, { color: quickColor }]}>${amt}</Text>
                                <Text style={[styles.quickBs, { color: textMain }]}>
                                    {formatNumber(amt * quickBaseRate)} Bs
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>
            )}

            <FinanceComingSoonCard activeColors={activeColors} theme={theme} />

            <AirtmPromoCard activeColors={activeColors} />

            <TouchableOpacity onPress={() => Linking.openURL('https://www.bcv.org.ve')} style={styles.sourceWrap}>
                <Text style={[styles.sourceText, { color: textSub }]}>Datos oficiales de bcv.org.ve</Text>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        gap: 14,
    },
    alertPillBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderWidth: 1,
        borderRadius: 16,
        paddingHorizontal: 14,
        paddingVertical: 11,
    },
    alertBannerText: {
        flex: 1,
        fontSize: 12.5,
        fontWeight: '600',
    },
    heroCard: {
        borderRadius: 28,
        borderWidth: 1,
        padding: 20,
        gap: 16,
    },
    heroTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    heroBadgeGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    currencyDot: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
    },
    heroLabel: {
        fontSize: 15,
        fontWeight: '700',
    },
    heroSub: {
        fontSize: 11.5,
        marginTop: 1,
    },
    miniCircleBtn: {
        width: 34,
        height: 34,
        borderRadius: 17,
        justifyContent: 'center',
        alignItems: 'center',
    },
    deltaChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
    },
    heroMidRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    heroPrice: {
        fontSize: 36,
        fontWeight: '800',
        letterSpacing: -1.2,
    },
    heroCurrency: {
        fontSize: 18,
        fontWeight: '600',
    },
    dateChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        marginTop: 8,
    },
    dateChipText: {
        fontSize: 11,
        fontWeight: '600',
    },
    heroActions: {
        flexDirection: 'row',
        gap: 10,
    },
    primaryPillBtn: {
        flex: 1.3,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        paddingVertical: 13,
        borderRadius: 16,
    },
    primaryPillText: {
        color: '#090B10',
        fontSize: 14,
        fontWeight: '800',
    },
    secondaryPillBtn: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 13,
        borderRadius: 16,
    },
    secondaryPillText: {
        fontSize: 13.5,
        fontWeight: '700',
    },
    bentoRow: {
        flexDirection: 'row',
        gap: 12,
    },
    bentoTile: {
        flex: 1,
        borderRadius: 24,
        borderWidth: 1,
        padding: 16,
        gap: 6,
    },
    tileTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 4,
    },
    tileIcon: {
        width: 32,
        height: 32,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    tileTitle: {
        fontSize: 12.5,
        fontWeight: '600',
    },
    tilePrice: {
        fontSize: 22,
        fontWeight: '800',
        letterSpacing: -0.6,
    },
    tileSpark: {
        marginVertical: 4,
        alignItems: 'flex-start',
    },
    tileMeta: {
        fontSize: 11,
        fontWeight: '500',
    },
    spreadCard: {
        borderRadius: 24,
        borderWidth: 1,
        padding: 18,
        gap: 12,
    },
    spreadTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    spreadTitle: {
        fontSize: 15,
        fontWeight: '700',
    },
    spreadSub: {
        fontSize: 12,
        marginTop: 2,
    },
    spreadBadge: {
        paddingHorizontal: 11,
        paddingVertical: 5,
        borderRadius: 999,
    },
    spreadBadgeText: {
        color: '#34D399',
        fontSize: 14,
        fontWeight: '800',
    },
    barTrack: {
        height: 6,
        borderRadius: 999,
        overflow: 'hidden',
    },
    barFill: {
        height: '100%',
        borderRadius: 999,
    },
    spreadFoot: {
        fontSize: 12,
    },
    quickSection: {
        gap: 10,
        marginTop: 2,
    },
    quickHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 2,
    },
    sectionTitle: {
        fontSize: 15,
        fontWeight: '700',
    },
    segmentWrap: {
        flexDirection: 'row',
        padding: 3,
        borderRadius: 12,
    },
    segmentBtn: {
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 9,
    },
    segmentText: {
        fontSize: 12,
        fontWeight: '700',
    },
    quickScroll: {
        gap: 10,
        paddingRight: 8,
    },
    quickChipCard: {
        borderRadius: 18,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 12,
        minWidth: 116,
        gap: 4,
    },
    quickUsd: {
        fontSize: 13,
        fontWeight: '800',
    },
    quickBs: {
        fontSize: 15,
        fontWeight: '700',
    },
    sourceWrap: {
        alignItems: 'center',
        paddingVertical: 8,
    },
    sourceText: {
        fontSize: 11.5,
    },
});

export default MarketTab;
