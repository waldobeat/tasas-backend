// Moderacion estricta del Chat Global de La Tasa:
// Bloquea groserias, numeros de telefono (mundiales y VE), correos y enlaces web.

const BANNED_WORDS = [
    // Groserias solicitadas + jerga venezolana y espanola comun
    'cono', 'conos', 'conazo', 'conisimo',
    'culo', 'culos', 'culito', 'culero', 'culera', 'culiao', 'culiada',
    'cuca', 'cucas', 'cucazo',
    'marico', 'maricos', 'maricon', 'maricones', 'marica', 'maricas', 'maricona', 'mariconazo', 'mk',
    'mierda', 'mierdas', 'mierdero',
    'pajua', 'pajuas', 'pajuo', 'pajuos', 'pajudo', 'pajuda', 'pajero', 'pajera',
    'guevo', 'guevos', 'guevon', 'guevona', 'guevonada', 'wevo', 'wevon', 'wevona', 'weon', 'weona',
    'huevon', 'huevona', 'huevonada',
    'mamaguevo', 'mamaguevos', 'mamahuevo', 'mamahuevos', 'mmg', 'mmgv', 'mmgvo', 'mamabicho', 'mamon', 'mamona',
    'puta', 'putas', 'puto', 'putos', 'putita', 'putito', 'putazo', 'putamadre', 'hijueputa', 'hijodeputa', 'hdp', 'hp', 'ctm', 'ptm',
    'cabron', 'cabrones', 'cabrona', 'cabronas', 'cabronazo',
    'verga', 'vergas', 'verguero', 'vergon', 'vergacion', 'careverga', 'careculo', 'comeverga', 'comeculo',
    'malparido', 'malparida', 'malparidos', 'malparidas',
    'pendejo', 'pendeja', 'pendejos', 'pendejas', 'pendejada',
    'carajo', 'cojudo', 'cojuda', 'joder', 'jodete', 'jodido', 'jodida',
    'chinga', 'chingar', 'chingada', 'chingado', 'chingon', 'pinche',
    'zorra', 'zorras', 'perra', 'perras', 'bastardo', 'bastarda',
    'estupido', 'estupida', 'imbecil', 'idiota', 'tarado', 'tarada',
    'pene', 'vagina', 'pinga', 'chocha', 'toto', 'tetas', 'cojones', 'cojon',
    'cagar', 'cagada', 'cagado', 'follar', 'follada', 'chupalo', 'chupamelo', 'chupame',
    'gonorrea', 'lambeculo', 'jalabola', 'jalabolas', 'boludo', 'pelotudo', 'forro', 'concha', 'conchatumadre'
];

const BANNED_SET = new Set(BANNED_WORDS);

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+\s*@\s*[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i;
const EMAIL_EVASION_REGEX = /\b(gmail|hotmail|outlook|yahoo|icloud|protonmail|live|mail)\s*(\.|dot|punto)\s*(com|es|net|org|ve)\b/i;

const URL_PROTOCOL_REGEX = /(https?:\/\/|ftp:\/\/|www\.)/i;
const SHORTENER_SOCIAL_REGEX = /\b(wa\.me|t\.me|telegram\.me|bit\.ly|tinyurl\.com|cutt\.ly|youtu\.be|instagram\.com|tiktok\.com|facebook\.com|fb\.com|x\.com|twitter\.com|discord\.gg|linktr\.ee)\b/i;
const DOMAIN_TLD_REGEX = /(?:^|[\s([{"'])([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.(?:com|net|org|io|co|ve|es|mx|ar|cl|pe|br|ec|pa|do|uy|py|bo|gt|cr|sv|hn|ni|us|uk|ca|eu|de|fr|it|info|biz|xyz|online|site|store|shop|app|dev|ai|me|tv|gg|ly|link|pro|top|vip|club|live|tech|cloud|page|web|lat|cc|ru|cn))(?:$|[\s)\]}"'/?#,;:!])/i;

// Numeros de telefono internacionales (+XX...) y locales/venezolanos (0412, 0414, 0416, 0422, 0424, 0426, etc.)
const INTL_PHONE_REGEX = /\+\s*\d[\d\s.\-()]{6,18}\d/;
const VE_PHONE_REGEX = /(?:\b|[^\d])(?:0?4(?:12|14|16|22|24|26)|0?2\d{2})[\s.\-()]*\d{3}[\s.\-()]*\d{2}[\s.\-()]*\d{2}\b/;
const LONG_DIGIT_RUN_REGEX = /(?:\d[\s.\-()]*){9,}/;
const CONTACT_HINT_REGEX = /\b(whatsapp|wasap|wsp|ws|telegram|tlf|telf|telefono|cel|celular|llamar|llama|numero|contacto|escribeme|escribe)\b/i;
const SEVEN_DIGIT_RUN_REGEX = /(?:\d[\s.\-()]*){7,}/;

function stripAccents(str) {
    return str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/ñ/gi, 'n');
}

function normalizeLeet(str) {
    return str
        .replace(/0/g, 'o')
        .replace(/1/g, 'i')
        .replace(/3/g, 'e')
        .replace(/4/g, 'a')
        .replace(/5/g, 's')
        .replace(/7/g, 't')
        .replace(/\$/g, 's')
        .replace(/@/g, 'a');
}

function collapseRepeats(str) {
    return str.replace(/([a-z])\1{2,}/g, '$1$1');
}

function collapseAllRepeats(str) {
    return str.replace(/([a-z])\1+/g, '$1');
}

function containsProfanity(rawText) {
    const base = stripAccents(String(rawText || '').toLowerCase());

    // 1. Evaluar por palabras normales y con leetspeak
    const tokens = base.split(/[^a-z0-9@$]+/).filter(Boolean);
    for (const token of tokens) {
        const plain = token.replace(/[^a-z]/g, '');
        const leet = normalizeLeet(token).replace(/[^a-z]/g, '');
        const candidates = [
            plain,
            collapseRepeats(plain),
            collapseAllRepeats(plain),
            leet,
            collapseRepeats(leet),
            collapseAllRepeats(leet),
        ];
        for (const c of candidates) {
            if (c && BANNED_SET.has(c)) {
                return true;
            }
        }
    }

    // 2. Detectar evasion con separadores entre letras (ej: "p.u.t.a", "c o ñ o", "m-a-r-i-c-o")
    const spacedMatches = base.match(/(?:^|\s)(?:[a-z0-9@$][\s._\-*]){2,}[a-z0-9@$](?=$|\s)/g) || [];
    for (const seg of spacedMatches) {
        const joined = normalizeLeet(seg).replace(/[^a-z]/g, '');
        if (BANNED_SET.has(joined) || BANNED_SET.has(collapseAllRepeats(joined))) {
            return true;
        }
    }

    return false;
}

function containsEmail(text) {
    return EMAIL_REGEX.test(text) || EMAIL_EVASION_REGEX.test(text);
}

function containsUrl(text) {
    return (
        URL_PROTOCOL_REGEX.test(text) ||
        SHORTENER_SOCIAL_REGEX.test(text) ||
        DOMAIN_TLD_REGEX.test(text)
    );
}

function containsPhoneNumber(text) {
    if (INTL_PHONE_REGEX.test(text)) return true;
    if (VE_PHONE_REGEX.test(text)) return true;

    // Ignorar precios decimales con punto/coma antes de contar rachas de 9+ digitos
    const withoutMoney = text.replace(/\b\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})\b/g, ' ');
    if (LONG_DIGIT_RUN_REGEX.test(withoutMoney)) return true;

    // Si incluye palabra de contacto + 7 o mas digitos (ej. "wsp 4241234" o "tlf 5551234")
    if (CONTACT_HINT_REGEX.test(stripAccents(text)) && SEVEN_DIGIT_RUN_REGEX.test(withoutMoney)) {
        return true;
    }

    return false;
}

function validateChatMessage(text) {
    const str = String(text || '').trim();
    if (!str) {
        return { ok: false, reason: 'EMPTY', error: 'Escribe un mensaje antes de enviar.' };
    }
    if (containsEmail(str)) {
        return { ok: false, reason: 'EMAIL', error: 'No se permiten correos electrónicos en el chat.' };
    }
    if (containsUrl(str)) {
        return { ok: false, reason: 'URL', error: 'No se permiten enlaces ni páginas web en el chat.' };
    }
    if (containsPhoneNumber(str)) {
        return { ok: false, reason: 'PHONE', error: 'No se permiten números de teléfono en el chat.' };
    }
    if (containsProfanity(str)) {
        return { ok: false, reason: 'PROFANITY', error: 'Tu mensaje contiene lenguaje no permitido. Mantengamos el respeto.' };
    }
    return { ok: true };
}

function validateChatUsername(username) {
    const str = String(username || '').trim().replace(/^@+/, '');
    if (containsProfanity(str)) {
        return { ok: false, reason: 'PROFANITY', error: 'Ese @usuario contiene palabras no permitidas.' };
    }
    // Bloquear telefonos como nombre de usuario (ej. @04241234567)
    const digitsOnly = str.replace(/\D/g, '');
    if (digitsOnly.length >= 8 || VE_PHONE_REGEX.test(str)) {
        return { ok: false, reason: 'PHONE', error: 'No puedes usar un número de teléfono como @usuario.' };
    }
    if (containsUrl(str) || containsEmail(str)) {
        return { ok: false, reason: 'URL', error: 'No se permiten enlaces ni correos como @usuario.' };
    }
    return { ok: true };
}

module.exports = {
    validateChatMessage,
    validateChatUsername
};
