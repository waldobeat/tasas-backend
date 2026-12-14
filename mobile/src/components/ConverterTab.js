import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { formatNumber } from '../utils/helpers';

const RATE_DEFS = {
    'bcv-usd': { label: 'USD BCV', short: 'USD', color: '#38BDF8' },
    'bcv-eur': { label: 'EUR BCV', short: 'EUR', color: '#FB923C' },
    'binance-usd': { label: 'Binance', short: 'USDT', color: '#FACC15' },
};

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'BACK'];

const ConverterTab = ({ rates, selectedKey = 'bcv-usd', initialAmount = '', valueDate, activeColors, theme }) => {
    const [activeKey, setActiveKey] = useState(selectedKey);
    const [amountStr, setAmountStr] = useState(initialAmount || '10');
    const [isReversed, setIsReversed] = useState(false);
    const receiptRef = useRef();

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const border = activeColors?.border || 'rgba(255,255,255,0.07)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    useEffect(() => {
        if (selectedKey && RATE_DEFS[selectedKey]) {
            setActiveKey(selectedKey);
        }
    }, [selectedKey]);

    useEffect(() => {
        if (initialAmount) {
            setAmountStr(initialAmount);
        }
    }, [initialAmount]);

    const getNumericRate = (key) => {
        if (key === 'bcv-usd') return parseFloat(rates?.bdv?.usd?.rate) || 0;
        if (key === 'bcv-eur') return parseFloat(rates?.bdv?.eur?.rate) || 0;
        if (key === 'binance-usd') return parseFloat(rates?.binance?.usd?.rate) || 0;
        return 0;
    };

    const meta = RATE_DEFS[activeKey] || RATE_DEFS['bcv-usd'];
    const activeRate = getNumericRate(activeKey);
    const numericAmount = parseFloat(amountStr.replace(',', '.')) || 0;

    const convertedVal = activeRate > 0
        ? (isReversed ? numericAmount / activeRate : numericAmount * activeRate)
        : 0;

    const handleKeyPress = (k) => {
        if (k === 'BACK') {
            setAmountStr(prev => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
            return;
        }
        if (k === ',') {
            setAmountStr(prev => (prev.includes(',') || prev.includes('.') ? prev : `${prev},`));
            return;
        }
        setAmountStr(prev => {
            if (prev === '0') return k;
            if (prev.length >= 12) return prev;
            return `${prev}${k}`;
        });
    };

    const handleShareReceipt = async () => {
        try {
            const uri = await captureRef(receiptRef, { format: 'png', quality: 1, result: 'tmpfile' });
            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(uri, {
                    mimeType: 'image/png',
                    dialogTitle: 'Compartir cálculo',
                    UTI: 'public.png'
                });
                return;
            }
        } catch (e) {
            console.log('Receipt share fallback:', e?.message);
        }

        const fromUnit = isReversed ? 'Bs' : meta.short;
        const toUnit = isReversed ? meta.short : 'Bs';
        try {
            await Share.share({
                message: `${amountStr} ${fromUnit} = ${formatNumber(convertedVal)} ${toUnit}\nTasa ${meta.label}: ${formatNumber(activeRate)} Bs`
            });
        } catch {}
    };

    const presets = isReversed ? ['500', '1000', '5000', '10000'] : ['1', '5', '10', '20', '50', '100'];

    return (
        <View style={styles.container}>
            {/* Segmented Pill Selector */}
            <View style={[styles.segmented, { backgroundColor: surface, borderColor: border }]}>
                {Object.entries(RATE_DEFS).map(([key, def]) => {
                    const active = key === activeKey;
                    return (
                        <TouchableOpacity
                            key={key}
                            onPress={() => setActiveKey(key)}
                            style={[
                                styles.segItem,
                                active && { backgroundColor: surfaceAlt }
                            ]}
                        >
                            <Text style={[styles.segText, { color: active ? def.color : textSub }]}>
                                {def.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Wise-style Connected Conversion Card */}
            <View ref={receiptRef} collapsable={false} style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                <View style={styles.cardTop}>
                    <Text style={[styles.rateInfo, { color: textSub }]}>
                        1 {meta.short} = <Text style={{ color: meta.color, fontWeight: '700' }}>{activeRate > 0 ? `${formatNumber(activeRate)} Bs` : '--'}</Text>
                    </Text>
                    {valueDate ? (
                        <Text style={[styles.dateNote, { color: textSub }]}>{valueDate.split(',')[0]}</Text>
                    ) : null}
                </View>

                <View style={[styles.inputBox, { backgroundColor: surfaceAlt }]}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.boxLabel, { color: textSub }]}>
                            {isReversed ? 'Envías en Bolívares' : `Monto en ${meta.label}`}
                        </Text>
                        <Text style={[styles.bigInput, { color: textMain }]} numberOfLines={1} adjustsFontSizeToFit>
                            {amountStr}
                        </Text>
                    </View>
                    <View style={[styles.unitBadge, { backgroundColor: surface }]}>
                        <Text style={[styles.unitText, { color: meta.color }]}>{isReversed ? 'VES' : meta.short}</Text>
                    </View>
                </View>

                <View style={styles.swapAnchor}>
                    <TouchableOpacity
                        onPress={() => setIsReversed(r => !r)}
                        style={[styles.swapCircle, { backgroundColor: accent }]}
                    >
                        <Ionicons name="swap-vertical" size={18} color="#090B10" />
                    </TouchableOpacity>
                </View>

                <View style={[styles.inputBox, { backgroundColor: surfaceAlt }]}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.boxLabel, { color: textSub }]}>
                            {isReversed ? `Equivale en ${meta.short}` : 'Recibes estimado'}
                        </Text>
                        <Text style={[styles.bigResult, { color: '#34D399' }]} numberOfLines={1} adjustsFontSizeToFit>
                            {formatNumber(convertedVal)}
                        </Text>
                    </View>
                    <View style={[styles.unitBadge, { backgroundColor: surface }]}>
                        <Text style={[styles.unitText, { color: '#34D399' }]}>{isReversed ? meta.short : 'VES'}</Text>
                    </View>
                </View>
            </View>

            {/* Simultaneous 3-rate comparison */}
            <View style={styles.compareRow}>
                {Object.entries(RATE_DEFS).map(([key, def]) => {
                    const r = getNumericRate(key);
                    const val = r > 0 ? (isReversed ? numericAmount / r : numericAmount * r) : 0;
                    const active = key === activeKey;
                    return (
                        <TouchableOpacity
                            key={key}
                            onPress={() => setActiveKey(key)}
                            style={[
                                styles.compareCard,
                                { backgroundColor: surface, borderColor: active ? def.color + '65' : border }
                            ]}
                        >
                            <Text style={[styles.compareLabel, { color: textSub }]}>{def.label}</Text>
                            <Text style={[styles.compareVal, { color: active ? def.color : textMain }]} numberOfLines={1} adjustsFontSizeToFit>
                                {r > 0 ? `${formatNumber(val)} ${isReversed ? def.short : 'Bs'}` : '--'}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Quick Presets */}
            <View style={styles.presetsRow}>
                {presets.map(p => (
                    <TouchableOpacity
                        key={p}
                        onPress={() => setAmountStr(p)}
                        style={[styles.presetPill, { backgroundColor: surface, borderColor: border }]}
                    >
                        <Text style={[styles.presetText, { color: textMain }]}>
                            {isReversed ? `${p}` : `$${p}`}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Clean Apple/Revolut Minimal Numpad */}
            <View style={styles.keypad}>
                {KEYPAD_KEYS.map(k => (
                    <TouchableOpacity
                        key={k}
                        activeOpacity={0.6}
                        onPress={() => handleKeyPress(k)}
                        onLongPress={() => { if (k === 'BACK') setAmountStr('0'); }}
                        style={styles.numKey}
                    >
                        {k === 'BACK' ? (
                            <Ionicons name="backspace-outline" size={22} color={textSub} />
                        ) : (
                            <Text style={[styles.numKeyText, { color: textMain }]}>{k}</Text>
                        )}
                    </TouchableOpacity>
                ))}
            </View>

            {/* Actions */}
            <View style={styles.actionsRow}>
                <TouchableOpacity
                    onPress={() => setAmountStr('0')}
                    style={[styles.resetBtn, { backgroundColor: surface, borderColor: border }]}
                >
                    <Text style={[styles.resetText, { color: textSub }]}>Borrar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={handleShareReceipt}
                    style={[styles.shareCta, { backgroundColor: accent }]}
                >
                    <Ionicons name="share-outline" size={18} color="#090B10" />
                    <Text style={styles.shareCtaText}>Compartir cálculo</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        gap: 12,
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
    card: {
        borderRadius: 26,
        borderWidth: 1,
        padding: 16,
        gap: 8,
    },
    cardTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 4,
        marginBottom: 4,
    },
    rateInfo: {
        fontSize: 12.5,
        fontWeight: '500',
    },
    dateNote: {
        fontSize: 11.5,
    },
    inputBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 18,
        paddingHorizontal: 16,
        paddingVertical: 14,
        gap: 10,
    },
    boxLabel: {
        fontSize: 11.5,
        fontWeight: '500',
        marginBottom: 2,
    },
    bigInput: {
        fontSize: 30,
        fontWeight: '800',
        letterSpacing: -0.8,
    },
    bigResult: {
        fontSize: 30,
        fontWeight: '800',
        letterSpacing: -0.8,
    },
    unitBadge: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 12,
    },
    unitText: {
        fontSize: 13,
        fontWeight: '800',
    },
    swapAnchor: {
        alignItems: 'center',
        marginVertical: -16,
        zIndex: 5,
    },
    swapCircle: {
        width: 38,
        height: 38,
        borderRadius: 19,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 6,
    },
    compareRow: {
        flexDirection: 'row',
        gap: 8,
    },
    compareCard: {
        flex: 1,
        borderRadius: 16,
        borderWidth: 1,
        padding: 10,
        gap: 3,
    },
    compareLabel: {
        fontSize: 10.5,
        fontWeight: '600',
    },
    compareVal: {
        fontSize: 12.5,
        fontWeight: '800',
    },
    presetsRow: {
        flexDirection: 'row',
        gap: 6,
    },
    presetPill: {
        flex: 1,
        paddingVertical: 8,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
    },
    presetText: {
        fontSize: 12,
        fontWeight: '700',
    },
    keypad: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        rowGap: 4,
    },
    numKey: {
        width: '32%',
        paddingVertical: 12,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    numKeyText: {
        fontSize: 23,
        fontWeight: '600',
    },
    actionsRow: {
        flexDirection: 'row',
        gap: 10,
    },
    resetBtn: {
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderRadius: 16,
        borderWidth: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    resetText: {
        fontSize: 13.5,
        fontWeight: '700',
    },
    shareCta: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 14,
        borderRadius: 16,
    },
    shareCtaText: {
        color: '#090B10',
        fontSize: 14,
        fontWeight: '800',
    },
});

export default ConverterTab;
