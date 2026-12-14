import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    FlatList,
    StyleSheet,
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Keyboard,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { OneSignal } from 'react-native-onesignal';
import axios from 'axios';
import BrandLogo from './BrandLogo';

const CHAT_API = 'https://tasas-backend.onrender.com/api/chat';
const DEVICE_ID_KEY = 'latasa_device_id_v1';
const CHAT_USER_KEY = 'latasa_chat_user_v1';
const POLL_INTERVAL_MS = 5000;

async function getOrCreateDeviceId() {
    let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
        id = `app_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        await AsyncStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
}

function formatMsgTime(ts) {
    if (!ts) return '';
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

function renderTextWithMentions(text, accent, textColor) {
    const parts = String(text || '').split(/(@[a-zA-Z0-9_]{3,18})/g);
    return parts.map((part, idx) => {
        if (/^@[a-zA-Z0-9_]{3,18}$/.test(part)) {
            return (
                <Text key={idx} style={{ color: accent, fontWeight: '800' }}>
                    {part}
                </Text>
            );
        }
        return (
            <Text key={idx} style={{ color: textColor }}>
                {part}
            </Text>
        );
    });
}

const ChatTab = ({ activeColors, theme }) => {
    const [deviceId, setDeviceId] = useState('');
    const [user, setUser] = useState(null); // { username, usernameLower }
    const [checkingUser, setCheckingUser] = useState(true);

    // Registro de usuario unico
    const [usernameInput, setUsernameInput] = useState('');
    const [registering, setRegistering] = useState(false);
    const [registerError, setRegisterError] = useState('');

    // Mensajes
    const [messages, setMessages] = useState([]);
    const [loadingMsgs, setLoadingMsgs] = useState(false);
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState('');

    const listRef = useRef(null);
    const inputRef = useRef(null);

    const surface = activeColors?.surface || '#131722';
    const surfaceAlt = activeColors?.surfaceAlt || '#1B2030';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#8E99AD';
    const accent = theme?.primary || '#38BDF8';

    const syncOneSignalChatTag = useCallback((usernameLower) => {
        if (!usernameLower) return;
        try {
            OneSignal.User.addTag('chat_user', usernameLower);
        } catch (e) {
            console.log('OneSignal chat_user tag skipped:', e?.message);
        }
    }, []);

    const fetchMessages = useCallback(async (showSpinner = false) => {
        if (showSpinner) setLoadingMsgs(true);
        try {
            const res = await axios.get(`${CHAT_API}/messages?limit=80`, { timeout: 10000 });
            if (Array.isArray(res.data?.messages)) {
                setMessages(res.data.messages);
            }
        } catch (e) {
            console.log('Chat fetch error:', e?.message);
        } finally {
            if (showSpinner) setLoadingMsgs(false);
        }
    }, []);

    // Cargar deviceId y usuario registrado
    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const id = await getOrCreateDeviceId();
                if (!mounted) return;
                setDeviceId(id);

                const cachedStr = await AsyncStorage.getItem(CHAT_USER_KEY);
                if (cachedStr) {
                    const cached = JSON.parse(cachedStr);
                    if (cached?.username && cached?.usernameLower) {
                        setUser(cached);
                        syncOneSignalChatTag(cached.usernameLower);
                        setCheckingUser(false);
                    }
                }

                // Verificar contra el servidor (por si ya estaba registrado)
                const res = await axios.get(`${CHAT_API}/me`, {
                    params: { deviceId: id },
                    timeout: 8000,
                });
                if (!mounted) return;
                if (res.data?.registered && res.data?.user?.username) {
                    const srvUser = {
                        username: res.data.user.username,
                        usernameLower: res.data.user.usernameLower,
                    };
                    setUser(srvUser);
                    await AsyncStorage.setItem(CHAT_USER_KEY, JSON.stringify(srvUser));
                    syncOneSignalChatTag(srvUser.usernameLower);
                }
            } catch (e) {
                console.log('Chat init error:', e?.message);
            } finally {
                if (mounted) setCheckingUser(false);
            }
        })();

        return () => { mounted = false; };
    }, [syncOneSignalChatTag]);

    // Auto-actualizacion cada 5s mientras esta en la pestana Chat
    useEffect(() => {
        if (!user) return;
        fetchMessages(true);
        const interval = setInterval(() => fetchMessages(false), POLL_INTERVAL_MS);
        return () => clearInterval(interval);
    }, [user, fetchMessages]);

    const handleRegister = async () => {
        const cleaned = usernameInput.trim().replace(/^@+/, '');
        if (!/^[a-zA-Z0-9_]{3,18}$/.test(cleaned)) {
            setRegisterError('Usa entre 3 y 18 caracteres (solo letras, números o _).');
            return;
        }
        setRegisterError('');
        setRegistering(true);
        Keyboard.dismiss();

        try {
            const id = deviceId || await getOrCreateDeviceId();
            const res = await axios.post(
                `${CHAT_API}/register`,
                { deviceId: id, username: cleaned },
                { timeout: 10000 }
            );
            if (res.data?.ok && res.data?.user) {
                const newUser = res.data.user;
                setUser(newUser);
                await AsyncStorage.setItem(CHAT_USER_KEY, JSON.stringify(newUser));
                syncOneSignalChatTag(newUser.usernameLower);
            } else {
                setRegisterError(res.data?.error || 'No se pudo registrar el usuario.');
            }
        } catch (err) {
            const msg = err?.response?.data?.error || 'Sin conexión con el servidor. Intenta de nuevo.';
            setRegisterError(msg);
        } finally {
            setRegistering(false);
        }
    };

    const handleMentionUser = (targetUsername) => {
        if (!targetUsername || targetUsername.toLowerCase() === user?.usernameLower) return;
        const mentionToken = `@${targetUsername} `;
        setDraft((prev) => (prev.includes(mentionToken) ? prev : `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${mentionToken}`));
        inputRef.current?.focus();
    };

    const handleSend = async () => {
        const text = draft.trim();
        if (!text || sending) return;

        setSending(true);
        setSendError('');
        try {
            const res = await axios.post(
                `${CHAT_API}/messages`,
                { deviceId, text },
                { timeout: 10000 }
            );
            if (res.data?.ok && res.data?.message) {
                setDraft('');
                setMessages((prev) => {
                    const exists = prev.some((m) => m.id === res.data.message.id);
                    return exists ? prev : [...prev, res.data.message];
                });
                setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
            }
        } catch (err) {
            if (err?.response?.data?.code === 'UNREGISTERED') {
                await AsyncStorage.removeItem(CHAT_USER_KEY);
                setUser(null);
            } else {
                setSendError(err?.response?.data?.error || 'No se pudo enviar el mensaje.');
            }
        } finally {
            setSending(false);
        }
    };

    if (checkingUser) {
        return (
            <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={accent} />
                <Text style={[styles.loadingText, { color: textSub }]}>Conectando al chat global...</Text>
            </View>
        );
    }

    // Pantalla de registro de @usuario unico
    if (!user) {
        return (
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.registerWrap}
            >
                <View style={[styles.registerCard, { backgroundColor: surface, borderColor: border }]}>
                    <BrandLogo size={58} radius={17} glowColor={accent} style={{ marginBottom: 14 }} />

                    <Text style={[styles.regTitle, { color: textMain }]}>Chat Global de La Tasa</Text>
                    <Text style={[styles.regSub, { color: textSub }]}>
                        Crea tu @usuario único para conversar en tiempo real con la comunidad sobre el mercado cambiario.
                    </Text>

                    <View style={styles.rulesList}>
                        <View style={[styles.rulePill, { backgroundColor: surfaceAlt, borderColor: border }]}>
                            <Ionicons name="time-outline" size={14} color={accent} />
                            <Text style={[styles.ruleText, { color: textMain }]}>Los mensajes se borran cada 24 horas</Text>
                        </View>
                        <View style={[styles.rulePill, { backgroundColor: surfaceAlt, borderColor: border }]}>
                            <Ionicons name="notifications-off-outline" size={14} color="#34D399" />
                            <Text style={[styles.ruleText, { color: textMain }]}>Sin spam: solo notificamos si te mencionan con @</Text>
                        </View>
                    </View>

                    <View style={[styles.usernameInputWrap, { backgroundColor: surfaceAlt, borderColor: registerError ? '#EF4444' : border }]}>
                        <Text style={[styles.atPrefix, { color: accent }]}>@</Text>
                        <TextInput
                            value={usernameInput}
                            onChangeText={(t) => {
                                setUsernameInput(t.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 18));
                                if (registerError) setRegisterError('');
                            }}
                            placeholder="tu_usuario"
                            placeholderTextColor={textSub + '80'}
                            autoCapitalize="none"
                            autoCorrect={false}
                            maxLength={18}
                            returnKeyType="done"
                            onSubmitEditing={handleRegister}
                            style={[styles.usernameInput, { color: textMain }]}
                        />
                    </View>

                    {registerError ? (
                        <Text style={styles.errorText}>{registerError}</Text>
                    ) : (
                        <Text style={[styles.hintText, { color: textSub }]}>
                            3 a 18 caracteres · letras, números o guion bajo (_)
                        </Text>
                    )}

                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={handleRegister}
                        disabled={registering}
                        style={[styles.regBtn, { backgroundColor: accent, opacity: registering ? 0.7 : 1 }]}
                    >
                        {registering ? (
                            <ActivityIndicator size="small" color="#090B10" />
                        ) : (
                            <>
                                <Ionicons name="chatbubbles" size={18} color="#090B10" />
                                <Text style={styles.regBtnText}>Entrar al Chat Global</Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        );
    }

    // Sala de Chat Global
    return (
        <KeyboardAvoidingView
            style={styles.chatContainer}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
        >
            {/* Header compacto del chat */}
            <View style={[styles.chatHeader, { backgroundColor: surface, borderColor: border }]}>
                <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                        <Ionicons name="chatbubbles" size={16} color={accent} />
                        <Text style={[styles.chatTitle, { color: textMain }]}>Chat Global</Text>
                        <View style={[styles.ttlChip, { backgroundColor: surfaceAlt }]}>
                            <Ionicons name="time-outline" size={11} color={textSub} />
                            <Text style={[styles.ttlText, { color: textSub }]}>24h</Text>
                        </View>
                    </View>
                    <Text style={[styles.chatSub, { color: textSub }]} numberOfLines={1}>
                        Conectado como <Text style={{ color: accent, fontWeight: '800' }}>@{user.username}</Text> · Toca un @usuario para mencionar
                    </Text>
                </View>

                <TouchableOpacity
                    onPress={() => fetchMessages(true)}
                    style={[styles.iconSmallBtn, { backgroundColor: surfaceAlt }]}
                >
                    <Ionicons name="refresh" size={16} color={textMain} />
                </TouchableOpacity>
            </View>

            {/* Lista de mensajes */}
            <FlatList
                ref={listRef}
                data={messages}
                keyExtractor={(item) => String(item.id)}
                style={styles.messagesList}
                contentContainerStyle={styles.messagesContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
                ListEmptyComponent={
                    loadingMsgs ? (
                        <View style={styles.emptyWrap}>
                            <ActivityIndicator size="small" color={accent} />
                        </View>
                    ) : (
                        <View style={styles.emptyWrap}>
                            <Ionicons name="chatbubble-ellipses-outline" size={34} color={textSub} />
                            <Text style={[styles.emptyTitle, { color: textMain }]}>Sala lista para conversar</Text>
                            <Text style={[styles.emptySub, { color: textSub }]}>
                                Sé el primero en escribir. Los mensajes desaparecen automáticamente a las 24 horas.
                            </Text>
                        </View>
                    )
                }
                renderItem={({ item }) => {
                    const isMine = item.usernameLower === user.usernameLower;
                    const mentionsMe = Array.isArray(item.mentions) && item.mentions.includes(user.usernameLower);

                    return (
                        <View style={[styles.msgRow, isMine ? styles.msgRowMine : styles.msgRowOther]}>
                            <View
                                style={[
                                    styles.bubble,
                                    isMine
                                        ? { backgroundColor: accent + '24', borderColor: accent + '55' }
                                        : {
                                            backgroundColor: surface,
                                            borderColor: mentionsMe ? '#FBBF24' : border,
                                            borderWidth: mentionsMe ? 1.5 : 1,
                                        },
                                ]}
                            >
                                <View style={styles.bubbleHead}>
                                    <TouchableOpacity
                                        onPress={() => handleMentionUser(item.username)}
                                        disabled={isMine}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={[styles.senderName, { color: isMine ? accent : '#34D399' }]}>
                                            @{item.username}
                                        </Text>
                                    </TouchableOpacity>
                                    <Text style={[styles.msgTime, { color: textSub }]}>
                                        {formatMsgTime(item.createdAt)}
                                    </Text>
                                </View>

                                <Text style={styles.msgBody}>
                                    {renderTextWithMentions(item.text, accent, textMain)}
                                </Text>
                            </View>
                        </View>
                    );
                }}
            />

            {sendError ? <Text style={styles.sendError}>{sendError}</Text> : null}

            {/* Barra de entrada */}
            <View style={[styles.composer, { backgroundColor: surface, borderColor: border }]}>
                <TextInput
                    ref={inputRef}
                    value={draft}
                    onChangeText={(t) => {
                        setDraft(t.slice(0, 280));
                        if (sendError) setSendError('');
                    }}
                    placeholder="Escribe un mensaje o @menciona..."
                    placeholderTextColor={textSub + '80'}
                    multiline
                    maxLength={280}
                    style={[styles.composerInput, { color: textMain }]}
                />
                <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handleSend}
                    disabled={sending || !draft.trim()}
                    style={[
                        styles.sendBtn,
                        {
                            backgroundColor: draft.trim() ? accent : surfaceAlt,
                            opacity: sending ? 0.6 : 1,
                        },
                    ]}
                >
                    {sending ? (
                        <ActivityIndicator size="small" color="#090B10" />
                    ) : (
                        <Ionicons name="send" size={16} color={draft.trim() ? '#090B10' : textSub} />
                    )}
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    centerBox: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 60,
        gap: 12,
    },
    loadingText: {
        fontSize: 13,
        fontWeight: '600',
    },
    registerWrap: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 14,
        paddingBottom: 100,
    },
    registerCard: {
        borderRadius: 26,
        borderWidth: 1,
        padding: 22,
        alignItems: 'center',
    },
    regTitle: {
        fontSize: 20,
        fontWeight: '900',
        textAlign: 'center',
        marginBottom: 6,
    },
    regSub: {
        fontSize: 13,
        textAlign: 'center',
        lineHeight: 19,
        marginBottom: 16,
    },
    rulesList: {
        width: '100%',
        gap: 8,
        marginBottom: 16,
    },
    rulePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 12,
        borderWidth: 1,
    },
    ruleText: {
        fontSize: 12,
        fontWeight: '600',
        flex: 1,
    },
    usernameInputWrap: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        borderWidth: 1.5,
        paddingHorizontal: 14,
        paddingVertical: 11,
        gap: 4,
    },
    atPrefix: {
        fontSize: 18,
        fontWeight: '900',
    },
    usernameInput: {
        flex: 1,
        fontSize: 16,
        fontWeight: '700',
        padding: 0,
    },
    hintText: {
        fontSize: 11.5,
        marginTop: 8,
        marginBottom: 16,
        textAlign: 'center',
    },
    errorText: {
        color: '#EF4444',
        fontSize: 12,
        fontWeight: '700',
        marginTop: 8,
        marginBottom: 14,
        textAlign: 'center',
    },
    regBtn: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 14,
        borderRadius: 16,
    },
    regBtnText: {
        color: '#090B10',
        fontSize: 15,
        fontWeight: '900',
    },
    chatContainer: {
        flex: 1,
        paddingHorizontal: 14,
        paddingBottom: 92,
    },
    chatHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 11,
        borderRadius: 18,
        borderWidth: 1,
        marginBottom: 10,
    },
    chatTitle: {
        fontSize: 15,
        fontWeight: '800',
    },
    ttlChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 999,
    },
    ttlText: {
        fontSize: 10.5,
        fontWeight: '700',
    },
    chatSub: {
        fontSize: 11.5,
        marginTop: 2,
    },
    iconSmallBtn: {
        width: 34,
        height: 34,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    messagesList: {
        flex: 1,
    },
    messagesContent: {
        paddingVertical: 6,
        gap: 8,
        flexGrow: 1,
    },
    emptyWrap: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
        paddingVertical: 40,
        gap: 8,
    },
    emptyTitle: {
        fontSize: 15,
        fontWeight: '800',
    },
    emptySub: {
        fontSize: 12.5,
        textAlign: 'center',
        lineHeight: 18,
    },
    msgRow: {
        width: '100%',
        flexDirection: 'row',
    },
    msgRowMine: {
        justifyContent: 'flex-end',
    },
    msgRowOther: {
        justifyContent: 'flex-start',
    },
    bubble: {
        maxWidth: '86%',
        borderRadius: 18,
        borderWidth: 1,
        paddingHorizontal: 13,
        paddingVertical: 9,
        gap: 4,
    },
    bubbleHead: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    senderName: {
        fontSize: 11.5,
        fontWeight: '800',
    },
    msgTime: {
        fontSize: 10,
        fontWeight: '500',
    },
    msgBody: {
        fontSize: 13.8,
        lineHeight: 19.5,
    },
    sendError: {
        color: '#EF4444',
        fontSize: 11.5,
        fontWeight: '700',
        textAlign: 'center',
        marginBottom: 6,
    },
    composer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 8,
        borderRadius: 20,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 8,
        marginTop: 8,
    },
    composerInput: {
        flex: 1,
        fontSize: 14,
        maxHeight: 90,
        paddingVertical: 6,
    },
    sendBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default ChatTab;
