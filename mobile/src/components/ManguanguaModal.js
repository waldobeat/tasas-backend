import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    Modal,
    View,
    Text,
    Image,
    TextInput,
    TouchableOpacity,
    FlatList,
    StyleSheet,
    Keyboard,
    Platform,
    StatusBar,
    Vibration,
    Share,
    Animated,
    Easing,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import axios from 'axios';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { askManguanguaSmart } from '../utils/manguanguaEngine';
import { formatNumber } from '../utils/helpers';

const MANGUANGUA_AVATAR = require('../../assets/manguangua-avatar.png');
const MANGUANGUA_DANCER = require('../../assets/manguangua-dancer.png');
const FINANCE_SESSION_KEY = 'latasa_finance_session_v1';
const FINANCE_API_URL = 'https://tasas-backend.onrender.com/api/finance-v2';
const SCAN_DEBT_URL = 'https://tasas-backend.onrender.com/scan-debt';
const CHAT_STORAGE_KEY = 'manguangua_chat_history_v1';
const SOUND_PREF_KEY = 'manguangua_sound_enabled_v1';
const HISTORY_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas por dispositivo

const createWelcomeMessage = () => ({
    id: `welcome_${Date.now()}`,
    from: 'bot',
    text: '¡Hola! Soy Manguangua, tu asistente de La Tasa.\n\nPregúntame tasas en vivo, conversiones (ej. "12$ en bolívares") o lleva tus finanzas diciéndome "Debo 26$ en Cashea" — ¡o envíame una captura con el botón 📷 de abajo para hacerlo más fácil!',
    ts: Date.now(),
});

function formatTime(ts) {
    try {
        return new Date(ts).toLocaleTimeString('es-VE', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });
    } catch {
        return '';
    }
}

const ManguanguaModal = ({
    visible,
    onClose,
    onAction,
    rates,
    history,
    valueDate,
    analytics,
    lastUpdated,
    activeColors,
    theme,
}) => {
    const insets = useSafeAreaInsets();
    const [messages, setMessages] = useState([createWelcomeMessage()]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [memory, setMemory] = useState({});
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [hydrated, setHydrated] = useState(false);

    // Avatar transparente de Manguangua bailando al invocarlo
    const [isDancing, setIsDancing] = useState(false);
    const danceOpacity = useRef(new Animated.Value(0)).current;
    const danceEntrance = useRef(new Animated.Value(0)).current;
    const danceBeat = useRef(new Animated.Value(0)).current;
    const noteFloat = useRef(new Animated.Value(0)).current;
    const danceLoopRef = useRef(null);
    const noteLoopRef = useRef(null);
    const danceTimerRef = useRef(null);

    const stopDance = useCallback(() => {
        if (danceTimerRef.current) {
            clearTimeout(danceTimerRef.current);
            danceTimerRef.current = null;
        }
        Animated.parallel([
            Animated.timing(danceOpacity, {
                toValue: 0,
                duration: 260,
                useNativeDriver: true,
            }),
            Animated.timing(danceEntrance, {
                toValue: 0,
                duration: 260,
                useNativeDriver: true,
            }),
        ]).start(() => {
            try { danceLoopRef.current?.stop(); } catch {}
            try { noteLoopRef.current?.stop(); } catch {}
            setIsDancing(false);
        });
    }, [danceOpacity, danceEntrance]);

    const triggerDance = useCallback((durationMs = 3600) => {
        if (danceTimerRef.current) {
            clearTimeout(danceTimerRef.current);
            danceTimerRef.current = null;
        }
        setIsDancing(true);
        danceOpacity.setValue(0);
        danceEntrance.setValue(0);
        danceBeat.setValue(0);
        noteFloat.setValue(0);

        Animated.parallel([
            Animated.timing(danceOpacity, {
                toValue: 1,
                duration: 220,
                useNativeDriver: true,
            }),
            Animated.spring(danceEntrance, {
                toValue: 1,
                friction: 6,
                tension: 90,
                useNativeDriver: true,
            }),
        ]).start();

        try { danceLoopRef.current?.stop(); } catch {}
        danceLoopRef.current = Animated.loop(
            Animated.sequence([
                Animated.timing(danceBeat, { toValue: 1, duration: 220, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(danceBeat, { toValue: -1, duration: 220, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(danceBeat, { toValue: 0.85, duration: 200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
                Animated.timing(danceBeat, { toValue: -0.85, duration: 200, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
            ])
        );
        danceLoopRef.current.start();

        try { noteLoopRef.current?.stop(); } catch {}
        noteLoopRef.current = Animated.loop(
            Animated.sequence([
                Animated.timing(noteFloat, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
                Animated.timing(noteFloat, { toValue: 0, duration: 0, useNativeDriver: true }),
            ])
        );
        noteLoopRef.current.start();

        danceTimerRef.current = setTimeout(() => {
            stopDance();
        }, durationMs);
    }, [danceOpacity, danceEntrance, danceBeat, noteFloat, stopDance]);

    // Cada vez que invocan a Manguangua, entra bailando!
    useEffect(() => {
        if (visible) {
            triggerDance(3800);
        } else {
            if (danceTimerRef.current) clearTimeout(danceTimerRef.current);
            try { danceLoopRef.current?.stop(); } catch {}
            try { noteLoopRef.current?.stop(); } catch {}
            setIsDancing(false);
        }
        return () => {
            if (danceTimerRef.current) clearTimeout(danceTimerRef.current);
        };
    }, [visible, triggerDance]);

    // Manejo exacto del teclado en Android e iOS sin recortes ni espacios dobles
    const [keyboardHeight, setKeyboardHeight] = useState(0);
    const fullHeightRef = useRef(0);
    const [layoutHeight, setLayoutHeight] = useState(0);
    const listRef = useRef(null);

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const bg = activeColors?.bg || '#090B10';
    const border = activeColors?.border || 'rgba(255,255,255,0.09)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    // Cargar conversacion guardada (solo ultimas 24 horas) y preferencia de aviso
    useEffect(() => {
        if (!visible) return;
        let mounted = true;

        (async () => {
            try {
                const [savedChatStr, savedSoundStr] = await Promise.all([
                    AsyncStorage.getItem(CHAT_STORAGE_KEY),
                    AsyncStorage.getItem(SOUND_PREF_KEY),
                ]);
                if (!mounted) return;

                if (savedSoundStr !== null) {
                    setSoundEnabled(savedSoundStr === 'true');
                }

                const cutoff = Date.now() - HISTORY_TTL_MS;
                if (savedChatStr) {
                    const parsed = JSON.parse(savedChatStr);
                    const validMsgs = Array.isArray(parsed?.messages)
                        ? parsed.messages.filter((m) => m && Number(m.ts) >= cutoff)
                        : [];

                    if (validMsgs.length > 0) {
                        setMessages(validMsgs);
                        if (parsed?.memory && typeof parsed.memory === 'object') {
                            setMemory(parsed.memory);
                        }
                    } else {
                        const fresh = [createWelcomeMessage()];
                        setMessages(fresh);
                        setMemory({});
                        await AsyncStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify({ messages: fresh, memory: {} }));
                    }
                }
            } catch (e) {
                console.log('Manguangua history load error:', e?.message);
            } finally {
                if (mounted) {
                    setHydrated(true);
                    setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 120);
                }
            }
        })();

        return () => { mounted = false; };
    }, [visible]);

    // Persistir historial y memoria en el dispositivo (limpiando >24h)
    const persistChat = async (nextMessages, nextMemory) => {
        try {
            const cutoff = Date.now() - HISTORY_TTL_MS;
            const trimmed = nextMessages
                .filter((m) => m && Number(m.ts) >= cutoff)
                .slice(-60);
            await AsyncStorage.setItem(
                CHAT_STORAGE_KEY,
                JSON.stringify({ messages: trimmed, memory: nextMemory || {} })
            );
        } catch {}
    };

    const toggleSound = async () => {
        const next = !soundEnabled;
        setSoundEnabled(next);
        try {
            await AsyncStorage.setItem(SOUND_PREF_KEY, String(next));
        } catch {}
        if (next) {
            try { Vibration.vibrate(20); } catch {}
        }
    };

    const triggerReplyFeedback = () => {
        if (!soundEnabled) return;
        try {
            // Toque sutil tipo notificacion de mensaje recibido
            Vibration.vibrate(Platform.OS === 'android' ? [0, 22, 45, 18] : 20);
        } catch {}
    };

    useEffect(() => {
        if (!visible) {
            setKeyboardHeight(0);
            return;
        }
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

        const subShow = Keyboard.addListener(showEvent, (e) => {
            const h = e?.endCoordinates?.height || 0;
            setKeyboardHeight(h);
            setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
        });
        const subHide = Keyboard.addListener(hideEvent, () => {
            setKeyboardHeight(0);
        });

        return () => {
            subShow.remove();
            subHide.remove();
        };
    }, [visible]);

    const handleRootLayout = (e) => {
        const h = e.nativeEvent.layout.height;
        setLayoutHeight(h);
        if (keyboardHeight === 0 && h > fullHeightRef.current) {
            fullHeightRef.current = h;
        }
    };

    const osResizedDelta = fullHeightRef.current > 0 && layoutHeight > 0
        ? fullHeightRef.current - layoutHeight
        : 0;
    const extraKeyboardPadding = keyboardHeight > 0 && osResizedDelta < keyboardHeight * 0.45
        ? Math.max(0, keyboardHeight - insets.bottom)
        : 0;

    const sendQuestion = async (questionText) => {
        const clean = String(questionText || '').trim();
        if (!clean || isTyping) return;

        const now = Date.now();
        const userMsg = { id: `u_${now}`, from: 'user', text: clean, ts: now };
        const afterUser = [...messages, userMsg];
        setMessages(afterUser);
        setInput('');
        setIsTyping(true);
        persistChat(afterUser, memory);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);

        const result = await askManguanguaSmart(
            clean,
            { rates, history, valueDate, analytics, lastUpdated, memory },
            afterUser
        );

        const nextMemory = result.nextMemory ? { ...memory, ...result.nextMemory } : memory;
        if (result.nextMemory) {
            setMemory(nextMemory);
        }

        const botMsg = {
            id: `b_${Date.now()}`,
            from: 'bot',
            text: result.text,
            action: result.action || null,
            ts: Date.now(),
        };

        const afterBot = [...afterUser, botMsg];
        setMessages(afterBot);
        setIsTyping(false);
        persistChat(afterBot, nextMemory);
        triggerReplyFeedback();
        triggerDance(2400);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    };

    const handleClear = async () => {
        setIsTyping(false);
        setMemory({});
        const fresh = [
            {
                id: `welcome_${Date.now()}`,
                from: 'bot',
                text: 'Conversación borrada. Soy Manguangua, ¿en qué puedo ayudarte ahora?',
                ts: Date.now(),
            },
        ];
        setMessages(fresh);
        await persistChat(fresh, {});
    };

    const handleShareMessage = async (text) => {
        try {
            await Share.share({ message: text });
        } catch {}
    };

    const handleScanScreenshot = async () => {
        Keyboard.dismiss();
        try {
            const rawSession = await AsyncStorage.getItem(FINANCE_SESSION_KEY);
            const session = rawSession ? JSON.parse(rawSession) : null;

            if (!session?.token || !session?.user) {
                const gateMsg = {
                    id: `b_${Date.now()}`,
                    from: 'bot',
                    text: 'Para subir una captura de pantalla y que yo agregue tus deudas automáticamente, primero debes iniciar sesión o registrarte en Finanzas:',
                    action: { label: 'Iniciar sesión en Finanzas', tab: 'finance' },
                    ts: Date.now(),
                };
                const nextMsgs = [...messages, gateMsg];
                setMessages(nextMsgs);
                persistChat(nextMsgs, memory);
                triggerReplyFeedback();
                setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
                return;
            }

            // Guardar IDs actuales antes de abrir el escaner
            let beforeIds = new Set();
            try {
                const preRes = await axios.get(`${FINANCE_API_URL}/debts`, {
                    headers: { Authorization: `Bearer ${session.token}` },
                    timeout: 6000,
                });
                const preDebts = Array.isArray(preRes.data?.debts) ? preRes.data.debts : [];
                beforeIds = new Set(preDebts.map((d) => d.id));
            } catch {}

            await WebBrowser.openBrowserAsync(
                `${SCAN_DEBT_URL}#token=${encodeURIComponent(session.token)}`,
                {
                    toolbarColor: '#090B10',
                    controlsColor: accent,
                    showTitle: true,
                }
            );

            // Al volver del escaner, verificar si se agregaron nuevas deudas
            try {
                const postRes = await axios.get(`${FINANCE_API_URL}/debts`, {
                    headers: { Authorization: `Bearer ${session.token}` },
                    timeout: 6000,
                });
                const postDebts = Array.isArray(postRes.data?.debts) ? postRes.data.debts : [];
                const added = postDebts.filter((d) => d && !beforeIds.has(d.id));

                if (added.length > 0) {
                    const bcvUsd = parseFloat(rates?.bdv?.usd?.rate) || 0;
                    const binanceUsd = parseFloat(rates?.binance?.usd?.rate) || 0;
                    const totalPendingUsd = postDebts
                        .filter((d) => d && !d.completed)
                        .reduce((acc, d) => {
                            const insts = Array.isArray(d.installments) ? d.installments : [];
                            return acc + insts.reduce((s, i) => s + (i.paid ? 0 : Number(i.amount) || 0), 0);
                        }, 0);

                    const lines = [
                        `📸 ¡Captura procesada y destruida! Agregué ${added.length} deuda(s) a tus Finanzas:`,
                        ...added.map((d) => {
                            const nextDate = (d.installments || []).find((i) => i.dueDate)?.dueDate;
                            return `• ${d.provider}: $${formatNumber(d.totalAmount)} USD (${d.installmentsCount || 1} cuota${(d.installmentsCount || 1) === 1 ? '' : 's'}${nextDate ? ` · próx. ${nextDate} 🔔` : ' · sin fecha'})`;
                        }),
                        '',
                        `Total acumulado: $${formatNumber(totalPendingUsd)} USD`,
                    ];
                    if (bcvUsd > 0) lines.push(`• A tasa BCV: ${formatNumber(totalPendingUsd * bcvUsd)} Bs`);
                    if (binanceUsd > 0) lines.push(`• A Binance P2P: ${formatNumber(totalPendingUsd * binanceUsd)} Bs`);

                    const confirmMsg = {
                        id: `b_${Date.now()}`,
                        from: 'bot',
                        text: lines.join('\n'),
                        action: { label: 'Ver mis Finanzas', tab: 'finance' },
                        ts: Date.now(),
                    };
                    const nextMsgs = [...messages, confirmMsg];
                    setMessages(nextMsgs);
                    persistChat(nextMsgs, memory);
                    triggerReplyFeedback();
                    triggerDance(3400);
                    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
                }
            } catch {}
        } catch (err) {
            console.log('Scan screenshot flow error:', err?.message);
        }
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            presentationStyle="fullScreen"
            statusBarTranslucent={false}
            onRequestClose={onClose}
        >
            <SafeAreaView
                style={[styles.safe, { backgroundColor: bg }]}
                edges={['top', 'bottom']}
                onLayout={handleRootLayout}
            >
                <StatusBar barStyle={activeColors?.isDark === false ? 'dark-content' : 'light-content'} />

                <View style={[styles.container, { paddingBottom: extraKeyboardPadding }]}>
                    {/* Header de chat */}
                    <View style={[styles.header, { backgroundColor: surface, borderBottomColor: border }]}>
                        <TouchableOpacity
                            onPress={() => {
                                Keyboard.dismiss();
                                onClose?.();
                            }}
                            style={styles.backBtn}
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                            <Ionicons name="arrow-back" size={22} color={textMain} />
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => triggerDance(3600)}
                            style={styles.avatarWrap}
                        >
                            <Image source={MANGUANGUA_AVATAR} style={[styles.avatarImg, { borderColor: accent }]} />
                            <View style={[styles.onlineDot, { borderColor: surface }]} />
                        </TouchableOpacity>

                        <View style={{ flex: 1 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={[styles.botName, { color: textMain }]}>Manguangua</Text>
                                <View style={[styles.aiTag, { backgroundColor: accent + '22' }]}>
                                    <Text style={[styles.aiTagText, { color: accent }]}>IA</Text>
                                </View>
                            </View>
                            <Text style={[styles.botStatus, { color: isTyping ? accent : '#22C55E' }]}>
                                {isTyping ? 'Escribiendo...' : 'En línea · Asistente de La Tasa'}
                            </Text>
                        </View>

                        <TouchableOpacity
                            onPress={toggleSound}
                            style={[styles.iconBtn, { backgroundColor: surfaceAlt }]}
                            accessibilityLabel="Activar o silenciar aviso de respuesta"
                        >
                            <Ionicons
                                name={soundEnabled ? 'volume-high-outline' : 'volume-mute-outline'}
                                size={18}
                                color={soundEnabled ? accent : textSub}
                            />
                        </TouchableOpacity>

                        <TouchableOpacity onPress={handleClear} style={[styles.iconBtn, { backgroundColor: surfaceAlt }]}>
                            <Ionicons name="trash-outline" size={17} color={textSub} />
                        </TouchableOpacity>
                    </View>

                    {/* Lista de mensajes */}
                    <FlatList
                        ref={listRef}
                        data={messages}
                        keyExtractor={(item) => item.id}
                        style={styles.list}
                        contentContainerStyle={styles.listContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        onContentSizeChange={() => {
                            if (hydrated) listRef.current?.scrollToEnd({ animated: false });
                        }}
                        ListHeaderComponent={
                            <View style={styles.sessionNoticeWrap}>
                                <View style={[styles.sessionNotice, { backgroundColor: surface, borderColor: border }]}>
                                    <Ionicons name="time-outline" size={12} color={textSub} />
                                    <Text style={[styles.sessionNoticeText, { color: textSub }]}>
                                        Chat privado · Historial guardado 24h en tu dispositivo
                                    </Text>
                                </View>
                            </View>
                        }
                        ListFooterComponent={
                            isTyping ? (
                                <View style={[styles.row, styles.rowLeft, { marginTop: 4 }]}>
                                    <Image source={MANGUANGUA_AVATAR} style={styles.miniAvatar} />
                                    <View style={[styles.typingBubble, { backgroundColor: surface, borderColor: border }]}>
                                        <Text style={[styles.typingText, { color: textSub }]}>Manguangua está escribiendo...</Text>
                                    </View>
                                </View>
                            ) : null
                        }
                        renderItem={({ item }) => {
                            const isUser = item.from === 'user';
                            return (
                                <View style={[styles.row, isUser ? styles.rowRight : styles.rowLeft]}>
                                    {!isUser && (
                                        <Image source={MANGUANGUA_AVATAR} style={styles.miniAvatar} />
                                    )}
                                    <TouchableOpacity
                                        activeOpacity={0.92}
                                        onLongPress={() => handleShareMessage(item.text)}
                                        delayLongPress={400}
                                        style={[
                                            styles.bubble,
                                            isUser
                                                ? [styles.bubbleUser, { backgroundColor: accent }]
                                                : [styles.bubbleBot, { backgroundColor: surface, borderColor: border }],
                                        ]}
                                    >
                                        <Text style={[styles.msgText, { color: isUser ? '#090B10' : textMain, fontWeight: isUser ? '600' : '400' }]}>
                                            {item.text}
                                        </Text>

                                        {item.action && (
                                            <TouchableOpacity
                                                activeOpacity={0.85}
                                                onPress={() => {
                                                    Keyboard.dismiss();
                                                    onAction?.(item.action);
                                                }}
                                                style={[styles.actionChip, { backgroundColor: accent + '20', borderColor: accent + '55' }]}
                                            >
                                                <Text style={[styles.actionChipText, { color: accent }]}>{item.action.label}</Text>
                                                <Ionicons name="arrow-forward" size={13} color={accent} />
                                            </TouchableOpacity>
                                        )}

                                        <View style={styles.metaRow}>
                                            <Text style={[styles.timeText, { color: isUser ? 'rgba(9,11,16,0.65)' : textSub }]}>
                                                {formatTime(item.ts)}
                                            </Text>
                                            {isUser && (
                                                <Ionicons name="checkmark-done" size={13} color="rgba(9,11,16,0.72)" />
                                            )}
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            );
                        }}
                    />

                    {/* Avatar transparente de Manguangua bailando al invocarlo */}
                    {isDancing && (
                        <View
                            pointerEvents="box-none"
                            style={[styles.dancerOverlay, { bottom: keyboardHeight > 0 ? 74 : 82 }]}
                        >
                            <TouchableOpacity activeOpacity={0.9} onPress={stopDance}>
                                <Animated.View
                                    style={[
                                        styles.dancerStage,
                                        {
                                            opacity: danceOpacity,
                                            transform: [
                                                {
                                                    translateY: danceEntrance.interpolate({
                                                        inputRange: [0, 1],
                                                        outputRange: [44, 0],
                                                    }),
                                                },
                                                {
                                                    scale: danceEntrance.interpolate({
                                                        inputRange: [0, 1],
                                                        outputRange: [0.45, 1],
                                                    }),
                                                },
                                            ],
                                        },
                                    ]}
                                >
                                    <Animated.Text
                                        style={[
                                            styles.musicNoteLeft,
                                            {
                                                opacity: noteFloat.interpolate({
                                                    inputRange: [0, 0.2, 0.85, 1],
                                                    outputRange: [0, 1, 0.9, 0],
                                                }),
                                                transform: [
                                                    {
                                                        translateY: noteFloat.interpolate({
                                                            inputRange: [0, 1],
                                                            outputRange: [8, -24],
                                                        }),
                                                    },
                                                ],
                                            },
                                        ]}
                                    >
                                        🎵
                                    </Animated.Text>
                                    <Animated.Text
                                        style={[
                                            styles.musicNoteRight,
                                            {
                                                opacity: noteFloat.interpolate({
                                                    inputRange: [0, 0.3, 0.9, 1],
                                                    outputRange: [0, 1, 0.85, 0],
                                                }),
                                                transform: [
                                                    {
                                                        translateY: noteFloat.interpolate({
                                                            inputRange: [0, 1],
                                                            outputRange: [12, -28],
                                                        }),
                                                    },
                                                ],
                                            },
                                        ]}
                                    >
                                        ✨
                                    </Animated.Text>

                                    <Animated.Image
                                        source={MANGUANGUA_DANCER}
                                        resizeMode="contain"
                                        style={[
                                            styles.dancerImg,
                                            {
                                                transform: [
                                                    {
                                                        translateX: danceBeat.interpolate({
                                                            inputRange: [-1, 0, 1],
                                                            outputRange: [-7, 0, 7],
                                                        }),
                                                    },
                                                    {
                                                        translateY: danceBeat.interpolate({
                                                            inputRange: [-1, 0, 1],
                                                            outputRange: [-9, 2, -9],
                                                        }),
                                                    },
                                                    {
                                                        rotate: danceBeat.interpolate({
                                                            inputRange: [-1, 0, 1],
                                                            outputRange: ['-9deg', '0deg', '9deg'],
                                                        }),
                                                    },
                                                    {
                                                        scaleX: danceBeat.interpolate({
                                                            inputRange: [-1, 0, 1],
                                                            outputRange: [0.96, 1.04, 0.96],
                                                        }),
                                                    },
                                                    {
                                                        scaleY: danceBeat.interpolate({
                                                            inputRange: [-1, 0, 1],
                                                            outputRange: [1.05, 0.96, 1.05],
                                                        }),
                                                    },
                                                ],
                                            },
                                        ]}
                                    />
                                </Animated.View>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Barra de escritura limpia + botón de escáner de captura */}
                    <View style={[styles.composer, { backgroundColor: surface, borderTopColor: border }]}>
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={handleScanScreenshot}
                            disabled={isTyping}
                            accessibilityLabel="Subir captura de deudas"
                            style={[styles.cameraBtn, { backgroundColor: surfaceAlt, borderColor: border }]}
                        >
                            <Ionicons name="camera-outline" size={20} color={accent} />
                        </TouchableOpacity>
                        <TextInput
                            value={input}
                            onChangeText={setInput}
                            placeholder="Escribe tu mensaje..."
                            placeholderTextColor={textSub + '90'}
                            multiline
                            maxLength={400}
                            textAlignVertical="center"
                            style={[
                                styles.input,
                                {
                                    color: textMain,
                                    backgroundColor: surfaceAlt,
                                    borderColor: border,
                                },
                            ]}
                        />
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => sendQuestion(input)}
                            disabled={!input.trim() || isTyping}
                            style={[
                                styles.sendBtn,
                                { backgroundColor: input.trim() && !isTyping ? accent : surfaceAlt },
                            ]}
                        >
                            <Ionicons name="send" size={18} color={input.trim() && !isTyping ? '#090B10' : textSub} />
                        </TouchableOpacity>
                    </View>
                </View>
            </SafeAreaView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    safe: {
        flex: 1,
    },
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 11,
        borderBottomWidth: 1,
        gap: 9,
    },
    backBtn: {
        padding: 4,
    },
    avatarWrap: {
        position: 'relative',
    },
    avatarImg: {
        width: 42,
        height: 42,
        borderRadius: 21,
        borderWidth: 1.5,
        backgroundColor: '#0B1220',
    },
    onlineDot: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 11,
        height: 11,
        borderRadius: 6,
        backgroundColor: '#22C55E',
        borderWidth: 2,
    },
    botName: {
        fontSize: 16.5,
        fontWeight: '800',
    },
    aiTag: {
        paddingHorizontal: 6,
        paddingVertical: 1.5,
        borderRadius: 6,
    },
    aiTagText: {
        fontSize: 9.5,
        fontWeight: '900',
    },
    botStatus: {
        fontSize: 11.5,
        fontWeight: '600',
        marginTop: 1,
    },
    iconBtn: {
        width: 35,
        height: 35,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    list: {
        flex: 1,
    },
    listContent: {
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 16,
        gap: 10,
    },
    sessionNoticeWrap: {
        alignItems: 'center',
        marginBottom: 6,
    },
    sessionNotice: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 1,
    },
    sessionNoticeText: {
        fontSize: 11,
        fontWeight: '600',
    },
    row: {
        flexDirection: 'row',
        width: '100%',
        alignItems: 'flex-end',
        gap: 7,
    },
    rowRight: {
        justifyContent: 'flex-end',
    },
    rowLeft: {
        justifyContent: 'flex-start',
    },
    miniAvatar: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: '#0B1220',
    },
    bubble: {
        maxWidth: '80%',
        paddingHorizontal: 14,
        paddingTop: 10,
        paddingBottom: 7,
        borderRadius: 18,
    },
    bubbleUser: {
        borderBottomRightRadius: 4,
    },
    bubbleBot: {
        borderWidth: 1,
        borderBottomLeftRadius: 4,
    },
    msgText: {
        fontSize: 14.2,
        lineHeight: 20.5,
    },
    actionChip: {
        marginTop: 9,
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 11,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    actionChipText: {
        fontSize: 12,
        fontWeight: '800',
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 4,
        marginTop: 5,
    },
    timeText: {
        fontSize: 10,
        fontWeight: '500',
    },
    typingBubble: {
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: 13,
        paddingVertical: 9,
    },
    typingText: {
        fontSize: 12.5,
        fontStyle: 'italic',
    },
    composer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderTopWidth: 1,
    },
    input: {
        flex: 1,
        minHeight: 44,
        maxHeight: 110,
        borderRadius: 22,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 10,
        fontSize: 14.5,
        lineHeight: 20,
    },
    cameraBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sendBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dancerOverlay: {
        position: 'absolute',
        right: 10,
        zIndex: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dancerStage: {
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 14,
    },
    dancerImg: {
        width: 104,
        height: 205,
    },
    musicNoteLeft: {
        position: 'absolute',
        top: 6,
        left: 2,
        fontSize: 18,
    },
    musicNoteRight: {
        position: 'absolute',
        top: 0,
        right: 4,
        fontSize: 18,
    },
});

export default ManguanguaModal;
