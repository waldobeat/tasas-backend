import React, { useState, useRef, useEffect } from 'react';
import {
    Modal,
    View,
    Text,
    Image,
    TextInput,
    TouchableOpacity,
    FlatList,
    ScrollView,
    StyleSheet,
    Keyboard,
    Platform,
    StatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { askManguanguaSmart } from '../utils/manguanguaEngine';

const MANGUANGUA_AVATAR = require('../../assets/manguangua-avatar.png');

const QUICK_PROMPTS = [
    '¿Cuánto son 12$ en bolívares?',
    '¿Cómo está Binance?',
    '¿Me conviene pagar $50 en bolívares?',
    'Tasas de hoy',
    '5000 bs en dólares',
    '¿Cuánto subió el dólar?',
];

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
    const [messages, setMessages] = useState([
        {
            id: 'welcome',
            from: 'bot',
            text: '¡Hola! Soy Manguangua, tu asistente inteligente de La Tasa.\n\nPregúntame lo que quieras: cuánto son 12$ en bolívares, cómo está Binance, si te conviene pagar en bolívares o cualquier duda de la app.',
            ts: Date.now(),
        },
    ]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const [memory, setMemory] = useState({});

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

    // Si el sistema ya redimensiono el modal (adjustResize), no duplicamos el padding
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
        const updatedMessages = [...messages, userMsg];
        setMessages(updatedMessages);
        setInput('');
        setIsTyping(true);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);

        const result = await askManguanguaSmart(
            clean,
            { rates, history, valueDate, analytics, lastUpdated, memory },
            updatedMessages
        );

        if (result.nextMemory) {
            setMemory((prev) => ({ ...prev, ...result.nextMemory }));
        }

        const botMsg = {
            id: `b_${Date.now()}`,
            from: 'bot',
            text: result.text,
            action: result.action || null,
            ts: Date.now(),
        };

        setMessages((prev) => [...prev, botMsg]);
        setIsTyping(false);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    };

    const handleClear = () => {
        setIsTyping(false);
        setMemory({});
        setMessages([
            {
                id: `welcome_${Date.now()}`,
                from: 'bot',
                text: '¡Chat reiniciado! Soy Manguangua, ¿en qué puedo ayudarte ahora?',
                ts: Date.now(),
            },
        ]);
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

                        <View style={styles.avatarWrap}>
                            <Image source={MANGUANGUA_AVATAR} style={[styles.avatarImg, { borderColor: accent }]} />
                            <View style={[styles.onlineDot, { borderColor: surface }]} />
                        </View>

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
                        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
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
                                    <View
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
                                    </View>
                                </View>
                            );
                        }}
                    />

                    {/* Sugerencias rapidas (se ocultan mientras el teclado esta abierto para dejar maximo espacio visible) */}
                    {keyboardHeight === 0 && (
                        <View style={[styles.quickBar, { borderTopColor: border, backgroundColor: bg }]}>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickScroll}>
                                {QUICK_PROMPTS.map((q) => (
                                    <TouchableOpacity
                                        key={q}
                                        activeOpacity={0.75}
                                        onPress={() => sendQuestion(q)}
                                        style={[styles.quickChip, { backgroundColor: surface, borderColor: border }]}
                                    >
                                        <Text style={[styles.quickChipText, { color: textMain }]}>{q}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>
                    )}

                    {/* Barra de escritura siempre visible encima del teclado */}
                    <View style={[styles.composer, { backgroundColor: surface, borderTopColor: border }]}>
                        <TextInput
                            value={input}
                            onChangeText={setInput}
                            placeholder="Escribe tu pregunta a Manguangua..."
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
        gap: 10,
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
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    list: {
        flex: 1,
    },
    listContent: {
        paddingHorizontal: 12,
        paddingVertical: 14,
        gap: 10,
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
    quickBar: {
        borderTopWidth: 1,
        paddingVertical: 8,
    },
    quickScroll: {
        paddingHorizontal: 12,
        gap: 7,
    },
    quickChip: {
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
    },
    quickChipText: {
        fontSize: 12,
        fontWeight: '700',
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
    sendBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default ManguanguaModal;
