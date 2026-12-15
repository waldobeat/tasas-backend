import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

const LIKE_API_URL = 'https://tasas-backend.onrender.com/api/app-like';
const DEVICE_ID_KEY = 'latasa_device_id_v1';
const LIKED_FLAG_KEY = 'latasa_app_liked_v1';

async function getDeviceId() {
    try {
        let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
        if (!id) {
            id = `app_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
            await AsyncStorage.setItem(DEVICE_ID_KEY, id);
        }
        return id;
    } catch {
        return '';
    }
}

const AppLikeCard = ({ activeColors, theme }) => {
    const [liked, setLiked] = useState(false);
    const [totalLikes, setTotalLikes] = useState(null);
    const [sending, setSending] = useState(false);
    const heartScale = useRef(new Animated.Value(1)).current;

    const surface = activeColors?.surface || '#161B26';
    const surfaceAlt = activeColors?.surfaceAlt || '#1E2534';
    const border = activeColors?.border || 'rgba(255,255,255,0.08)';
    const textMain = activeColors?.textDark || '#F8FAFC';
    const textSub = activeColors?.secondary || '#9CA7BA';
    const accent = theme?.primary || '#4F8CFF';

    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const [localFlag, deviceId] = await Promise.all([
                    AsyncStorage.getItem(LIKED_FLAG_KEY),
                    getDeviceId(),
                ]);
                if (!mounted) return;
                if (localFlag === 'true') setLiked(true);

                const res = await axios.get(LIKE_API_URL, {
                    params: { deviceId },
                    timeout: 8000,
                });
                if (!mounted) return;
                if (res.data?.ok) {
                    setTotalLikes(Number(res.data.totalLikes || 0));
                    if (res.data.liked) {
                        setLiked(true);
                        await AsyncStorage.setItem(LIKED_FLAG_KEY, 'true');
                    }
                }
            } catch {}
        })();
        return () => { mounted = false; };
    }, []);

    const handleLike = async () => {
        if (liked || sending) return;
        setSending(true);

        // Animación pop del corazón
        Animated.sequence([
            Animated.spring(heartScale, { toValue: 1.35, friction: 4, tension: 180, useNativeDriver: true }),
            Animated.spring(heartScale, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
        ]).start();
        try { Vibration.vibrate(25); } catch {}

        setLiked(true);
        setTotalLikes((prev) => (typeof prev === 'number' ? prev + 1 : 1));
        try {
            await AsyncStorage.setItem(LIKED_FLAG_KEY, 'true');
            const deviceId = await getDeviceId();
            const res = await axios.post(LIKE_API_URL, { deviceId }, { timeout: 8000 });
            if (res.data?.ok && typeof res.data.totalLikes === 'number') {
                setTotalLikes(res.data.totalLikes);
            }
        } catch {}
        finally {
            setSending(false);
        }
    };

    return (
        <View style={[styles.card, { backgroundColor: surface, borderColor: liked ? '#F43F5E45' : border }]}>
            <View style={{ flex: 1, gap: 3 }}>
                <Text style={[styles.title, { color: textMain }]}>
                    {liked ? '¡Gracias por tu like! 💙' : '¿Te gusta La Tasa?'}
                </Text>
                <Text style={[styles.sub, { color: textSub }]}>
                    {liked
                        ? (totalLikes !== null
                            ? `${totalLikes} ${totalLikes === 1 ? 'persona apoya' : 'personas apoyan'} la app.`
                            : 'Tu apoyo nos ayuda a seguir mejorando.')
                        : 'Si te ayuda en tu día a día, déjanos tu like.'}
                </Text>
            </View>

            <TouchableOpacity
                activeOpacity={liked ? 1 : 0.82}
                disabled={liked || sending}
                onPress={handleLike}
                style={[
                    styles.likeBtn,
                    {
                        backgroundColor: liked ? 'rgba(244, 63, 94, 0.16)' : accent,
                        borderColor: liked ? 'rgba(244, 63, 94, 0.45)' : accent,
                    },
                ]}
            >
                <Animated.View style={{ transform: [{ scale: heartScale }] }}>
                    <Ionicons
                        name={liked ? 'heart' : 'heart-outline'}
                        size={18}
                        color={liked ? '#F43F5E' : '#FFFFFF'}
                    />
                </Animated.View>
                <Text style={[styles.likeBtnText, { color: liked ? '#F43F5E' : '#FFFFFF' }]}>
                    {liked
                        ? (totalLikes !== null ? String(totalLikes) : 'Listo')
                        : 'Me gusta'}
                </Text>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderRadius: 20,
        borderWidth: 1,
        paddingHorizontal: 15,
        paddingVertical: 14,
    },
    title: {
        fontSize: 14.5,
        fontWeight: '800',
    },
    sub: {
        fontSize: 12,
        lineHeight: 16.5,
    },
    likeBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 999,
        borderWidth: 1,
    },
    likeBtnText: {
        fontSize: 12.5,
        fontWeight: '800',
    },
});

export default AppLikeCard;
