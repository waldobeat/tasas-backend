import { Platform, AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import axios from 'axios';

const TRACK_URL = 'https://tasas-backend.onrender.com/api/track';
const DEVICE_ID_KEY = 'latasa_device_id_v1';
const RESUME_COOLDOWN_MS = 60 * 1000; // Evita duplicados si minimizan y vuelven en pocos segundos

let lastTrackedAt = 0;

async function getOrCreateDeviceId() {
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

export async function trackAppOpen(force = false) {
    const now = Date.now();
    if (!force && now - lastTrackedAt < RESUME_COOLDOWN_MS) {
        return;
    }
    lastTrackedAt = now;

    try {
        const deviceId = await getOrCreateDeviceId();
        const appVersion = Constants.expoConfig?.version || '1.0.0';

        await axios.post(
            TRACK_URL,
            {
                source: 'app',
                deviceId,
                platform: Platform.OS,
                appVersion
            },
            { timeout: 10000 }
        );
    } catch {
        // Silencioso si el usuario esta sin conexion
    }
}

/**
 * Registra cada vez que el usuario abre o regresa a la app desde segundo plano.
 */
export function subscribeAppOpenTracking() {
    let currentState = AppState.currentState;
    trackAppOpen(true);

    const sub = AppState.addEventListener('change', (nextState) => {
        if (currentState && /inactive|background/.test(currentState) && nextState === 'active') {
            trackAppOpen(false);
        }
        currentState = nextState;
    });

    return () => {
        try {
            sub?.remove();
        } catch {}
    };
}
