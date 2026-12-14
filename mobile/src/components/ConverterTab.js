import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Share } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { formatNumber } from '../utils/helpers';

const RATE_DEFS = {
    'bcv-usd': { label: 'USD BCV', short: 'USD', color: '#00E5FF' },
    'bcv-eur': { label: 'EUR BCV', short: 'EUR', color: '#FB923C' },
    'binance-usd': { label: 'Binance P2P', short: 'USDT', color: '#F0B90B' },
};

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'BACK'];

const ConverterTab = ({ rates, selectedKey = 'bcv-usd', initialAmount = '', valueDate }) => {
    const [activeKey, setActiveKey] = useState(selectedKey);
    const [amountStr, setAmountStr] = useState(initialAmount || '10');
    const [isReversed, setIsReversed] = useState(false); // false = Divisa -> Bs, true = Bs -> Divisa
    const receiptRef = useRef();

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
                    dialogTitle: 'Compartir conversión',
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
                message: `Conversión La Tasa:\n${amountStr} ${fromUnit} = ${formatNumber(convertedVal)} ${toUnit}\nTasa ${meta.label}: ${formatNumber(activeRate)} Bs`
            });
        } catch {}
    };

    const presets = isReversed ? ['500', '1000', '5000', '10000'] : ['1', '5', '10', '20', '50', '100'];

    return (
        <View style={styles.container}>
            {/* Rate selector tabs */}
            <View style={styles.tabsRow}>
                {Object.entries(RATE_DEFS).map(([key, def]) => {
                    const active = key === activeKey;
                    return (
                        <TouchableOpacity
                            key={key}
                            onPress={() => setActiveKey(key)}
                            style={[
                                styles.rateTab,
                                active && { backgroundColor: def.color + '20', borderColor: def.color }
                            ]}
                        >
                            <Text style={[styles.rateTabText, { color: active ? def.color : '#94A3B8' }]}>
                                {def.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Shareable Exchange Receipt Card */}
            <View ref={receiptRef} collapsable={false} style={[styles.receiptCard, { borderColor: meta.color + '45' }]}>
                <View style={styles.receiptHeader}>
                    <Text style={styles.receiptTitle}>CONVERSOR {meta.label.toUpperCase()}</Text>
                    <Text style={[styles.receiptRate, { color: meta.color }]}>
                        {activeRate > 0 ? `${formatNumber(activeRate)} Bs` : '--'}
                    </Text>
                </View>

                <View style={styles.amountBlock}>
                    <Text style={styles.directionLabel}>
                        {isReversed ? 'Bolívares (VES)' : `Divisa (${meta.short})`}
                    </Text>
                    <Text style={[styles.amountText, { color: meta.color }]} numberOfLines={1} adjustsFontSizeToFit>
                        {amountStr} <Text style={styles.unitMuted}>{isReversed ? 'Bs' : meta.short}</Text>
                    </Text>
                </View>

                <View style={styles.swapDivider}>
                    <View style={styles.dividerLine} />
                    <TouchableOpacity
                        onPress={() => setIsReversed(r => !r)}
                        style={[styles.swapBtn, { borderColor: meta.color }]}
                    >
                        <Ionicons name="swap-vertical" size={20} color={meta.color} />
                    </TouchableOpacity>
                </View>

                <View style={styles.amountBlock}>
                    <Text style={styles.directionLabel}>
                        {isReversed ? `Recibes en ${meta.short}` : 'Recibes en Bolívares'}
                    </Text>
                    <Text style={styles.resultText} numberOfLines={1} adjustsFontSizeToFit>
                        {formatNumber(convertedVal)} <Text style={styles.unitMuted}>{isReversed ? meta.short : 'Bs'}</Text>
                    </Text>
                </View>

                {valueDate ? (
                    <Text style={styles.watermark}>La Tasa • {valueDate}</Text>
                ) : null}
            </View>

            {/* 3-Rate Simultaneous Comparison */}
            <View style={styles.compareRow}>
                {Object.entries(RATE_DEFS).map(([key, def]) => {
                    const r = getNumericRate(key);
                    const val = r > 0 ? (isReversed ? numericAmount / r : numericAmount * r) : 0;
                    return (
                        <TouchableOpacity
                            key={key}
                            onPress={() => setActiveKey(key)}
                            style={[
                                styles.compareBox,
                                key === activeKey && { borderColor: def.color + '70' }
                            ]}
                        >
                            <Text style={styles.compareLabel}>{def.label}</Text>
                            <Text style={[styles.compareVal, { color: def.color }]} numberOfLines={1} adjustsFontSizeToFit>
                                {r > 0 ? `${formatNumber(val)} ${isReversed ? def.short : 'Bs'}` : '--'}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Presets */}
            <View style={styles.presetsRow}>
                {presets.map(p => (
                    <TouchableOpacity key={p} onPress={() => setAmountStr(p)} style={styles.presetChip}>
                        <Text style={styles.presetText}>{isReversed ? `${p} Bs` : `$${p}`}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Custom Android Fintech Keypad */}
            <View style={styles.keypadGrid}>
                {KEYPAD_KEYS.map(k => (
                    <TouchableOpacity
                        key={k}
                        onPress={() => handleKeyPress(k)}
                        onLongPress={() => { if (k === 'BACK') setAmountStr('0'); }}
                        style={styles.keyBtn}
                    >
                        {k === 'BACK' ? (
                            <Ionicons name="backspace-outline" size={22} color="#F87171" />
                        ) : (
                            <Text style={styles.keyText}>{k}</Text>
                        )}
                    </TouchableOpacity>
                ))}
            </View>

            {/* Bottom actions */}
            <View style={styles.actionsRow}>
                <TouchableOpacity onPress={() => setAmountStr('0')} style={styles.clearBtn}>
                    <Ionicons name="trash-outline" size={18} color="#F87171" />
                    <Text style={styles.clearBtnText}>Limpiar</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={handleShareReceipt} style={styles.shareBtn}>
                    <Ionicons name="share-social-outline" size={18} color="#052E16" />
                    <Text style={styles.shareBtnText}>Compartir cálculo</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        gap: 12,
    },
    tabsRow: {
        flexDirection: 'row',
        gap: 8,
    },
    rateTab: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        backgroundColor: '#0C1220',
        alignItems: 'center',
    },
    rateTabText: {
        fontSize: 12,
        fontWeight: '800',
    },
    receiptCard: {
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderRadius: 22,
        padding: 18,
    },
    receiptHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    receiptTitle: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 1,
    },
    receiptRate: {
        fontSize: 13,
        fontWeight: '800',
    },
    amountBlock: {
        paddingVertical: 4,
    },
    directionLabel: {
        color: '#7C8BA1',
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
    },
    amountText: {
        fontSize: 34,
        fontWeight: '900',
        marginTop: 2,
    },
    resultText: {
        fontSize: 36,
        fontWeight: '900',
        color: '#10B981',
        marginTop: 2,
    },
    unitMuted: {
        fontSize: 18,
        fontWeight: '700',
        color: '#94A3B8',
    },
    swapDivider: {
        justifyContent: 'center',
        alignItems: 'center',
        marginVertical: 8,
    },
    dividerLine: {
        position: 'absolute',
        left: 0,
        right: 0,
        height: 1,
        backgroundColor: 'rgba(255,255,255,0.08)',
    },
    swapBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#05070B',
        borderWidth: 1.5,
        justifyContent: 'center',
        alignItems: 'center',
    },
    watermark: {
        color: '#475569',
        fontSize: 10,
        textAlign: 'center',
        marginTop: 10,
        fontWeight: '600',
    },
    compareRow: {
        flexDirection: 'row',
        gap: 8,
    },
    compareBox: {
        flex: 1,
        backgroundColor: '#0C1220',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.07)',
        borderRadius: 14,
        padding: 10,
    },
    compareLabel: {
        color: '#7C8BA1',
        fontSize: 10,
        fontWeight: '700',
    },
    compareVal: {
        fontSize: 13,
        fontWeight: '800',
        marginTop: 4,
    },
    presetsRow: {
        flexDirection: 'row',
        gap: 6,
    },
    presetChip: {
        flex: 1,
        paddingVertical: 9,
        borderRadius: 10,
        backgroundColor: 'rgba(255,255,255,0.04)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        alignItems: 'center',
    },
    presetText: {
        color: '#E2E8F0',
        fontSize: 12,
        fontWeight: '800',
    },
    keypadGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 8,
    },
    keyBtn: {
        width: '31.5%',
        paddingVertical: 13,
        borderRadius: 14,
        backgroundColor: '#0F172A',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.07)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    keyText: {
        color: '#F8FAFC',
        fontSize: 20,
        fontWeight: '800',
    },
    actionsRow: {
        flexDirection: 'row',
        gap: 10,
    },
    clearBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: 18,
        paddingVertical: 14,
        borderRadius: 14,
        backgroundColor: 'rgba(239, 68, 68, 0.12)',
        borderWidth: 1,
        borderColor: 'rgba(239, 68, 68, 0.35)',
    },
    clearBtnText: {
        color: '#F87171',
        fontSize: 13,
        fontWeight: '800',
    },
    shareBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 14,
        borderRadius: 14,
        backgroundColor: '#10B981',
    },
    shareBtnText: {
        color: '#052E16',
        fontSize: 14,
        fontWeight: '900',
    },
});

export default ConverterTab;
