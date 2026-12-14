import { Dimensions } from 'react-native';

// Modern 2026 Fintech Palettes (Revolut / Wise / Apple Stocks inspired)
export const LIGHT_PALETTE = {
    isDark: false,
    bg: '#F4F6FA',
    surface: '#FFFFFF',
    surfaceAlt: '#EEF2F7',
    cardCtx: '#FFFFFF',
    secondary: '#64748B',
    muted: '#94A3B8',
    textDark: '#0F172A',
    border: 'rgba(15, 23, 42, 0.07)',
    inputBg: '#F1F5F9',
    shadow: 'rgba(15, 23, 42, 0.08)',
    navBg: 'rgba(255, 255, 255, 0.94)',
};

export const DARK_PALETTE = {
    isDark: true,
    bg: '#090B10',
    surface: '#131722',
    surfaceAlt: '#1B2030',
    cardCtx: '#131722',
    secondary: '#8E99AD',
    muted: '#5D687D',
    textDark: '#F8FAFC',
    border: 'rgba(255, 255, 255, 0.07)',
    inputBg: '#0E1119',
    shadow: '#000000',
    navBg: 'rgba(19, 23, 34, 0.94)',
};

// Paletas especiales para los 2 Modos Navidenos
export const CHRISTMAS_PALETTES = {
    CHRISTMAS_CLASSIC: {
        dark: {
            bg: '#08120E',
            surface: '#10211A',
            surfaceAlt: '#172E25',
            cardCtx: '#10211A',
            secondary: '#A7C4B5',
            muted: '#6E8F7E',
            border: 'rgba(251, 191, 36, 0.22)',
            inputBg: '#0C1A14',
            navBg: 'rgba(14, 29, 22, 0.96)',
        },
        light: {
            bg: '#FDF6F0',
            surface: '#FFFFFF',
            surfaceAlt: '#F7E9E2',
            cardCtx: '#FFFFFF',
            secondary: '#6B5A55',
            muted: '#9A8882',
            border: 'rgba(225, 29, 72, 0.16)',
            inputBg: '#F8EFEA',
            navBg: 'rgba(255, 250, 246, 0.96)',
        }
    },
    CHRISTMAS_GOLD: {
        dark: {
            bg: '#060B1A',
            surface: '#0E1730',
            surfaceAlt: '#152245',
            cardCtx: '#0E1730',
            secondary: '#B4C5E4',
            muted: '#748AB3',
            border: 'rgba(245, 158, 11, 0.26)',
            inputBg: '#0A1226',
            navBg: 'rgba(11, 20, 42, 0.96)',
        },
        light: {
            bg: '#F3F7FD',
            surface: '#FFFFFF',
            surfaceAlt: '#E6EEF9',
            cardCtx: '#FFFFFF',
            secondary: '#526583',
            muted: '#8698B5',
            border: 'rgba(245, 158, 11, 0.24)',
            inputBg: '#EDF3FB',
            navBg: 'rgba(247, 250, 255, 0.96)',
        }
    }
};

export const STATIC_COLORS = {
    success: '#22C55E',
    successSoft: 'rgba(34, 197, 94, 0.14)',
    danger: '#EF4444',
    dangerSoft: 'rgba(239, 68, 68, 0.14)',
    warning: '#F59E0B',
    warningSoft: 'rgba(245, 158, 11, 0.14)',
    usd: '#38BDF8',
    eur: '#FB923C',
    binance: '#FACC15',
    whatsapp: '#22C55E',
};

export const THEMES = {
    DEFAULT: { key: 'DEFAULT', primary: '#38BDF8', primarySoft: 'rgba(56, 189, 248, 0.14)', label: 'Sky Blue', secondary: '#818CF8' },
    EMERALD: { key: 'EMERALD', primary: '#34D399', primarySoft: 'rgba(52, 211, 153, 0.14)', label: 'Mint Fresh', secondary: '#10B981' },
    VIOLET: { key: 'VIOLET', primary: '#A78BFA', primarySoft: 'rgba(167, 139, 250, 0.14)', label: 'Iris', secondary: '#8B5CF6' },
    ROSE: { key: 'ROSE', primary: '#FB7185', primarySoft: 'rgba(251, 113, 133, 0.14)', label: 'Coral', secondary: '#F43F5E' },
    AMBER: { key: 'AMBER', primary: '#FBBF24', primarySoft: 'rgba(251, 191, 36, 0.14)', label: 'Warm Gold', secondary: '#F59E0B' },
    CHRISTMAS_CLASSIC: {
        key: 'CHRISTMAS_CLASSIC',
        primary: '#E11D48',
        primarySoft: 'rgba(225, 29, 72, 0.16)',
        label: 'Navidad Clásica 🎄',
        secondary: '#22C55E',
        isChristmas: true,
        snowVariant: 'classic',
    },
    CHRISTMAS_GOLD: {
        key: 'CHRISTMAS_GOLD',
        primary: '#F59E0B',
        primarySoft: 'rgba(245, 158, 11, 0.18)',
        label: 'Navidad Dorada ✨',
        secondary: '#38BDF8',
        isChristmas: true,
        snowVariant: 'gold',
    },
};

export const COLORS = {
    ...DARK_PALETTE,
    ...STATIC_COLORS,
    primary: '#38BDF8',
    primarySoft: 'rgba(56, 189, 248, 0.14)',
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const isSmallScreen = SCREEN_WIDTH < 360;
const isMediumScreen = SCREEN_WIDTH >= 360 && SCREEN_WIDTH < 400;

export const scale = (size) => {
    if (isSmallScreen) return size * 0.88;
    if (isMediumScreen) return size * 0.94;
    return size;
};

export const verticalScale = (size) => {
    if (isSmallScreen) return size * 0.85;
    if (isMediumScreen) return size * 0.92;
    return size;
};

export const moderateScale = (size, factor = 0.5) => {
    return size + (scale(size) - size) * factor;
};
