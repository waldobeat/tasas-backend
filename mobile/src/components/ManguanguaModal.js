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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { askManguangua } from '../utils/manguanguaEngine';

const QUICK_PROMPTS = [
    '¿Cuánto son 12$ en bolívares?',
    '¿Cómo está Binance?',
    'Tasas de hoy',
    '¿Cuál es la brecha?',
    'Tendencia de 7 días',
    '¿Cómo activo modo navideño?',
];

function renderFormattedText(text, textColor, accent) {
    const segments = String(text || '').split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return segments.map((seg, i) => {
        if (seg.startsWith('**') && seg.endsWith('**')) {
            return (
                <Text key={i} style={{ fontWeight: '800', color: textColor }}>
                    {seg.slice(2, -2)}
                </Text>
            );
        }
        if (seg.startsWith('*') && seg.endsWith('*')) {
            return (
                <Text key={i} style={{ fontStyle: 'italic', color: accent }}>
                    {seg.slice(1, -1)}
                </Text>
            );
        }
        return <Text key={i} style={{ color: textColor }}>{seg}</Text>;
    });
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
            text: '¡Hola! Soy **Manguangua** 🥭, tu asistente IA de La Tasa.\n\nPregúntame lo que quieras: *"¿cómo está Binance?"*, *"¿cuánto son 12$ en bolívares?"*, *"¿cuál es la brecha?"* o cualquier duda de la app.',
            ts: Date.now(),
        },
    ]);
    const [input, setInput] = useState('');
    const listRef = useRef(null);

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const bg = activeColors?.bg || '#090B10';
    const border = activeColors?.border || 'rgba(255,255,255,0.09)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    const sendQuestion = (questionText) => {
        const clean = String(questionText || '').trim();
        if (!clean) return;

        const userMsg = {
            id: `u_${Date.now()}`,
            from: 'user',
            text: clean,
            ts: Date.now(),
        };

        const replyText = askManguangua(clean, {
            rates,
            history,
            valueDate,
            analytics,
            lastUpdated,
        });

        const botMsg = {
            id: `b_${Date.now() + 1}`,
            from: 'bot',
            text: replyText,
            ts: Date.now() + 1,
        };

        setMessages((prev) => [...prev, userMsg, botMsg]);
        setInput('');
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    };

    const handleClear = () => {
        setMessages([
            {
                id: `welcome_${Date.now()}`,
                from: 'bot',
                text: '¡Chat reiniciado! 🥭 Soy **Manguangua**, ¿en qué te puedo ayudar ahora?',
                ts: Date.now(),
            },
        ]);
    };

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <View style={styles.backdrop}>
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={[styles.sheet, { backgroundColor: bg, borderColor: border }]}
                >
                    {/* Header Manguangua */}
                    <View style={[styles.header, { backgroundColor: surface, borderBottomColor: border }]}>
                        <View style={styles.headerLeft}>
                            <View style={[styles.avatar, { backgroundColor: '#F59E0B22', borderColor: '#F59E0B' }]}>
                                <Text style={{ fontSize: 22 }}>🥭</Text>
                                <View style={styles.onlineDot} />
                            </View>
                            <View>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    <Text style={[styles.botName, { color: textMain }]}>Manguangua</Text>
                                    <View style={[styles.aiTag, { backgroundColor: accent + '22' }]}>
                                        <Text style={[styles.aiTagText, { color: accent }]}>IA</Text>
                                    </View>
                                </View>
                                <Text style={[styles.botSub, { color: textSub }]}>Asistente en vivo de La Tasa</Text>
                            </View>
                        </View>

                        <View style={{ flexDirection: 'row', gap: 8 }}>
                            <TouchableOpacity
                                onPress={handleClear}
                                style={[styles.headerBtn, { backgroundColor: surfaceAlt }]}
                            >
                                <Ionicons name="refresh" size={17} color={textSub} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                onPress={onClose}
                                style={[styles.headerBtn, { backgroundColor: surfaceAlt }]}
                            >
                                <Ionicons name="close" size={19} color={textMain} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Mensajes */}
                    <FlatList
                        ref={listRef}
                        data={messages}
                        keyExtractor={(item) => item.id}
                        style={styles.list}
                        contentContainerStyle={styles.listContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
                        renderItem={({ item }) => {
                            const isUser = item.from === 'user';
                            return (
                                <View style={[styles.row, isUser ? styles.rowRight : styles.rowLeft]}>
                                    <View
                                        style={[
                                            styles.bubble,
                                            isUser
                                                ? { backgroundColor: accent, borderColor: accent }
                                                : { backgroundColor: surface, borderColor: border },
                                        ]}
                                    >
                                        {!isUser && (
                                            <Text style={styles.botLabel}>🥭 Manguangua</Text>
                                        )}
                                        <Text style={styles.msgText}>
                                            {isUser
                                                ? <Text style={{ color: '#090B10', fontWeight: '700' }}>{item.text}</Text>
                                                : renderFormattedText(item.text, textMain, accent)}
                                        </Text>
                                    </View>
                                </View>
                            );
                        }}
                    />

                    {/* Sugerencias rapidas */}
                    <View style={[styles.quickWrap, { borderTopColor: border }]}>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickScroll}>
                            {QUICK_PROMPTS.map((q) => (
                                <TouchableOpacity
                                    key={q}
                                    activeOpacity={0.78}
                                    onPress={() => sendQuestion(q)}
                                    style={[styles.quickChip, { backgroundColor: surface, borderColor: border }]}
                                >
                                    <Text style={[styles.quickChipText, { color: textMain }]}>{q}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>

                    {/* Input */}
                    <View style={[styles.composer, { backgroundColor: surface, borderTopColor: border }]}>
                        <TextInput
                            value={input}
                            onChangeText={setInput}
                            placeholder="Pregúntale a Manguangua..."
                            placeholderTextColor={textSub + '85'}
                            returnKeyType="send"
                            onSubmitEditing={() => sendQuestion(input)}
                            style={[styles.input, { color: textMain, backgroundColor: surfaceAlt }]}
                        />
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => sendQuestion(input)}
                            disabled={!input.trim()}
                            style={[
                                styles.sendBtn,
                                { backgroundColor: input.trim() ? accent : surfaceAlt },
                            ]}
                        >
                            <Ionicons name="send" size={16} color={input.trim() ? '#090B10' : textSub} />
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(3, 6, 12, 0.72)',
        justifyContent: 'flex-end',
    },
    sheet: {
        height: '86%',
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        borderTopWidth: 1,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderBottomWidth: 1,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
    },
    avatar: {
        width: 42,
        height: 42,
        borderRadius: 21,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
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
        borderColor: '#131722',
    },
    botName: {
        fontSize: 16.5,
        fontWeight: '900',
    },
    aiTag: {
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 999,
    },
    aiTagText: {
        fontSize: 10,
        fontWeight: '900',
    },
    botSub: {
        fontSize: 11.5,
        marginTop: 1,
    },
    headerBtn: {
        width: 34,
        height: 34,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    list: {
        flex: 1,
    },
    listContent: {
        padding: 14,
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
        maxWidth: '86%',
        borderRadius: 20,
        borderWidth: 1,
        paddingHorizontal: 14,
        paddingVertical: 10,
        gap: 4,
    },
    botLabel: {
        fontSize: 11,
        fontWeight: '800',
        color: '#FBBF24',
    },
    msgText: {
        fontSize: 13.8,
        lineHeight: 20,
    },
    quickWrap: {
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
        paddingTop: 10,
        paddingBottom: Platform.OS === 'ios' ? 26 : 14,
        borderTopWidth: 1,
    },
    input: {
        flex: 1,
        borderRadius: 18,
        paddingHorizontal: 14,
        paddingVertical: 11,
        fontSize: 14,
    },
    sendBtn: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default ManguanguaModal;
