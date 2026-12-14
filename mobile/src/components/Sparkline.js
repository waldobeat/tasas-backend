import React from 'react';
import { View } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';

const Sparkline = ({ data = [], color = '#00E5FF', width = 104, height = 38, idSuffix = 'spark' }) => {
    const clean = (data || []).filter(v => Number.isFinite(v) && v > 0).slice(-12);

    if (clean.length < 2) {
        return <View style={{ width, height }} />;
    }

    const min = Math.min(...clean);
    const max = Math.max(...clean);
    const range = max - min || max * 0.02 || 1;
    const padY = 4;
    const padX = 4;
    const plotW = width - padX * 2;
    const plotH = height - padY * 2;

    const points = clean.map((val, idx) => {
        const x = padX + (idx / (clean.length - 1)) * plotW;
        const y = padY + (1 - (val - min) / range) * plotH;
        return { x, y };
    });

    const lineD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L ${points[points.length - 1].x.toFixed(1)} ${height} L ${points[0].x.toFixed(1)} ${height} Z`;
    const last = points[points.length - 1];
    const gradId = `grad-${idSuffix}`;

    return (
        <View style={{ width, height }}>
            <Svg width={width} height={height}>
                <Defs>
                    <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={color} stopOpacity="0.38" />
                        <Stop offset="1" stopColor={color} stopOpacity="0.0" />
                    </LinearGradient>
                </Defs>
                <Path d={areaD} fill={`url(#${gradId})`} />
                <Path d={lineD} fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
                <Circle cx={last.x} cy={last.y} r={3.2} fill={color} stroke="#05070B" strokeWidth={1.5} />
            </Svg>
        </View>
    );
};

export default Sparkline;
