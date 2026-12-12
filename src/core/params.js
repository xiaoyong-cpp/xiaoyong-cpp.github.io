import { TUNING } from './config.js';

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (lo, hi) => lo + Math.random() * (hi - lo);

/** 五个核心参数的展示元信息（固定顺序） */
export const PARAMS = [
  {
    key: 'temp',
    label: '温度',
    unit: 'mK',
    decimals: 0,
    needle: true,
    zone: 'temp',
    range: () => TUNING.tempTickRange,
  },
  {
    key: 'sea',
    label: '海平面',
    unit: 'm',
    decimals: 1,
    needle: true,
    zone: 'sea',
    range: () => TUNING.seaTickRange,
    signed: true,
  },
  {
    key: 'total',
    label: '总能量',
    unit: 'GJ',
    decimals: 0,
    needle: false,
    range: () => [0, TUNING.totalStart],
  },
  {
    key: 'available',
    label: '可利用',
    unit: 'GJ',
    decimals: 0,
    needle: false,
    range: () => TUNING.availableTickRange,
  },
  {
    key: 'stress',
    label: '社会矛盾',
    unit: '%',
    decimals: 1,
    needle: false,
    range: () => TUNING.stressRange,
  },
];

const groupFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** 数值 → 展示字符串（等宽、无单位噪音） */
export function formatParam(key, value) {
  const meta = PARAMS.find((p) => p.key === key);
  if (!meta) return String(value);
  const sign = meta.signed && value > 0 ? '+' : '';
  if (meta.decimals === 0) {
    return `${sign}${groupFormatter.format(Math.round(value))}`;
  }
  return `${sign}${value.toFixed(meta.decimals)}`;
}

/**
 * 由状态推导“可利用能量”及其三个折扣。
 * 可利用 = 总能量 × 基础转化率 × 温度折扣 × 矛盾折扣 × 贫矿系数
 */
export function derive(state, zone) {
  const width = Math.max(1, zone.tempHi - zone.tempLo);
  let tempDiscount = 1;
  if (state.temp > zone.tempHi) {
    tempDiscount = 1 - (state.temp - zone.tempHi) / (width * 3);
  } else if (state.temp < zone.tempLo) {
    tempDiscount = 1 - (zone.tempLo - state.temp) / (width * 3);
  }
  tempDiscount = clamp(tempDiscount, 0.16, 1);

  const stressDiscount = clamp(
    1 - (state.stress / 100) * TUNING.stressK,
    TUNING.stressDiscountFloor,
    1
  );

  const frac = clamp(state.total / TUNING.totalStart, 0, 1);
  const mineral =
    frac >= TUNING.mineralPivot ? 1 : lerp(TUNING.mineralFloor, 1, frac / TUNING.mineralPivot);

  const available = Math.max(
    0,
    state.total * state.conv * tempDiscount * stressDiscount * mineral
  );

  return { available, tempDiscount, stressDiscount, mineral, frac };
}

/** 生成一局的宜居窗口 */
export function rollZone() {
  const [wMin, wMax] = TUNING.tempZoneWidth;
  const width = rand(wMin, wMax);
  const [hMin, hMax] = TUNING.tempZoneHeadroom;
  const headroom = rand(hMin, hMax);
  const tempLo = TUNING.tempStart - width * (1 - headroom);
  const tempHi = tempLo + width;

  const [sMin, sMax] = TUNING.seaZoneWidth;
  const seaWidth = rand(sMin, sMax);
  const [cMin, cMax] = TUNING.seaZoneCenter;
  // 中心偏移必须小于半宽，保证起始海平面（0 m）落在绿区内
  const seaCenter = rand(cMin, cMax);

  return {
    tempLo,
    tempHi,
    seaLo: seaCenter - seaWidth / 2,
    seaHi: seaCenter + seaWidth / 2,
  };
}

/** 参数在固定量程上的位置 0–1 */
export function positionOf(key, value) {
  const meta = PARAMS.find((p) => p.key === key);
  const [lo, hi] = meta.range();
  return clamp((value - lo) / (hi - lo), 0, 1);
}
