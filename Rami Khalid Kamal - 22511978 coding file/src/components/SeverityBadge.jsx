import React from 'react';
import { C, font } from '../utils/constants';

export function SeverityBadge({ level }) {
  const map = {
    CRITICAL: { bg: C.redDim, color: C.red, border: C.red + "55" },
    HIGH: { bg: C.orangeDim, color: C.orange, border: C.orange + "55" },
    MEDIUM: { bg: C.yellowDim, color: C.yellow, border: C.yellow + "55" },
    LOW: { bg: C.blueDim, color: C.blue, border: C.blue + "55" },
  };
  const s = map[level] || map.LOW;
  return (
    <span style={{ background: s.bg, color: s.color, border: `1px solid ${s.border}`, padding: "2px 8px", borderRadius: 4, fontSize: 10, fontWeight: 700, fontFamily: font, letterSpacing: "0.05em", textTransform: "uppercase" }}>
      {level}
    </span>
  );
}
