import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { formatNumber } from '../utils/helpers';

const screenWidth = Dimensions.get('window').width;

const SERIES = [
    { key: 'bcv-usd', label: 'BCV USD', color: '#00E5FF' },
    { key: 'bcv-eur', label: 'BCV EUR', color: '#FB923C' },
    { key: 'binance-usd', label: 'Binance P2P', color: '#F0B90B' },
];

const RANGES = [
    { key: '7', label: '7D', limit: 7 },
    { key: '14', label: '14D', limit: 14 },
    { key: 'all', label: 'Todo', limit: 100 },
];

const ChartsTab = ({ history = [] }) => {
    const [activeSeries, setActiveSeries] = useState('bcv-usd');
    const [activeRange, setActiveRange] = useState('14');
    const [selectedPoint, setSelectedPoint] = useState(null);

    const seriesMeta = SERIES.find(s => s.key === activeSeries) || SERIES[0];
    const rangeLimit = RANGES.find(r => r.key === activeRange)?.limit || 14;

    const { chartPoints, stats, tableRows } = useMemo(() => {
        const sorted = [...(history || [])].sort((a, b) => {
            const da = a.date || a.timestamp || '';
            const db = b.date || b.timestamp || '';
            return da.localeCompare(db);
        });

        const uniqueMap = new Map();
        sorted.forEach(item => {
            const dateKey = item.date || (item.timestamp ? item.timestamp.split('T')[0] : null);
            if (dateKey) uniqueMap.set(dateKey, item);
        });
        const unique = Array.from(uniqueMap.values());

        const extractRate = (item) => {
            if (activeSeries === 'bcv-usd') return parseFloat(item?.rates?.bdv?.usd?.rate) || 0;
            if (activeSeries === 'bcv-eur') return parseFloat(item?.rates?.bdv?.eur?.rate) || 0;
            return parseFloat(item?.rates?.binance?.usd?.rate) || 0;
        };

        const filtered = unique
            .map(item => {
                const date = item.date || (item.timestamp ? item.timestamp.split('T')[0] : '');
                return {
                    date,
                    fullDate: item.value_date || date,
                    rate: extractRate(item),
                    usd: parseFloat(item?.rates?.bdv?.usd?.rate) || 0,
                    eur: parseFloat(item?.rates?.bdv?.eur?.rate) || 0,
                    binance: parseFloat(item?.rates?.binance?.usd?.rate) || 0,
                };
            })
            .filter(p => p.date && p.rate > 0)
            .slice(-rangeLimit);

        if (filtered.length === 0) {
            return { chartPoints: [], stats: null, tableRows: [] };
        }

        const vals = filtered.map(p => p.rate);
        const min = Math.min(...vals);
        const max = Math.max(...vals);
        const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
        const first = vals[0];
        const last = vals[vals.length - 1];
        const deltaPct = first > 0 ? ((last - first) / first) * 100 : 0;

        const labelStep = Math.max(1, Math.ceil(filtered.length / 5));
        const labeled = filtered.map((p, idx) => ({
            ...p,
            shortLabel: (idx === 0 || idx === filtered.length - 1 || idx % labelStep === 0)
                ? p.date.slice(5)
                : '',
        }));

        return {
            chartPoints: labeled,
            stats: { min, max, avg, deltaPct },
            tableRows: [...unique].reverse().slice(0, 12),
        };
    }, [history, activeSeries, rangeLimit]);

    return (
        <View style={styles.container}>
            {/* Series & Range Controls */}
            <View style={styles.controlsCard}>
                <View style={styles.pillsRow}>
                    {SERIES.map(s => {
                        const active = s.key === activeSeries;
                        return (
                            <TouchableOpacity
                                key={s.key}
                                onPress={() => {
                                    setActiveSeries(s.key);
                                    setSelectedPoint(null);
                                }}
                                style={[
                                    styles.pill,
                                    active && { backgroundColor: s.color + '20', borderColor: s.color }
                                ]}
                            >
                                <Text style={[styles.pillText, { color: active ? s.color : '#94A3B8' }]}>
                                    {s.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <View style={styles.rangeRow}>
                    {RANGES.map(r => {
                        const active = r.key === activeRange;
                        return (
                            <TouchableOpacity
                                key={r.key}
                                onPress={() => {
                                    setActiveRange(r.key);
                                    setSelectedPoint(null);
                                }}
                                style={[
                                    styles.rangeChip,
                                    active && { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.3)' }
                                ]}
                            >
                                <Text style={[styles.rangeText, { color: active ? '#F8FAFC' : '#7C8BA1' }]}>
                                    {r.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {/* KPI Stats */}
            {stats && (
                <View style={styles.statsGrid}>
                    <View style={styles.statBox}>
                        <Text style={styles.statLabel}>MÍNIMO</Text>
                        <Text style={styles.statValue}>{formatNumber(stats.min)} Bs</Text>
                    </View>
                    <View style={styles.statBox}>
                        <Text style={styles.statLabel}>MÁXIMO</Text>
                        <Text style={styles.statValue}>{formatNumber(stats.max)} Bs</Text>
                    </View>
                    <View style={styles.statBox}>
                        <Text style={styles.statLabel}>VARIACIÓN</Text>
                        <Text style={[
                            styles.statValue,
                            { color: stats.deltaPct >= 0 ? '#10B981' : '#EF4444' }
                        ]}>
                            {stats.deltaPct >= 0 ? '+' : ''}{stats.deltaPct.toFixed(2)}%
                        </Text>
                    </View>
                </View>
            )}

            {/* Main Interactive Chart */}
            <View style={styles.chartCard}>
                <View style={styles.chartHeader}>
                    <View>
                        <Text style={styles.chartTitle}>Tendencia {seriesMeta.label}</Text>
                        <Text style={styles.chartSub}>Toca un punto para ver la tasa exacta</Text>
                    </View>
                    {selectedPoint && (
                        <View style={[styles.tooltipBadge, { borderColor: seriesMeta.color + '60' }]}>
                            <Text style={styles.tooltipDate}>{selectedPoint.date}</Text>
                            <Text style={[styles.tooltipVal, { color: seriesMeta.color }]}>
                                {formatNumber(selectedPoint.rate)} Bs
                            </Text>
                        </View>
                    )}
                </View>

                {chartPoints.length > 0 ? (
                    <LineChart
                        data={{
                            labels: chartPoints.map(p => p.shortLabel),
                            datasets: [{ data: chartPoints.map(p => p.rate) }]
                        }}
                        width={screenWidth - 48}
                        height={215}
                        bezier={chartPoints.length > 1}
                        withInnerLines={true}
                        withOuterLines={false}
                        withVerticalLines={false}
                        chartConfig={{
                            backgroundColor: 'transparent',
                            backgroundGradientFrom: '#0C1220',
                            backgroundGradientTo: '#0C1220',
                            backgroundGradientFromOpacity: 0,
                            backgroundGradientToOpacity: 0,
                            decimalPlaces: 2,
                            color: () => seriesMeta.color,
                            labelColor: () => '#7C8BA1',
                            propsForDots: {
                                r: '4',
                                strokeWidth: '1.5',
                                stroke: '#05070B',
                            },
                            fillShadowGradientFrom: seriesMeta.color,
                            fillShadowGradientFromOpacity: 0.35,
                            fillShadowGradientTo: '#0C1220',
                            fillShadowGradientToOpacity: 0.02,
                            propsForBackgroundLines: {
                                strokeDasharray: '6, 6',
                                strokeWidth: 0.6,
                                stroke: 'rgba(255,255,255,0.08)'
                            },
                            propsForLabels: {
                                fontSize: 10,
                                fontWeight: '700'
                            }
                        }}
                        onDataPointClick={({ index }) => {
                            const item = chartPoints[index];
                            if (item) {
                                setSelectedPoint({ date: item.fullDate || item.date, rate: item.rate });
                            }
                        }}
                        style={{ borderRadius: 16, marginTop: 6 }}
                    />
                ) : (
                    <View style={styles.emptyChart}>
                        <Text style={styles.emptyText}>Sin registros históricos suficientes para esta serie.</Text>
                    </View>
                )}
            </View>

            {/* Daily History Table */}
            <View style={styles.tableCard}>
                <Text style={styles.tableTitle}>HISTÓRICO DIARIO RECIENTE</Text>
                <View style={styles.tableHeaderRow}>
                    <Text style={[styles.th, { flex: 1.1 }]}>Fecha</Text>
                    <Text style={[styles.th, { color: '#00E5FF', textAlign: 'right' }]}>USD</Text>
                    <Text style={[styles.th, { color: '#FB923C', textAlign: 'right' }]}>EUR</Text>
                    <Text style={[styles.th, { color: '#F0B90B', textAlign: 'right' }]}>P2P</Text>
                </View>

                {tableRows.map((item, idx) => {
                    const date = item.date || (item.timestamp ? item.timestamp.split('T')[0] : '--');
                    const usd = parseFloat(item?.rates?.bdv?.usd?.rate);
                    const eur = parseFloat(item?.rates?.bdv?.eur?.rate);
                    const bin = parseFloat(item?.rates?.binance?.usd?.rate);

                    return (
                        <View key={`${date}-${idx}`} style={styles.tableRow}>
                            <Text style={[styles.td, { flex: 1.1, color: '#CBD5E1', fontWeight: '700' }]}>{date}</Text>
                            <Text style={[styles.td, { textAlign: 'right' }]}>{usd > 0 ? formatNumber(usd) : '--'}</Text>
                            <Text style={[styles.td, { textAlign: 'right' }]}>{eur > 0 ? formatNumber(eur) : '--'}</Text>
                            <Text style={[styles.td, { textAlign: 'right', color: '#FDE68A' }]}>{bin > 0 ? formatNumber(bin) : '--'}</Text>
                        </View>
                    );
                })}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        gap: 14,
    },
    controlsCard: {
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        borderRadius: 18,
        padding: 12,
        gap: 10,
    },
    pillsRow: {
        flexDirection: 'row',
        gap: 8,
    },
    pill: {
        flex: 1,
        paddingVertical: 9,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        alignItems: 'center',
    },
    pillText: {
        fontSize: 12,
        fontWeight: '800',
    },
    rangeRow: {
        flexDirection: 'row',
        gap: 8,
    },
    rangeChip: {
        flex: 1,
        paddingVertical: 6,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.06)',
        alignItems: 'center',
    },
    rangeText: {
        fontSize: 11,
        fontWeight: '800',
    },
    statsGrid: {
        flexDirection: 'row',
        gap: 8,
    },
    statBox: {
        flex: 1,
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        borderRadius: 14,
        padding: 12,
    },
    statLabel: {
        color: '#7C8BA1',
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.8,
    },
    statValue: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '900',
        marginTop: 4,
    },
    chartCard: {
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        borderRadius: 20,
        padding: 14,
    },
    chartHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
        gap: 8,
    },
    chartTitle: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '800',
    },
    chartSub: {
        color: '#7C8BA1',
        fontSize: 11,
        marginTop: 2,
    },
    tooltipBadge: {
        backgroundColor: '#05070B',
        borderWidth: 1,
        borderRadius: 10,
        paddingHorizontal: 10,
        paddingVertical: 5,
        alignItems: 'flex-end',
    },
    tooltipDate: {
        color: '#94A3B8',
        fontSize: 10,
    },
    tooltipVal: {
        fontSize: 13,
        fontWeight: '900',
    },
    emptyChart: {
        height: 160,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyText: {
        color: '#7C8BA1',
        fontSize: 13,
    },
    tableCard: {
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        borderRadius: 20,
        padding: 16,
    },
    tableTitle: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1.2,
        marginBottom: 10,
    },
    tableHeaderRow: {
        flexDirection: 'row',
        paddingBottom: 8,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.08)',
    },
    th: {
        flex: 1,
        fontSize: 11,
        fontWeight: '800',
        color: '#94A3B8',
    },
    tableRow: {
        flexDirection: 'row',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.04)',
    },
    td: {
        flex: 1,
        fontSize: 12,
        color: '#E2E8F0',
    },
});

export default ChartsTab;
