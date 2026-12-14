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
    // Handle formats like 1.000,50 or 1,000.50 or 12,5 or 12.5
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
 * Motor inteligente de Manguangua (100% en tiempo real con las tasas de la app).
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
        return '¡Hola! Soy Manguangua 🥭 Pregúntame por el Dólar BCV, Euro, Binance P2P, cuánto es cualquier monto en bolívares o cómo usar la app.';
    }

    // 1. Saludos / identidad
    if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|epale|saludos|como estas|quien eres|que eres|que puedes hacer)/.test(q) && q.length < 48) {
        return `¡Hola! Soy **Manguangua**, tu asistente inteligente de La Tasa 🥭\n\nPuedo ayudarte al instante con:\n• Tasas en vivo (BCV, Euro y Binance P2P)\n• Conversiones rápidas (ej: *"¿cuánto son 12$ en bolívares?"* o *"5000 bs a dólares"*)\n• Brecha cambiaria y tendencia de los últimos días\n• Dudas sobre alertas, modo navideño y el chat global\n\n¿Qué necesitas saber hoy?`;
    }

    if (/^(gracias|muchas gracias|excelente|genial|perfecto|chevere|ok|okay|listo|dale)$/.test(q)) {
        return '¡Siempre a la orden! 😊 Si necesitas calcular otro monto o consultar cualquier tasa, solo escríbeme.';
    }

    // 2. Detectar conversiones con montos (ej: "cuanto son 12$ en bolivares", "50 usdt a bs", "5000 bs en dolares", "25 euros", "12$ binance")
    const numMatch = rawQuestion.match(/(?:\$|€|usdt|usd|eur|bs\.?|ves)?\s*(\d+(?:[.,]\d+)*)\s*(?:\$|€|usdt|usd|eur|dolares|dólares|dolar|dólar|euros|euro|bolivares|bolívares|bs\.?|ves)?/i);
    const hasCurrencyOrConvWord = /(\$|€|usd|usdt|eur|dolar|euro|bolivar|\bbs\b|ves|cuanto|equivale|cuesta|son|convert|camb|binance|bcv)/i.test(q);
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
                const lines = [`🧮 **${formatNumber(amount)} Bs** equivalen a:`];
                if (bcvUsd > 0) lines.push(`• **Dólar BCV:** $${formatNumber(amount / bcvUsd)} USD *(tasa ${formatNumber(bcvUsd)} Bs)*`);
                if (binanceUsd > 0) lines.push(`• **Binance P2P:** ${formatNumber(amount / binanceUsd)} USDT *(tasa ${formatNumber(binanceUsd)} Bs)*`);
                if (bcvEur > 0) lines.push(`• **Euro BCV:** €${formatNumber(amount / bcvEur)} EUR *(tasa ${formatNumber(bcvEur)} Bs)*`);
                return lines.join('\n');
            }

            if (wantsEur) {
                if (bcvEur <= 0) return 'Todavía estoy sincronizando la tasa del Euro BCV. Intenta en unos segundos.';
                const total = amount * bcvEur;
                return `💶 **€${formatNumber(amount)} EUR (BCV)** son:\n\n**${formatNumber(total)} Bs**\n*(Tasa oficial Euro BCV: ${formatNumber(bcvEur)} Bs${valueDate ? ` · ${valueDate}` : ''})*`;
            }

            if (wantsBinance && !wantsBcvOnly) {
                if (binanceUsd <= 0) return 'Todavía estoy sincronizando Binance P2P. Intenta en unos segundos.';
                const totalBin = amount * binanceUsd;
                const lines = [
                    `🟡 **${formatNumber(amount)} USDT (Binance P2P)** son:`,
                    `\n**${formatNumber(totalBin)} Bs**`,
                    `*(Promedio Binance: ${formatNumber(binanceUsd)} Bs)*`,
                ];
                if (bcvUsd > 0) {
                    const totalBcv = amount * bcvUsd;
                    lines.push(`\n📌 Referencia a **BCV USD**: ${formatNumber(totalBcv)} Bs *(dif. ${formatNumber(totalBin - totalBcv)} Bs)*`);
                }
                return lines.join('\n');
            }

            // Por defecto: Dolares -> Bolivares (BCV + comparativa Binance)
            if (bcvUsd <= 0 && binanceUsd <= 0) {
                return 'Aún estoy cargando las tasas en vivo. Espera un segundo y vuelve a preguntarme.';
            }

            const lines = [`💵 **$${formatNumber(amount)} USD** en Bolívares:`];
            if (bcvUsd > 0) {
                lines.push(`\n• **BCV Oficial:** **${formatNumber(amount * bcvUsd)} Bs** *(tasa ${formatNumber(bcvUsd)} Bs)*`);
            }
            if (binanceUsd > 0 && !wantsBcvOnly) {
                lines.push(`• **Binance P2P:** **${formatNumber(amount * binanceUsd)} Bs** *(tasa ${formatNumber(binanceUsd)} Bs)*`);
            }
            if (bcvUsd > 0 && binanceUsd > 0 && !wantsBcvOnly) {
                const diff = (binanceUsd - bcvUsd) * amount;
                lines.push(`\n⚖️ Diferencia entre ambos: **${formatNumber(diff)} Bs**`);
            }
            return lines.join('\n');
        }
    }

    // 3. Consultas sobre Binance P2P
    if (/(binance|usdt|p2p|cripto|paralelo)/.test(q)) {
        if (binanceUsd <= 0) return 'Aún estoy sincronizando el precio de Binance P2P. Intenta en un momento.';
        const lines = [
            `🟡 **Binance P2P (USDT/VES) ahora mismo:**`,
            `\n• **Promedio Top 5:** **${formatNumber(binanceUsd)} Bs**`,
        ];
        if (binMin > 0 && binMax > 0) {
            lines.push(`• **Rango del mercado:** ${formatNumber(binMin)} Bs – ${formatNumber(binMax)} Bs`);
        }
        if (spread) {
            lines.push(`• **Brecha vs BCV:** +${spread.percentage.toFixed(2)}% (${formatNumber(spread.diffBs)} Bs)`);
        }
        lines.push(`\n💡 Puedes preguntarme por ejemplo: *"¿cuánto son 25 usdt en bolívares?"*`);
        return lines.join('\n');
    }

    // 4. Consultas sobre Euro BCV
    if (/(euro|\beur\b|€)/.test(q)) {
        if (bcvEur <= 0) return 'Aún estoy cargando la tasa del Euro BCV.';
        const ratio = bcvUsd > 0 ? (bcvEur / bcvUsd).toFixed(4) : null;
        return `💶 **Euro Oficial BCV:**\n\n• **Precio:** **${formatNumber(bcvEur)} Bs**${ratio ? `\n• **Relación EUR/USD:** ${ratio}` : ''}${valueDate ? `\n• **Fecha Valor:** ${valueDate}` : ''}\n\n💡 Pregúntame por ejemplo: *"¿cuánto son 20 euros en bolívares?"*`;
    }

    // 5. Brecha cambiaria
    if (/(brecha|diferencia|spread|compar)/.test(q)) {
        if (!spread) return 'Todavía no tengo ambas tasas cargadas para calcular la brecha.';
        return `⚖️ **Brecha Cambiaria (Binance vs BCV):**\n\n• **Porcentaje:** **+${spread.percentage.toFixed(2)}%**\n• **Por cada $1:** ${formatNumber(spread.diffBs)} Bs\n• **Por cada $100:** **${formatNumber(spread.diffBs * 100)} Bs**\n\n*(BCV: ${formatNumber(bcvUsd)} Bs · Binance: ${formatNumber(binanceUsd)} Bs)*`;
    }

    // 6. Tendencia / historico
    if (/(tendencia|historico|historial|subio|bajo|semana|7 dias|grafico|evolucion)/.test(q)) {
        const usdVals = (history || [])
            .map(i => parseFloat(i?.rates?.bdv?.usd?.rate))
            .filter(v => Number.isFinite(v) && v > 0);
        if (usdVals.length < 2) {
            return 'Aún estoy cargando el historial de tasas. Puedes ver el gráfico completo en la pestaña **Gráficos**.';
        }
        const slice = usdVals.slice(-7);
        const first = slice[0];
        const last = slice[slice.length - 1];
        const minV = Math.min(...slice);
        const maxV = Math.max(...slice);
        const pct = ((last - first) / first) * 100;
        const dir = pct >= 0 ? '📈 Subió' : '📉 Bajó';
        return `📊 **Tendencia del Dólar BCV (últimos ${slice.length} registros):**\n\n• ${dir} **${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%**\n• **Mínimo:** ${formatNumber(minV)} Bs\n• **Máximo:** ${formatNumber(maxV)} Bs\n• **Actual:** **${formatNumber(last)} Bs**\n\nRevisa la pestaña **Gráficos** para ver la curva interactiva.`;
    }

    // 7. Dolar BCV / Resumen general de tasas
    if (/(dolar|bcv|tasa|tasas|precio|hoy|resumen|cuanto esta|como esta)/.test(q)) {
        const lines = [`⚡ **Tasas en vivo en La Tasa:**`];
        if (bcvUsd > 0) lines.push(`\n• 💵 **Dólar BCV:** **${formatNumber(bcvUsd)} Bs**`);
        if (bcvEur > 0) lines.push(`• 💶 **Euro BCV:** **${formatNumber(bcvEur)} Bs**`);
        if (binanceUsd > 0) lines.push(`• 🟡 **Binance P2P:** **${formatNumber(binanceUsd)} Bs**`);
        if (spread) lines.push(`• ⚖️ **Brecha:** +${spread.percentage.toFixed(2)}%`);
        if (valueDate) lines.push(`\n📅 *${valueDate}*${lastUpdated ? ` · Act. ${lastUpdated}` : ''}`);
        return lines.join('\n');
    }

    // 8. Preguntas sobre funciones de la app
    if (/(navidad|navideno|nieve|tema|color|oscuro|claro)/.test(q)) {
        return `🎄 **Personalización y Modo Navideño:**\n\nToca el botón de **Ajustes (⋯)** arriba a la derecha para elegir:\n• **Modo Navideño:** *Normal*, *🎄 Navidad Clásica* o *✨ Navidad Dorada* (con nieve animada)\n• **Modo Oscuro / Claro**\n• **Colores personalizados**`;
    }

    if (/(chat|comunidad|mencion|usuario|hablar)/.test(q)) {
        return `💬 **Chat Global de La Tasa:**\n\nEntra a la pestaña **Chat** en la barra inferior:\n• Registra tu **@usuario único** (3–18 caracteres)\n• Los mensajes se borran automáticamente cada **24 horas**\n• No genera spam: solo te llega notificación si alguien te menciona con **@tu_usuario**\n• No se permiten groserías, teléfonos, correos ni enlaces.`;
    }

    if (/(alerta|notificacion|push|meta|objetivo|avisar)/.test(q)) {
        return `🔔 **Alertas y Metas de Precio:**\n\nEn la pestaña **Alertas** puedes:\n• Activar o desactivar avisos push de Dólar BCV, Euro, Binance y actualizaciones\n• Configurar una **Meta de precio** (ej. avisarte si Binance supera cierto valor en Bs).`;
    }

    if (/(actualizar|actualizacion|version|descargar|apk)/.test(q)) {
        return `🚀 **Actualizaciones de La Tasa:**\n\nLa app busca actualizaciones automáticamente al abrirse. También puedes comprobar manualmente en **Ajustes (⋯) → Buscar actualización**.`;
    }

    if (/(finanza|cashea|krece|ubii|deuda|gasto|tarjeta)/.test(q)) {
        return `💼 **Próximo módulo de Control Financiero:**\n\nMuy pronto podrás llevar el control de tus cuotas, pagos, deudas y gastos diarios (**Cashea, Krece, Ubii, tarjetas de crédito** y más) directo en La Tasa. ¡Mantén las notificaciones activas!`;
    }

    // Respuesta amigable por defecto con ejemplos concretos
    return `Hmm, no entendí bien eso 😅 pero puedo ayudarte con:\n\n• *"¿Cómo está el dólar BCV?"*\n• *"¿Cómo está Binance?"*\n• *"¿Cuánto son 12$ en bolívares?"*\n• *"¿Cuántos dólares son 5000 bs?"*\n• *"¿Cuál es la brecha hoy?"*\n• *"¿Cómo activo el modo navideño?"*\n\n¡Escríbeme cualquiera de esas!`;
}
