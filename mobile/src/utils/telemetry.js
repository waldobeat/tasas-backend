import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import axios from 'axios';

const TRACK_URL = 'https://tasas-backend.onrender.com/api/track';
const DEVICE_ID_KEY = 'latasa_device_id_v1';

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

export async function trackAppOpen() {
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
