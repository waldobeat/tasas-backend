import React, { useRef, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Share, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import Sparkline from './Sparkline';
import { formatNumber } from '../utils/helpers';

const MarketRateCard = ({
    id,
    title,
    subtitle,
    badge,
    rateValue,
    delta,
    sparkData,
    footerText,
    accentColor,
    iconName,
    onConvert,
}) => {
    const cardRef = useRef();
    const displayRate = formatNumber(rateValue);

    const handleShare = async () => {
        try {
            const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' });
            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(uri, {
                    mimeType: 'image/png',
                    dialogTitle: `Compartir ${title}`,
                    UTI: 'public.png'
                });
                return;
            }
        } catch (e) {
            console.log('Image share fallback:', e?.message);
        }

        try {
            await Share.share({
                message: `${title}: ${displayRate} Bs.\nConsulta BCV, Euro y Binance P2P en La Tasa.\nhttps://tasas-backend.onrender.com`
            });
        } catch {}
    };

    const hasDelta = delta && Number.isFinite(delta.pct) && Math.abs(delta.pct) >= 0.01;
    const isUp = delta ? delta.pct >= 0 : true;

    return (
        <View
            ref={cardRef}
            collapsable={false}
            style={[styles.rateCard, { borderColor: accentColor + '38' }]}
        >
            {/* Top row: Icon + Title + Delta + Share */}
            <View style={styles.cardTopRow}>
                <View style={styles.titleGroup}>
                    <View style={[styles.iconBox, { backgroundColor: accentColor + '1D', borderColor: accentColor + '45' }]}>
                        <Ionicons name={iconName} size={22} color={accentColor} />
                    </View>
                    <View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={styles.cardTitle}>{title}</Text>
                            <View style={[styles.tagPill, { backgroundColor: accentColor + '18' }]}>
                                <Text style={[styles.tagText, { color: accentColor }]}>{badge}</Text>
                            </View>
                        </View>
                        <Text style={styles.cardSubtitle}>{subtitle}</Text>
                    </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {hasDelta && (
                        <View style={[
                            styles.deltaPill,
                            { backgroundColor: isUp ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)' }
                        ]}>
                            <Ionicons
                                name={isUp ? 'trending-up' : 'trending-down'}
                                size={12}
                                color={isUp ? '#10B981' : '#EF4444'}
                            />
                            <Text style={{ color: isUp ? '#10B981' : '#EF4444', fontSize: 11, fontWeight: '800' }}>
                                {isUp ? '+' : ''}{delta.pct.toFixed(2)}%
                            </Text>
                        </View>
                    )}

                    <TouchableOpacity onPress={handleShare} style={styles.shareIconBtn}>
                        <Ionicons name="share-social-outline" size={18} color="#CBD5E1" />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Middle row: Price + Inline Sparkline */}
            <View style={styles.priceRow}>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.rateValue, { color: '#FFFFFF' }]}>
                        {displayRate}
                        <Text style={[styles.rateUnit, { color: accentColor }]}> Bs</Text>
                    </Text>
                </View>

                <Sparkline data={sparkData} color={accentColor} idSuffix={id} />
            </View>

            {/* Footer row: Info + Convert button */}
            <View style={styles.cardFooter}>
                <Text style={styles.footerInfo} numberOfLines={1}>{footerText}</Text>
                <TouchableOpacity
                    onPress={() => onConvert(id)}
                    style={[styles.convertBtn, { backgroundColor: accentColor + '20', borderColor: accentColor + '50' }]}
                >
                    <Ionicons name="calculator" size={15} color={accentColor} />
                    <Text style={[styles.convertBtnText, { color: accentColor }]}>CONVERTIR</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const MarketTab = ({
    rates,
    history,
    valueDate,
    analytics,
    triggeredTarget,
    onSelectConvert,
    onOpenAlerts,
}) => {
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
    const bcvSharePct = (bcvUsd > 0 && binanceUsd > 0)
        ? Math.min(95, Math.max(25, (bcvUsd / binanceUsd) * 100))
        : 80;

    const minBinance = rates?.binance?.usd?.min;
    const maxBinance = rates?.binance?.usd?.max;

    return (
        <View style={styles.container}>
            {/* Triggered Target Alert Banner */}
            {triggeredTarget && (
                <TouchableOpacity onPress={onOpenAlerts} style={styles.alertBanner}>
                    <Ionicons name="flash" size={18} color="#FDE68A" />
                    <View style={{ flex: 1 }}>
                        <Text style={styles.alertBannerTitle}>¡Meta de precio alcanzada!</Text>
                        <Text style={styles.alertBannerBody}>
                            {triggeredTarget.label}: {formatNumber(triggeredTarget.currentRate)} Bs (meta {formatNumber(triggeredTarget.targetVal)} Bs)
                        </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color="#FDE68A" />
                </TouchableOpacity>
            )}

            {/* Hero Spread / Brecha Card */}
            {spread && (
                <View style={styles.spreadHero}>
                    <View style={styles.spreadHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View style={styles.spreadIcon}>
                                <Ionicons name="analytics" size={18} color="#10B981" />
                            </View>
                            <View>
                                <Text style={styles.spreadLabel}>BRECHA CAMBIARIA</Text>
                                <Text style={styles.spreadSub}>Binance P2P vs Dólar BCV</Text>
                            </View>
                        </View>
                        <View style={styles.spreadPctBadge}>
                            <Text style={styles.spreadPctText}>+{spread.percentage.toFixed(2)}%</Text>
                        </View>
                    </View>

                    <View style={styles.spreadBarTrack}>
                        <View style={[styles.spreadBarFill, { width: `${bcvSharePct.toFixed(0)}%` }]} />
                    </View>

                    <View style={styles.spreadMetricsRow}>
                        <Text style={styles.spreadMetricText}>
                            Diferencia: <Text style={{ color: '#F8FAFC', fontWeight: '800' }}>{formatNumber(spread.diffBs)} Bs</Text>
                        </Text>
                        <Text style={styles.spreadMetricText}>
                            Por cada $100: <Text style={{ color: '#10B981', fontWeight: '800' }}>{formatNumber(spread.diffBs * 100)} Bs</Text>
                        </Text>
                    </View>
                </View>
            )}

            {/* Rate Cards */}
            {bcvUsd > 0 ? (
                <MarketRateCard
                    id="bcv-usd"
                    title="Dólar BCV"
                    subtitle="Banco Central de Venezuela"
                    badge="USD"
                    rateValue={bcvUsd}
                    delta={analytics?.deltas?.bcvUsd}
                    sparkData={sparkSeries.bcvUsd}
                    footerText={valueDate ? `Fecha Valor: ${valueDate}` : 'Tasa Oficial BCV'}
                    accentColor="#00E5FF"
                    iconName="logo-usd"
                    onConvert={onSelectConvert}
                />
            ) : null}

            {bcvEur > 0 ? (
                <MarketRateCard
                    id="bcv-eur"
                    title="Euro BCV"
                    subtitle="Banco Central de Venezuela"
                    badge="EUR"
                    rateValue={bcvEur}
                    delta={analytics?.deltas?.bcvEur}
                    sparkData={sparkSeries.bcvEur}
                    footerText={ratio ? `Relación EUR/USD: ${ratio.toFixed(4)}` : 'Tasa Oficial BCV'}
                    accentColor="#FB923C"
                    iconName="logo-euro"
                    onConvert={onSelectConvert}
                />
            ) : null}

            {binanceUsd > 0 ? (
                <MarketRateCard
                    id="binance-usd"
                    title="Binance P2P"
                    subtitle="Promedio Top 5 Mercado"
                    badge="USDT"
                    rateValue={binanceUsd}
                    delta={analytics?.deltas?.binanceUsd}
                    sparkData={sparkSeries.binance}
                    footerText={(minBinance && maxBinance)
                        ? `Rango: ${formatNumber(minBinance)} - ${formatNumber(maxBinance)} Bs`
                        : 'Mercado P2P en Tiempo Real'}
                    accentColor="#F0B90B"
                    iconName="swap-vertical"
                    onConvert={onSelectConvert}
                />
            ) : null}

            {/* Quick Amounts Reference Strip */}
            {(bcvUsd > 0 || binanceUsd > 0) && (
                <View style={styles.quickTableCard}>
                    <Text style={styles.quickTableTitle}>REFERENCIA RÁPIDA HOY</Text>
                    <View style={styles.quickRowHeader}>
                        <Text style={[styles.quickCol, { color: '#94A3B8' }]}>Monto</Text>
                        <Text style={[styles.quickCol, { color: '#00E5FF', textAlign: 'right' }]}>BCV</Text>
                        <Text style={[styles.quickCol, { color: '#F0B90B', textAlign: 'right' }]}>Binance</Text>
                    </View>
                    {[5, 10, 20, 50, 100].map(amt => (
                        <TouchableOpacity
                            key={amt}
                            onPress={() => onSelectConvert('bcv-usd', String(amt))}
                            style={styles.quickRow}
                        >
                            <Text style={[styles.quickCol, { color: '#F8FAFC', fontWeight: '800' }]}>${amt}</Text>
                            <Text style={[styles.quickCol, { color: '#E2E8F0', textAlign: 'right' }]}>
                                {bcvUsd > 0 ? `${formatNumber(amt * bcvUsd)} Bs` : '--'}
                            </Text>
                            <Text style={[styles.quickCol, { color: '#FDE68A', textAlign: 'right', fontWeight: '700' }]}>
                                {binanceUsd > 0 ? `${formatNumber(amt * binanceUsd)} Bs` : '--'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            <TouchableOpacity onPress={() => Linking.openURL('https://www.bcv.org.ve')} style={styles.sourceLink}>
                <Text style={styles.sourceLinkText}>Fuente oficial: bcv.org.ve</Text>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        gap: 14,
    },
    alertBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: 'rgba(245, 158, 11, 0.16)',
        borderWidth: 1,
        borderColor: 'rgba(251, 191, 36, 0.5)',
        borderRadius: 16,
        padding: 14,
    },
    alertBannerTitle: {
        color: '#FDE68A',
        fontSize: 13,
        fontWeight: '800',
    },
    alertBannerBody: {
        color: '#F8FAFC',
        fontSize: 12,
        marginTop: 2,
    },
    spreadHero: {
        backgroundColor: 'rgba(16, 185, 129, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(16, 185, 129, 0.3)',
        borderRadius: 20,
        padding: 16,
        gap: 12,
    },
    spreadHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    spreadIcon: {
        width: 36,
        height: 36,
        borderRadius: 12,
        backgroundColor: 'rgba(16, 185, 129, 0.16)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    spreadLabel: {
        color: '#34D399',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.2,
    },
    spreadSub: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 1,
    },
    spreadPctBadge: {
        backgroundColor: 'rgba(16, 185, 129, 0.2)',
        borderWidth: 1,
        borderColor: 'rgba(16, 185, 129, 0.45)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
    },
    spreadPctText: {
        color: '#34D399',
        fontSize: 16,
        fontWeight: '900',
    },
    spreadBarTrack: {
        height: 7,
        borderRadius: 999,
        backgroundColor: 'rgba(240, 185, 11, 0.35)',
        overflow: 'hidden',
    },
    spreadBarFill: {
        height: '100%',
        borderRadius: 999,
        backgroundColor: '#00E5FF',
    },
    spreadMetricsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    spreadMetricText: {
        color: '#94A3B8',
        fontSize: 12,
    },
    rateCard: {
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderRadius: 22,
        padding: 18,
        gap: 14,
    },
    cardTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 8,
    },
    titleGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1,
    },
    iconBox: {
        width: 44,
        height: 44,
        borderRadius: 14,
        borderWidth: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardTitle: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '800',
    },
    tagPill: {
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 6,
    },
    tagText: {
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 0.6,
    },
    cardSubtitle: {
        color: '#7C8BA1',
        fontSize: 12,
        marginTop: 2,
    },
    deltaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
    },
    shareIconBtn: {
        width: 32,
        height: 32,
        borderRadius: 10,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    priceRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    rateValue: {
        fontSize: 33,
        fontWeight: '900',
        letterSpacing: -1,
    },
    rateUnit: {
        fontSize: 17,
        fontWeight: '800',
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 10,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.06)',
    },
    footerInfo: {
        flex: 1,
        color: '#7C8BA1',
        fontSize: 12,
    },
    convertBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        borderWidth: 1,
    },
    convertBtnText: {
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 0.8,
    },
    quickTableCard: {
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        borderRadius: 20,
        padding: 16,
    },
    quickTableTitle: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.2,
        marginBottom: 10,
    },
    quickRowHeader: {
        flexDirection: 'row',
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.08)',
    },
    quickRow: {
        flexDirection: 'row',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.04)',
    },
    quickCol: {
        flex: 1,
        fontSize: 13,
    },
    sourceLink: {
        paddingVertical: 10,
        alignItems: 'center',
    },
    sourceLinkText: {
        color: '#64748B',
        fontSize: 12,
        textDecorationLine: 'underline',
    },
});

export default MarketTab;
