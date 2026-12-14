import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    Share,
    Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { formatNumber } from '../utils/helpers';
import FinanceComingSoonCard from './FinanceComingSoonCard';

const RATE_DEFS = {
    'bcv-usd': { label: 'USD BCV', short: 'USD', symbol: '$', color: '#38BDF8' },
    'bcv-eur': { label: 'EUR BCV', short: 'EUR', symbol: '€', color: '#FB923C' },
    'binance-usd': { label: 'Binance', short: 'USDT', symbol: '₮', color: '#FACC15' },
};

function sanitizeDecimalInput(text) {
    if (!text) return '';
    // Keep digits, dots and commas; normalize comma to dot internally for clean decimals
    let cleaned = text.replace(/[^0-9.,]/g, '').replace(/,/g, '.');
    const parts = cleaned.split('.');
    if (parts.length > 2) {
        cleaned = parts[0] + '.' + parts.slice(1).join('');
    }
    if (cleaned.length > 14) {
        cleaned = cleaned.slice(0, 14);
    }
    return cleaned;
}

function formatEditableNumber(num) {
    if (!Number.isFinite(num) || num === 0) return '';
    return Number(num.toFixed(2)).toString();
}

const ConverterTab = ({ rates, selectedKey = 'bcv-usd', initialAmount = '', valueDate, activeColors, theme }) => {
    const [activeKey, setActiveKey] = useState(selectedKey);
    const [activeField, setActiveField] = useState('foreign'); // 'foreign' | 'ves'
    const [foreignText, setForeignText] = useState(initialAmount || '10');
    const [vesText, setVesText] = useState('');
    const [focusedField, setFocusedField] = useState(null);

    const receiptRef = useRef();
    const foreignInputRef = useRef(null);
    const vesInputRef = useRef(null);

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const border = activeColors?.border || 'rgba(255,255,255,0.07)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    const getNumericRate = (key) => {
        if (key === 'bcv-usd') return parseFloat(rates?.bdv?.usd?.rate) || 0;
        if (key === 'bcv-eur') return parseFloat(rates?.bdv?.eur?.rate) || 0;
        if (key === 'binance-usd') return parseFloat(rates?.binance?.usd?.rate) || 0;
        return 0;
    };

    const meta = RATE_DEFS[activeKey] || RATE_DEFS['bcv-usd'];
    const activeRate = getNumericRate(activeKey);

    useEffect(() => {
        if (selectedKey && RATE_DEFS[selectedKey]) {
            setActiveKey(selectedKey);
        }
    }, [selectedKey]);

    useEffect(() => {
        if (initialAmount) {
            const cleaned = sanitizeDecimalInput(String(initialAmount));
            setActiveField('foreign');
            setForeignText(cleaned);
            const val = parseFloat(cleaned) || 0;
            if (activeRate > 0) {
                setVesText(val > 0 ? formatEditableNumber(val * activeRate) : '');
            }
        }
    }, [initialAmount, activeRate]);

    // Sync the opposite field whenever rate or active input changes
    useEffect(() => {
        if (activeRate <= 0) return;
        if (activeField === 'foreign') {
            const val = parseFloat(foreignText) || 0;
            setVesText(val > 0 ? formatEditableNumber(val * activeRate) : '');
        } else {
            const val = parseFloat(vesText) || 0;
            setForeignText(val > 0 ? formatEditableNumber(val / activeRate) : '');
        }
    }, [activeKey, activeRate]);

    const handleForeignChange = (raw) => {
        const cleaned = sanitizeDecimalInput(raw);
        setActiveField('foreign');
        setForeignText(cleaned);
        const val = parseFloat(cleaned) || 0;
        setVesText(activeRate > 0 && val > 0 ? formatEditableNumber(val * activeRate) : '');
    };

    const handleVesChange = (raw) => {
        const cleaned = sanitizeDecimalInput(raw);
        setActiveField('ves');
        setVesText(cleaned);
        const val = parseFloat(cleaned) || 0;
        setForeignText(activeRate > 0 && val > 0 ? formatEditableNumber(val / activeRate) : '');
    };

    const handleSwapFocus = () => {
        if (activeField === 'foreign') {
            setActiveField('ves');
            vesInputRef.current?.focus();
        } else {
            setActiveField('foreign');
            foreignInputRef.current?.focus();
        }
    };

    const handlePreset = (valStr) => {
        Keyboard.dismiss();
        if (activeField === 'ves') {
            handleVesChange(valStr);
        } else {
            handleForeignChange(valStr);
        }
    };

    const handleClear = () => {
        setForeignText('');
        setVesText('');
        if (activeField === 'ves') {
            vesInputRef.current?.focus();
        } else {
            foreignInputRef.current?.focus();
        }
    };

    const foreignNum = parseFloat(foreignText) || 0;
    const vesNum = parseFloat(vesText) || 0;

    const handleShareReceipt = async () => {
        Keyboard.dismiss();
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

        try {
            await Share.share({
                message: `${formatNumber(foreignNum)} ${meta.short} = ${formatNumber(vesNum)} Bs\nTasa ${meta.label}: ${formatNumber(activeRate)} Bs`
            });
        } catch {}
    };

    const presets = activeField === 'ves'
        ? ['500', '1000', '5000', '10000', '50000']
        : ['1', '5', '10', '20', '50', '100'];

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
                                active && { backgroundColor: surfaceAlt, borderColor: def.color + '55', borderWidth: 1 }
                            ]}
                        >
                            <Text style={[styles.segText, { color: active ? def.color : textSub }]}>
                                {def.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Bidirectional Native-Keyboard Converter Card */}
            <View ref={receiptRef} collapsable={false} style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                <View style={styles.cardTop}>
                    <Text style={[styles.rateInfo, { color: textSub }]}>
                        1 {meta.short} = <Text style={{ color: meta.color, fontWeight: '800' }}>{activeRate > 0 ? `${formatNumber(activeRate)} Bs` : '--'}</Text>
                    </Text>
                    {valueDate ? (
                        <Text style={[styles.dateNote, { color: textSub }]}>{valueDate.split(',')[0]}</Text>
                    ) : null}
                </View>

                {/* Foreign Currency Native Numeric Input */}
                <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => foreignInputRef.current?.focus()}
                    style={[
                        styles.inputBox,
                        {
                            backgroundColor: surfaceAlt,
                            borderColor: focusedField === 'foreign' ? meta.color : 'transparent',
                            borderWidth: 1.5,
                        }
                    ]}
                >
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.boxLabel, { color: focusedField === 'foreign' ? meta.color : textSub }]}>
                            Monto en {meta.label} · toca para escribir
                        </Text>
                        <View style={styles.inputValueRow}>
                            <Text style={[styles.currencyPrefix, { color: meta.color }]}>{meta.symbol}</Text>
                            <TextInput
                                ref={foreignInputRef}
                                value={foreignText}
                                onChangeText={handleForeignChange}
                                onFocus={() => { setFocusedField('foreign'); setActiveField('foreign'); }}
                                onBlur={() => setFocusedField(null)}
                                placeholder="0.00"
                                placeholderTextColor={textSub + '75'}
                                keyboardType="decimal-pad"
                                inputMode="decimal"
                                returnKeyType="done"
                                onSubmitEditing={() => Keyboard.dismiss()}
                                selectTextOnFocus={false}
                                style={[styles.nativeInput, { color: textMain }]}
                            />
                        </View>
                    </View>
                    <View style={styles.rightControls}>
                        {foreignText.length > 0 && (
                            <TouchableOpacity onPress={handleClear} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} style={styles.clearIconBtn}>
                                <Ionicons name="close-circle" size={18} color={textSub} />
                            </TouchableOpacity>
                        )}
                        <View style={[styles.unitBadge, { backgroundColor: surface }]}>
                            <Text style={[styles.unitText, { color: meta.color }]}>{meta.short}</Text>
                        </View>
                    </View>
                </TouchableOpacity>

                {/* Center Swap Indicator */}
                <View style={styles.swapAnchor}>
                    <TouchableOpacity
                        onPress={handleSwapFocus}
                        activeOpacity={0.85}
                        style={[styles.swapCircle, { backgroundColor: accent }]}
                    >
                        <Ionicons name="swap-vertical" size={18} color="#090B10" />
                    </TouchableOpacity>
                </View>

                {/* Bolívares (VES) Native Numeric Input */}
                <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => vesInputRef.current?.focus()}
                    style={[
                        styles.inputBox,
                        {
                            backgroundColor: surfaceAlt,
                            borderColor: focusedField === 'ves' ? '#34D399' : 'transparent',
                            borderWidth: 1.5,
                        }
                    ]}
                >
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.boxLabel, { color: focusedField === 'ves' ? '#34D399' : textSub }]}>
                            Equivalente en Bolívares · toca para escribir
                        </Text>
                        <View style={styles.inputValueRow}>
                            <Text style={[styles.currencyPrefix, { color: '#34D399', fontSize: 18 }]}>Bs</Text>
                            <TextInput
                                ref={vesInputRef}
                                value={vesText}
                                onChangeText={handleVesChange}
                                onFocus={() => { setFocusedField('ves'); setActiveField('ves'); }}
                                onBlur={() => setFocusedField(null)}
                                placeholder="0.00"
                                placeholderTextColor={textSub + '75'}
                                keyboardType="decimal-pad"
                                inputMode="decimal"
                                returnKeyType="done"
                                onSubmitEditing={() => Keyboard.dismiss()}
                                style={[styles.nativeInput, { color: '#34D399' }]}
                            />
                        </View>
                    </View>
                    <View style={[styles.unitBadge, { backgroundColor: surface }]}>
                        <Text style={[styles.unitText, { color: '#34D399' }]}>VES</Text>
                    </View>
                </TouchableOpacity>

                {/* Formatted readable summary */}
                {(foreignNum > 0 || vesNum > 0) && (
                    <View style={[styles.formattedSummary, { backgroundColor: surfaceAlt + '99' }]}>
                        <Ionicons name="checkmark-circle" size={14} color="#34D399" />
                        <Text style={[styles.formattedText, { color: textMain }]} numberOfLines={1} adjustsFontSizeToFit>
                            {formatNumber(foreignNum)} {meta.short}  =  {formatNumber(vesNum)} Bs
                        </Text>
                    </View>
                )}
            </View>

            {/* Quick Presets */}
            <View style={styles.presetsRow}>
                {presets.map(p => (
                    <TouchableOpacity
                        key={p}
                        onPress={() => handlePreset(p)}
                        style={[styles.presetPill, { backgroundColor: surface, borderColor: border }]}
                    >
                        <Text style={[styles.presetText, { color: textMain }]}>
                            {activeField === 'ves' ? `${Number(p).toLocaleString('es-VE')}` : `${meta.symbol}${p}`}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Simultaneous 3-rate comparison */}
            <View style={styles.compareRow}>
                {Object.entries(RATE_DEFS).map(([key, def]) => {
                    const r = getNumericRate(key);
                    const val = r > 0
                        ? (activeField === 'ves' ? vesNum / r : foreignNum * r)
                        : 0;
                    const active = key === activeKey;
                    return (
                        <TouchableOpacity
                            key={key}
                            onPress={() => setActiveKey(key)}
                            style={[
                                styles.compareCard,
                                { backgroundColor: surface, borderColor: active ? def.color + '70' : border }
                            ]}
                        >
                            <Text style={[styles.compareLabel, { color: textSub }]}>{def.label}</Text>
                            <Text style={[styles.compareVal, { color: active ? def.color : textMain }]} numberOfLines={1} adjustsFontSizeToFit>
                                {r > 0 ? `${formatNumber(val)} ${activeField === 'ves' ? def.short : 'Bs'}` : '--'}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Actions */}
            <View style={styles.actionsRow}>
                <TouchableOpacity
                    onPress={handleClear}
                    style={[styles.resetBtn, { backgroundColor: surface, borderColor: border }]}
                >
                    <Ionicons name="trash-outline" size={16} color={textSub} />
                    <Text style={[styles.resetText, { color: textSub }]}>Limpiar</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={handleShareReceipt}
                    style={[styles.shareCta, { backgroundColor: accent }]}
                >
                    <Ionicons name="share-outline" size={18} color="#090B10" />
                    <Text style={styles.shareCtaText}>Compartir cálculo</Text>
                </TouchableOpacity>
            </View>

            {/* Upcoming Personal Finance Promo Card */}
            <FinanceComingSoonCard activeColors={activeColors} theme={theme} />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        gap: 13,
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
        paddingVertical: 10,
        borderRadius: 12,
        alignItems: 'center',
    },
    segText: {
        fontSize: 12.5,
        fontWeight: '800',
    },
    card: {
        borderRadius: 26,
        borderWidth: 1,
        padding: 16,
        gap: 10,
    },
    cardTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 4,
    },
    rateInfo: {
        fontSize: 12.5,
        fontWeight: '600',
    },
    dateNote: {
        fontSize: 11.5,
    },
    inputBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 18,
        paddingHorizontal: 15,
        paddingVertical: 13,
        gap: 8,
    },
    boxLabel: {
        fontSize: 11.2,
        fontWeight: '600',
        marginBottom: 4,
    },
    inputValueRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    currencyPrefix: {
        fontSize: 22,
        fontWeight: '900',
    },
    nativeInput: {
        flex: 1,
        fontSize: 28,
        fontWeight: '900',
        letterSpacing: -0.6,
        paddingVertical: 0,
        paddingHorizontal: 0,
    },
    rightControls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    clearIconBtn: {
        padding: 2,
    },
    unitBadge: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
    },
    unitText: {
        fontSize: 12.5,
        fontWeight: '800',
    },
    swapAnchor: {
        alignItems: 'center',
        marginVertical: -18,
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
        shadowOpacity: 0.28,
        shadowRadius: 8,
        elevation: 6,
    },
    formattedSummary: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 9,
        paddingHorizontal: 12,
        borderRadius: 12,
        marginTop: 2,
    },
    formattedText: {
        fontSize: 13,
        fontWeight: '800',
    },
    presetsRow: {
        flexDirection: 'row',
        gap: 6,
    },
    presetPill: {
        flex: 1,
        paddingVertical: 9,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
    },
    presetText: {
        fontSize: 12,
        fontWeight: '800',
    },
    compareRow: {
        flexDirection: 'row',
        gap: 8,
    },
    compareCard: {
        flex: 1,
        borderRadius: 16,
        borderWidth: 1,
        padding: 11,
        gap: 3,
    },
    compareLabel: {
        fontSize: 10.5,
        fontWeight: '700',
    },
    compareVal: {
        fontSize: 12.5,
        fontWeight: '800',
    },
    actionsRow: {
        flexDirection: 'row',
        gap: 10,
    },
    resetBtn: {
        flexDirection: 'row',
        gap: 6,
        paddingHorizontal: 16,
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
        fontWeight: '900',
    },
});

export default ConverterTab;
