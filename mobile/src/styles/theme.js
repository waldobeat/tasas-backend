import { Dimensions } from 'react-native';

// Modern Editorial & Soft Fintech Palettes (clean, warm, non-industrial)
export const LIGHT_PALETTE = {
    isDark: false,
    bg: '#F7F8FC',
    surface: '#FFFFFF',
    surfaceAlt: '#EFF2F8',
    cardCtx: '#FFFFFF',
    secondary: '#64748B',
    muted: '#94A3B8',
    textDark: '#111827',
    border: 'rgba(17, 24, 39, 0.07)',
    inputBg: '#F2F4F9',
    shadow: 'rgba(17, 24, 39, 0.06)',
    navBg: 'rgba(255, 255, 255, 0.96)',
};

export const DARK_PALETTE = {
    isDark: true,
    bg: '#0E1118',
    surface: '#161B26',
    surfaceAlt: '#1E2534',
    cardCtx: '#161B26',
    secondary: '#9CA7BA',
    muted: '#6B778D',
    textDark: '#F8FAFC',
    border: 'rgba(255, 255, 255, 0.08)',
    inputBg: '#121620',
    shadow: '#000000',
    navBg: 'rgba(22, 27, 38, 0.96)',
};

// Paletas atmosfericas completas para cada tema moderno + 2 Modos Navidenos
export const THEME_PALETTES = {
    DEFAULT: {
        dark: { bg: '#0D121C', surface: '#151C2B', surfaceAlt: '#1D263A', cardCtx: '#151C2B', inputBg: '#111724', border: 'rgba(99, 155, 255, 0.14)' },
        light: { bg: '#F4F7FC', surface: '#FFFFFF', surfaceAlt: '#EBF1FA', cardCtx: '#FFFFFF', inputBg: '#EEF3FA', border: 'rgba(59, 130, 246, 0.12)' },
    },
    EMERALD: {
        dark: { bg: '#0C1513', surface: '#13211E', surfaceAlt: '#1B2E2A', cardCtx: '#13211E', inputBg: '#101B18', border: 'rgba(52, 211, 153, 0.14)' },
        light: { bg: '#F3FAF7', surface: '#FFFFFF', surfaceAlt: '#E6F4EE', cardCtx: '#FFFFFF', inputBg: '#ECF7F2', border: 'rgba(16, 185, 129, 0.12)' },
    },
    VIOLET: {
        dark: { bg: '#110F1D', surface: '#1A172B', surfaceAlt: '#24203B', cardCtx: '#1A172B', inputBg: '#151224', border: 'rgba(167, 139, 250, 0.16)' },
        light: { bg: '#F7F5FD', surface: '#FFFFFF', surfaceAlt: '#EFEAFC', cardCtx: '#FFFFFF', inputBg: '#F2EEFB', border: 'rgba(139, 92, 246, 0.12)' },
    },
    ROSE: {
        dark: { bg: '#171015', surface: '#231820', surfaceAlt: '#2F202B', cardCtx: '#231820', inputBg: '#1C131A', border: 'rgba(251, 113, 133, 0.15)' },
        light: { bg: '#FDF5F7', surface: '#FFFFFF', surfaceAlt: '#F9E9EE', cardCtx: '#FFFFFF', inputBg: '#FBF0F3', border: 'rgba(244, 63, 94, 0.12)' },
    },
    AMBER: {
        dark: { bg: '#15120D', surface: '#201B14', surfaceAlt: '#2C251B', cardCtx: '#201B14', inputBg: '#1A1610', border: 'rgba(245, 185, 76, 0.16)' },
        light: { bg: '#FCF9F2', surface: '#FFFFFF', surfaceAlt: '#F6EFE0', cardCtx: '#FFFFFF', inputBg: '#F8F3E8', border: 'rgba(217, 155, 38, 0.14)' },
    },
    TEAL: {
        dark: { bg: '#0B1418', surface: '#122026', surfaceAlt: '#1A2D35', cardCtx: '#122026', inputBg: '#0E191E', border: 'rgba(45, 212, 191, 0.15)' },
        light: { bg: '#F2FAFA', surface: '#FFFFFF', surfaceAlt: '#E5F5F5', cardCtx: '#FFFFFF', inputBg: '#EBF7F7', border: 'rgba(20, 184, 166, 0.12)' },
    },
    CHRISTMAS_CLASSIC: {
        dark: {
            bg: '#091410',
            surface: '#11231C',
            surfaceAlt: '#193228',
            cardCtx: '#11231C',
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
            bg: '#080D1D',
            surface: '#101A34',
            surfaceAlt: '#18254A',
            cardCtx: '#101A34',
            secondary: '#B4C5E4',
            muted: '#748AB3',
            border: 'rgba(245, 158, 11, 0.26)',
            inputBg: '#0B1328',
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

// Compatibilidad con imports existentes
export const CHRISTMAS_PALETTES = THEME_PALETTES;

export const STATIC_COLORS = {
    success: '#22C55E',
    successSoft: 'rgba(34, 197, 94, 0.14)',
    danger: '#EF4444',
    dangerSoft: 'rgba(239, 68, 68, 0.14)',
    warning: '#F59E0B',
    warningSoft: 'rgba(245, 158, 11, 0.14)',
    usd: '#4F8CFF',
    eur: '#FB923C',
    binance: '#F5B94C',
    whatsapp: '#22C55E',
};

export const THEMES = {
    DEFAULT: { key: 'DEFAULT', primary: '#4F8CFF', primarySoft: 'rgba(79, 140, 255, 0.15)', label: 'Océano', secondary: '#7AA8FF' },
    EMERALD: { key: 'EMERALD', primary: '#2EB88A', primarySoft: 'rgba(46, 184, 138, 0.15)', label: 'Salvia', secondary: '#34D399' },
    VIOLET: { key: 'VIOLET', primary: '#8B7CF6', primarySoft: 'rgba(139, 124, 246, 0.16)', label: 'Lavanda', secondary: '#A78BFA' },
    ROSE: { key: 'ROSE', primary: '#F26B7A', primarySoft: 'rgba(242, 107, 122, 0.15)', label: 'Atardecer', secondary: '#FB7185' },
    AMBER: { key: 'AMBER', primary: '#E5A93C', primarySoft: 'rgba(229, 169, 60, 0.16)', label: 'Arena', secondary: '#F5B94C' },
    TEAL: { key: 'TEAL', primary: '#2DD4BF', primarySoft: 'rgba(45, 212, 191, 0.15)', label: 'Turquesa', secondary: '#14B8A6' },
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
