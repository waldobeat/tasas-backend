import React, { useState, useRef } from 'react';
import {
    Modal,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    FlatList,
    ScrollView,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { askManguangua } from '../utils/manguanguaEngine';

const QUICK_PROMPTS = [
    '¿Cuánto son 12$ en bolívares?',
    '¿Cómo está Binance?',
    'Tasas de hoy',
    '¿Cuál es la brecha?',
    '5000 bs en dólares',
    'Tendencia de 7 días',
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
    rates,
    history,
    valueDate,
    analytics,
    lastUpdated,
    activeColors,
    theme,
}) => {
    const [messages, setMessages] = useState([
        {
            id: 'welcome',
            from: 'bot',
            text: 'Hola, soy Manguangua, tu asistente de La Tasa.\n\n¿En qué puedo ayudarte hoy? Pregúntame por el Dólar BCV, Binance P2P o cuánto es cualquier monto en bolívares.',
            ts: Date.now(),
        },
    ]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const listRef = useRef(null);

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const bg = activeColors?.bg || '#090B10';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    const sendQuestion = (questionText) => {
        const clean = String(questionText || '').trim();
        if (!clean || isTyping) return;

        const now = Date.now();
        const userMsg = { id: `u_${now}`, from: 'user', text: clean, ts: now };
        setMessages((prev) => [...prev, userMsg]);
        setInput('');
        setIsTyping(true);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);

        const replyText = askManguangua(clean, {
            rates,
            history,
            valueDate,
            analytics,
            lastUpdated,
        });

        setTimeout(() => {
            const botMsg = { id: `b_${Date.now()}`, from: 'bot', text: replyText, ts: Date.now() };
            setMessages((prev) => [...prev, botMsg]);
            setIsTyping(false);
            setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
        }, 280);
    };

    const handleClear = () => {
        setIsTyping(false);
        setMessages([
            {
                id: `welcome_${Date.now()}`,
                from: 'bot',
                text: 'Conversación reiniciada. Hola, soy Manguangua, ¿en qué puedo ayudarte?',
                ts: Date.now(),
            },
        ]);
    };

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
            <SafeAreaView style={[styles.safe, { backgroundColor: bg }]} edges={['top', 'bottom']}>
                <StatusBar barStyle={activeColors?.isDark === false ? 'dark-content' : 'light-content'} />

                {/* Barra superior tipo Chat nativo */}
                <View style={[styles.header, { backgroundColor: surface, borderBottomColor: border }]}>
                    <TouchableOpacity onPress={onClose} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                        <Ionicons name="arrow-back" size={22} color={textMain} />
                    </TouchableOpacity>

                    <View style={[styles.avatar, { backgroundColor: accent + '20', borderColor: accent }]}>
                        <Ionicons name="sparkles" size={19} color={accent} />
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

                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    {/* Historial de chat */}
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
                                        <View style={styles.metaRow}>
                                            <Text style={[styles.timeText, { color: isUser ? 'rgba(9,11,16,0.65)' : textSub }]}>
                                                {formatTime(item.ts)}
                                            </Text>
                                            {isUser && (
                                                <Ionicons name="checkmark-done" size={13} color="rgba(9,11,16,0.7)" />
                                            )}
                                        </View>
                                    </View>
                                </View>
                            );
                        }}
                    />

                    {/* Chips de preguntas rapidas */}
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

                    {/* Barra de escritura tipo WhatsApp */}
                    <View style={[styles.composer, { backgroundColor: surface, borderTopColor: border }]}>
                        <TextInput
                            value={input}
                            onChangeText={setInput}
                            placeholder="Escribe tu pregunta a Manguangua..."
                            placeholderTextColor={textSub + '88'}
                            returnKeyType="send"
                            onSubmitEditing={() => sendQuestion(input)}
                            style={[styles.input, { color: textMain, backgroundColor: surfaceAlt }]}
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
                            <Ionicons name="send" size={17} color={input.trim() && !isTyping ? '#090B10' : textSub} />
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </Modal>
    );
};

const styles = StyleSheet.create({
    safe: {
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
    avatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    onlineDot: {
        position: 'absolute',
        bottom: -1,
        right: -1,
        width: 11,
        height: 11,
        borderRadius: 6,
        backgroundColor: '#22C55E',
        borderWidth: 2,
    },
    botName: {
        fontSize: 16,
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
        paddingHorizontal: 14,
        paddingVertical: 14,
        gap: 10,
    },
    row: {
        flexDirection: 'row',
        width: '100%',
    },
    rowRight: {
        justifyContent: 'flex-end',
    },
    rowLeft: {
        justifyContent: 'flex-start',
    },
    bubble: {
        maxWidth: '84%',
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
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderTopWidth: 1,
    },
    input: {
        flex: 1,
        borderRadius: 22,
        paddingHorizontal: 16,
        paddingVertical: 10,
        fontSize: 14.5,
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
