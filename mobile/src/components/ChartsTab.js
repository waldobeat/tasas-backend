import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { formatNumber } from '../utils/helpers';

const screenWidth = Dimensions.get('window').width;

const SERIES = [
    { key: 'bcv-usd', label: 'BCV USD', color: '#38BDF8' },
    { key: 'bcv-eur', label: 'BCV EUR', color: '#FB923C' },
    { key: 'binance-usd', label: 'Binance', color: '#FACC15' },
];

const RANGES = [
    { key: '7', label: '7 días', limit: 7 },
    { key: '14', label: '14 días', limit: 14 },
    { key: 'all', label: 'Todo', limit: 100 },
];

const ChartsTab = ({ history = [], activeColors }) => {
    const [activeSeries, setActiveSeries] = useState('bcv-usd');
    const [activeRange, setActiveRange] = useState('14');
    const [selectedPoint, setSelectedPoint] = useState(null);

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const border = activeColors?.border || 'rgba(255,255,255,0.07)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';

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
            stats: { min, max, deltaPct },
            tableRows: [...unique].reverse().slice(0, 12),
        };
    }, [history, activeSeries, rangeLimit]);

    return (
        <View style={styles.container}>
            {/* Modern Segmented Series Selector */}
            <View style={[styles.segmented, { backgroundColor: surface, borderColor: border }]}>
                {SERIES.map(s => {
                    const active = s.key === activeSeries;
                    return (
                        <TouchableOpacity
                            key={s.key}
                            onPress={() => {
                                setActiveSeries(s.key);
                                setSelectedPoint(null);
                            }}
                            style={[styles.segItem, active && { backgroundColor: surfaceAlt }]}
                        >
                            <Text style={[styles.segText, { color: active ? s.color : textSub }]}>
                                {s.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Chart Card */}
            <View style={[styles.chartCard, { backgroundColor: surface, borderColor: border }]}>
                <View style={styles.chartHeader}>
                    <View>
                        <Text style={[styles.chartTitle, { color: textMain }]}>Evolución {seriesMeta.label}</Text>
                        <Text style={[styles.chartSub, { color: textSub }]}>Toca cualquier punto del gráfico</Text>
                    </View>
                    {selectedPoint && (
                        <View style={[styles.tooltipPill, { backgroundColor: surfaceAlt }]}>
                            <Text style={[styles.tooltipDate, { color: textSub }]}>{selectedPoint.date}</Text>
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
                        width={screenWidth - 52}
                        height={210}
                        bezier={chartPoints.length > 1}
                        withInnerLines={true}
                        withOuterLines={false}
                        withVerticalLines={false}
                        chartConfig={{
                            backgroundColor: 'transparent',
                            backgroundGradientFrom: surface,
                            backgroundGradientTo: surface,
                            backgroundGradientFromOpacity: 0,
                            backgroundGradientToOpacity: 0,
                            decimalPlaces: 2,
                            color: () => seriesMeta.color,
                            labelColor: () => textSub,
                            propsForDots: {
                                r: '4',
                                strokeWidth: '1.5',
                                stroke: surface,
                            },
                            fillShadowGradientFrom: seriesMeta.color,
                            fillShadowGradientFromOpacity: 0.28,
                            fillShadowGradientTo: surface,
                            fillShadowGradientToOpacity: 0.0,
                            propsForBackgroundLines: {
                                strokeDasharray: '4, 6',
                                strokeWidth: 0.7,
                                stroke: border
                            },
                            propsForLabels: {
                                fontSize: 10,
                                fontWeight: '600'
                            }
                        }}
                        onDataPointClick={({ index }) => {
                            const item = chartPoints[index];
                            if (item) {
                                setSelectedPoint({ date: item.fullDate || item.date, rate: item.rate });
                            }
                        }}
                        style={{ borderRadius: 16, marginTop: 4 }}
                    />
                ) : (
                    <View style={styles.emptyChart}>
                        <Text style={{ color: textSub, fontSize: 13 }}>Sin suficientes registros para esta serie.</Text>
                    </View>
                )}

                {/* Range Pills inside Chart Card */}
                <View style={[styles.rangeRow, { backgroundColor: surfaceAlt }]}>
                    {RANGES.map(r => {
                        const active = r.key === activeRange;
                        return (
                            <TouchableOpacity
                                key={r.key}
                                onPress={() => {
                                    setActiveRange(r.key);
                                    setSelectedPoint(null);
                                }}
                                style={[styles.rangeChip, active && { backgroundColor: surface }]}
                            >
                                <Text style={[styles.rangeText, { color: active ? textMain : textSub }]}>
                                    {r.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {/* KPI Summary Bento */}
            {stats && (
                <View style={styles.statsGrid}>
                    <View style={[styles.statBox, { backgroundColor: surface, borderColor: border }]}>
                        <Text style={[styles.statLabel, { color: textSub }]}>Mínimo</Text>
                        <Text style={[styles.statValue, { color: textMain }]}>{formatNumber(stats.min)} Bs</Text>
                    </View>
                    <View style={[styles.statBox, { backgroundColor: surface, borderColor: border }]}>
                        <Text style={[styles.statLabel, { color: textSub }]}>Máximo</Text>
                        <Text style={[styles.statValue, { color: textMain }]}>{formatNumber(stats.max)} Bs</Text>
                    </View>
                    <View style={[styles.statBox, { backgroundColor: surface, borderColor: border }]}>
                        <Text style={[styles.statLabel, { color: textSub }]}>Variación</Text>
                        <Text style={[
                            styles.statValue,
                            { color: stats.deltaPct >= 0 ? '#22C55E' : '#EF4444' }
                        ]}>
                            {stats.deltaPct >= 0 ? '+' : ''}{stats.deltaPct.toFixed(2)}%
                        </Text>
                    </View>
                </View>
            )}

            {/* Clean Daily History Card */}
            <View style={[styles.tableCard, { backgroundColor: surface, borderColor: border }]}>
                <Text style={[styles.tableTitle, { color: textMain }]}>Histórico reciente</Text>
                <View style={[styles.tableHeaderRow, { borderBottomColor: border }]}>
                    <Text style={[styles.th, { flex: 1.1, color: textSub }]}>Fecha</Text>
                    <Text style={[styles.th, { color: '#38BDF8', textAlign: 'right' }]}>USD</Text>
                    <Text style={[styles.th, { color: '#FB923C', textAlign: 'right' }]}>EUR</Text>
                    <Text style={[styles.th, { color: '#FACC15', textAlign: 'right' }]}>P2P</Text>
                </View>

                {tableRows.map((item, idx) => {
                    const date = item.date || (item.timestamp ? item.timestamp.split('T')[0] : '--');
                    const usd = parseFloat(item?.rates?.bdv?.usd?.rate);
                    const eur = parseFloat(item?.rates?.bdv?.eur?.rate);
                    const bin = parseFloat(item?.rates?.binance?.usd?.rate);

                    return (
                        <View
                            key={`${date}-${idx}`}
                            style={[
                                styles.tableRow,
                                { borderBottomColor: border },
                                idx === tableRows.length - 1 && { borderBottomWidth: 0, paddingBottom: 2 }
                            ]}
                        >
                            <Text style={[styles.td, { flex: 1.1, color: textMain, fontWeight: '600' }]}>{date}</Text>
                            <Text style={[styles.td, { textAlign: 'right', color: textSub }]}>{usd > 0 ? formatNumber(usd) : '--'}</Text>
                            <Text style={[styles.td, { textAlign: 'right', color: textSub }]}>{eur > 0 ? formatNumber(eur) : '--'}</Text>
                            <Text style={[styles.td, { textAlign: 'right', color: textMain, fontWeight: '700' }]}>{bin > 0 ? formatNumber(bin) : '--'}</Text>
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
    segmented: {
        flexDirection: 'row',
        padding: 4,
        borderRadius: 16,
        borderWidth: 1,
        gap: 4,
    },
    segItem: {
        flex: 1,
        paddingVertical: 9,
        borderRadius: 12,
        alignItems: 'center',
    },
    segText: {
        fontSize: 12.5,
        fontWeight: '700',
    },
    chartCard: {
        borderWidth: 1,
        borderRadius: 24,
        padding: 16,
        gap: 10,
    },
    chartHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
    },
    chartTitle: {
        fontSize: 16,
        fontWeight: '700',
    },
    chartSub: {
        fontSize: 11.5,
        marginTop: 2,
    },
    tooltipPill: {
        borderRadius: 12,
        paddingHorizontal: 10,
        paddingVertical: 5,
        alignItems: 'flex-end',
    },
    tooltipDate: {
        fontSize: 10,
    },
    tooltipVal: {
        fontSize: 13,
        fontWeight: '800',
    },
    emptyChart: {
        height: 150,
        justifyContent: 'center',
        alignItems: 'center',
    },
    rangeRow: {
        flexDirection: 'row',
        padding: 4,
        borderRadius: 14,
        gap: 4,
    },
    rangeChip: {
        flex: 1,
        paddingVertical: 7,
        borderRadius: 10,
        alignItems: 'center',
    },
    rangeText: {
        fontSize: 12,
        fontWeight: '700',
    },
    statsGrid: {
        flexDirection: 'row',
        gap: 10,
    },
    statBox: {
        flex: 1,
        borderWidth: 1,
        borderRadius: 18,
        padding: 13,
    },
    statLabel: {
        fontSize: 11,
        fontWeight: '600',
    },
    statValue: {
        fontSize: 14.5,
        fontWeight: '800',
        marginTop: 4,
    },
    tableCard: {
        borderWidth: 1,
        borderRadius: 24,
        padding: 18,
    },
    tableTitle: {
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 12,
    },
    tableHeaderRow: {
        flexDirection: 'row',
        paddingBottom: 8,
        borderBottomWidth: 1,
    },
    th: {
        flex: 1,
        fontSize: 11.5,
        fontWeight: '700',
    },
    tableRow: {
        flexDirection: 'row',
        paddingVertical: 11,
        borderBottomWidth: 1,
    },
    td: {
        flex: 1,
        fontSize: 12.5,
    },
});

export default ChartsTab;
