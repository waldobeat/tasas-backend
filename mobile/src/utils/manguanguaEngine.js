import { formatNumber } from './helpers';

function stripAccents(str) {
    return String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
}

function parseAmount(raw) {
    if (!raw) return NaN;
    let s = String(raw).trim();
    if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
            s = s.replace(/\./g, '').replace(',', '.');
        } else {
            s = s.replace(/,/g, '');
        }
    } else if (s.includes(',')) {
        const parts = s.split(',');
        if (parts.length === 2 && parts[1].length <= 2) {
            s = s.replace(',', '.');
        } else {
            s = s.replace(/,/g, '');
        }
    } else if (s.includes('.')) {
        const parts = s.split('.');
        if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0].length >= 1)) {
            s = s.replace(/\./g, '');
        }
    }
    return parseFloat(s);
}

/**
 * Motor conversacional de Manguangua (en tiempo real con las tasas de la app).
 */
export function askManguangua(rawQuestion, context = {}) {
    const { rates, history = [], valueDate = '', analytics = null, lastUpdated = '' } = context;

    const bcvUsd = parseFloat(rates?.bdv?.usd?.rate) || 0;
    const bcvEur = parseFloat(rates?.bdv?.eur?.rate) || 0;
    const binanceUsd = parseFloat(rates?.binance?.usd?.rate) || 0;
    const binMin = parseFloat(rates?.binance?.usd?.min) || 0;
    const binMax = parseFloat(rates?.binance?.usd?.max) || 0;

    const spread = analytics?.spread || (bcvUsd > 0 && binanceUsd > 0
        ? { diffBs: binanceUsd - bcvUsd, percentage: ((binanceUsd - bcvUsd) / bcvUsd) * 100 }
        : null);

    const q = stripAccents(rawQuestion).trim();
    if (!q) {
        return 'Hola, soy Manguangua. Pregúntame por el Dólar BCV, Euro, Binance P2P o cuánto es cualquier monto en bolívares.';
    }

    // 1. Saludos e identidad
    if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|epale|saludos|como estas|quien eres|que eres|que puedes hacer)/.test(q) && q.length < 48) {
        return `¡Hola! Soy Manguangua, tu asistente de La Tasa.\n\nPuedes preguntarme directamente cosas como:\n• "¿Cómo está Binance?"\n• "¿Cuánto son 12$ en bolívares?"\n• "5000 bs en dólares"\n• "¿Cuál es la brecha hoy?"\n• "¿Cómo activo el modo navideño?"\n\n¿En qué te ayudo?`;
    }

    if (/^(gracias|muchas gracias|excelente|genial|perfecto|chevere|ok|okay|listo|dale)$/.test(q)) {
        return '¡Con mucho gusto! Cuando necesites calcular otro monto o ver una tasa, solo escríbeme aquí.';
    }

    // 2. Conversiones (tambien soporta mensajes cortos como "12$", "25 euros", "50 usdt", "5000 bs")
    const numMatch = rawQuestion.match(/(?:\$|€|usdt|usd|eur|bs\.?|ves)?\s*(\d+(?:[.,]\d+)*)\s*(?:\$|€|usdt|usd|eur|dolares|dólares|dolar|dólar|euros|euro|bolivares|bolívares|bs\.?|ves)?/i);
    const hasCurrencyOrConvWord = /(\$|€|usd|usdt|eur|dolar|euro|bolivar|\bbs\b|ves|cuanto|equivale|cuesta|son|convert|camb|binance|bcv)/i.test(q) || /^\s*\d+(?:[.,]\d+)?\s*$/.test(q);
    const isHistoricalOnly = /\b(7 dias|semana|historico|historial|tendencia|ayer)\b/.test(q);

    if (numMatch && hasCurrencyOrConvWord && !isHistoricalOnly) {
        const amount = parseAmount(numMatch[1]);
        if (Number.isFinite(amount) && amount > 0) {
            const mentionsBsFrom = /(\d+(?:[.,]\d+)*)\s*(bs\.?|bolivar|bolivares|ves)\b/.test(q)
                || /\b(bs|bolivar|bolivares|ves)\s+(a|en)\s+(dolar|dolares|usd|euro|euros|eur|usdt|binance|\$|€)/.test(q);

            const wantsEur = /(€|\beur\b|euro|euros)/.test(q);
            const wantsBinance = /(binance|usdt|paralelo|p2p)/.test(q);
            const wantsBcvOnly = /\bbcv\b/.test(q) && !wantsBinance;

            if (mentionsBsFrom) {
                const lines = [`${formatNumber(amount)} Bs equivalen a:`];
                if (bcvUsd > 0) lines.push(`• Dólar BCV: $${formatNumber(amount / bcvUsd)} USD (tasa ${formatNumber(bcvUsd)} Bs)`);
                if (binanceUsd > 0) lines.push(`• Binance P2P: ${formatNumber(amount / binanceUsd)} USDT (tasa ${formatNumber(binanceUsd)} Bs)`);
                if (bcvEur > 0) lines.push(`• Euro BCV: €${formatNumber(amount / bcvEur)} EUR (tasa ${formatNumber(bcvEur)} Bs)`);
                return lines.join('\n');
            }

            if (wantsEur) {
                if (bcvEur <= 0) return 'Estoy sincronizando la tasa del Euro BCV. Intenta en unos segundos.';
                return `€${formatNumber(amount)} EUR (BCV) son ${formatNumber(amount * bcvEur)} Bs.\n\nTasa Euro BCV: ${formatNumber(bcvEur)} Bs${valueDate ? ` · ${valueDate}` : ''}`;
            }

            if (wantsBinance && !wantsBcvOnly) {
                if (binanceUsd <= 0) return 'Estoy sincronizando Binance P2P. Intenta en unos segundos.';
                const totalBin = amount * binanceUsd;
                const lines = [
                    `${formatNumber(amount)} USDT (Binance P2P) son ${formatNumber(totalBin)} Bs.`,
                    `Promedio Binance: ${formatNumber(binanceUsd)} Bs`,
                ];
                if (bcvUsd > 0) {
                    const totalBcv = amount * bcvUsd;
                    lines.push(`\nReferencia a BCV USD: ${formatNumber(totalBcv)} Bs (diferencia: ${formatNumber(totalBin - totalBcv)} Bs)`);
                }
                return lines.join('\n');
            }

            if (bcvUsd <= 0 && binanceUsd <= 0) {
                return 'Estoy cargando las tasas en vivo. Espera un segundo y vuelve a preguntarme.';
            }

            const lines = [`$${formatNumber(amount)} USD en Bolívares:`];
            if (bcvUsd > 0) {
                lines.push(`• BCV Oficial: ${formatNumber(amount * bcvUsd)} Bs (tasa ${formatNumber(bcvUsd)} Bs)`);
            }
            if (binanceUsd > 0 && !wantsBcvOnly) {
                lines.push(`• Binance P2P: ${formatNumber(amount * binanceUsd)} Bs (tasa ${formatNumber(binanceUsd)} Bs)`);
            }
            if (bcvUsd > 0 && binanceUsd > 0 && !wantsBcvOnly) {
                lines.push(`\nDiferencia entre ambos: ${formatNumber((binanceUsd - bcvUsd) * amount)} Bs`);
            }
            return lines.join('\n');
        }
    }

    // 3. Binance P2P
    if (/(binance|usdt|p2p|cripto|paralelo)/.test(q)) {
        if (binanceUsd <= 0) return 'Estoy sincronizando el precio de Binance P2P. Intenta en un momento.';
        const lines = [`Binance P2P (USDT/VES) ahora mismo:`];
        lines.push(`• Promedio Top 5: ${formatNumber(binanceUsd)} Bs`);
        if (binMin > 0 && binMax > 0) {
            lines.push(`• Rango: ${formatNumber(binMin)} Bs – ${formatNumber(binMax)} Bs`);
        }
        if (spread) {
            lines.push(`• Brecha vs BCV: +${spread.percentage.toFixed(2)}% (${formatNumber(spread.diffBs)} Bs)`);
        }
        return lines.join('\n');
    }

    // 4. Euro BCV
    if (/(euro|\beur\b|€)/.test(q)) {
        if (bcvEur <= 0) return 'Estoy cargando la tasa del Euro BCV.';
        const ratio = bcvUsd > 0 ? (bcvEur / bcvUsd).toFixed(4) : null;
        return `Euro Oficial BCV: ${formatNumber(bcvEur)} Bs${ratio ? `\n• Relación EUR/USD: ${ratio}` : ''}${valueDate ? `\n• Fecha Valor: ${valueDate}` : ''}`;
    }

    // 5. Brecha cambiaria
    if (/(brecha|diferencia|spread|compar)/.test(q)) {
        if (!spread) return 'Todavía no tengo ambas tasas cargadas para calcular la brecha.';
        return `Brecha Cambiaria (Binance vs BCV):\n• Porcentaje: +${spread.percentage.toFixed(2)}%\n• Por cada $1: ${formatNumber(spread.diffBs)} Bs\n• Por cada $100: ${formatNumber(spread.diffBs * 100)} Bs\n\nBCV: ${formatNumber(bcvUsd)} Bs · Binance: ${formatNumber(binanceUsd)} Bs`;
    }

    // 6. Tendencia / historico
    if (/(tendencia|historico|historial|subio|bajo|semana|7 dias|grafico|evolucion)/.test(q)) {
        const usdVals = (history || [])
            .map(i => parseFloat(i?.rates?.bdv?.usd?.rate))
            .filter(v => Number.isFinite(v) && v > 0);
        if (usdVals.length < 2) {
            return 'Aún estoy cargando el historial. Puedes ver la curva completa en la pestaña Gráficos.';
        }
        const slice = usdVals.slice(-7);
        const first = slice[0];
        const last = slice[slice.length - 1];
        const minV = Math.min(...slice);
        const maxV = Math.max(...slice);
        const pct = ((last - first) / first) * 100;
        const dir = pct >= 0 ? 'Subió' : 'Bajó';
        return `Tendencia del Dólar BCV (últimos ${slice.length} registros):\n• ${dir} ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%\n• Mínimo: ${formatNumber(minV)} Bs\n• Máximo: ${formatNumber(maxV)} Bs\n• Actual: ${formatNumber(last)} Bs`;
    }

    // 7. Resumen general de tasas
    if (/(dolar|bcv|tasa|tasas|precio|hoy|resumen|cuanto esta|como esta)/.test(q)) {
        const lines = ['Tasas en vivo en La Tasa:'];
        if (bcvUsd > 0) lines.push(`• Dólar BCV: ${formatNumber(bcvUsd)} Bs`);
        if (bcvEur > 0) lines.push(`• Euro BCV: ${formatNumber(bcvEur)} Bs`);
        if (binanceUsd > 0) lines.push(`• Binance P2P: ${formatNumber(binanceUsd)} Bs`);
        if (spread) lines.push(`• Brecha: +${spread.percentage.toFixed(2)}%`);
        if (valueDate) lines.push(`\n${valueDate}${lastUpdated ? ` · Act. ${lastUpdated}` : ''}`);
        return lines.join('\n');
    }

    // 8. Funciones de la app
    if (/(navidad|navideno|nieve|tema|color|oscuro|claro)/.test(q)) {
        return `Para cambiar el tema o activar el Modo Navideño:\n1. Toca el botón de Ajustes (⋯) arriba a la derecha.\n2. Elige entre Normal, Navidad Clásica o Navidad Dorada (con nieve animada).\n3. También puedes activar el Modo Oscuro o personalizar el color.`;
    }

    if (/(chat|comunidad|mencion|usuario|hablar)/.test(q)) {
        return `El Chat Global está en la pestaña Chat abajo:\n• Registra tu @usuario único.\n• Los mensajes se eliminan cada 24 horas.\n• No envía notificaciones molestas: solo avisa si alguien te menciona con @tu_usuario.\n• No se permiten groserías, teléfonos, correos ni enlaces.`;
    }

    if (/(alerta|notificacion|push|meta|objetivo|avisar)/.test(q)) {
        return `En la pestaña Alertas puedes activar o desactivar avisos push de Dólar BCV, Euro, Binance y actualizaciones, además de crear una Meta de Precio para que la app te avise al alcanzar tu tasa objetivo.`;
    }

    if (/(actualizar|actualizacion|version|descargar|apk)/.test(q)) {
        return `La Tasa busca y aplica actualizaciones automáticamente al abrirse. También puedes comprobar manualmente en Ajustes (⋯) → Buscar actualización.`;
    }

    if (/(finanza|cashea|krece|ubii|deuda|gasto|tarjeta)/.test(q)) {
        return `Muy pronto llegará el módulo de Control Financiero a La Tasa para llevar tus cuotas, deudas, pagos y gastos (Cashea, Krece, Ubii, tarjetas de crédito y más). Mantén tus notificaciones activas.`;
    }

    return `No te entendí bien esa pregunta, pero puedo ayudarte al instante con:\n• "¿Cómo está el dólar BCV?"\n• "¿Cómo está Binance?"\n• "¿Cuánto son 12$ en bolívares?"\n• "5000 bs en dólares"\n• "¿Cuál es la brecha hoy?"\n• "¿Cómo activo el modo navideño?"`;
}
