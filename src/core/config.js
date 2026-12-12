﻿﻿/**
 * 全部可调数值集中在此。文档中标记为“待定”的项在此给定初值，
 * 后续只改这里即可，不必触碰逻辑代码。
 */

export const TUNING = {
  // ── 初始读数 ─────────────────────────────────────────────
  tempStart: 2600, // mK
  tempTickRange: [0, 12000], // 温度条固定量程
  seaStart: 0, // m
  seaTickRange: [-14, 14],
  totalStart: 9000, // GJ，星球总能量“存款”
  conversionStart: 0.06, // 基础转化率
  availableTickRange: [0, 2400], // 可利用能量条固定量程
  stressRange: [0, 100],

  // ── 宜居窗口 ─────────────────────────────────────────────
  tempZoneWidth: [3000, 4600], // 绿区宽度 mK
  tempZoneHeadroom: [0.5, 0.88], // 起点在绿区内的相对位置，留出可上升空间
  seaZoneWidth: [10, 16], // m
  seaZoneCenter: [0, 3],

  // ── 耦合规则 ─────────────────────────────────────────────
  seaLagPerMille: 0.0013, // 温度每升 1 mK，海平面滞后跟随 +0.0013 m
  seaEffectScale: 0.8, // 表中“海平面:±n m”在玩法量级上的缩放
  mineralPivot: 0.42, // 贫矿线：总能量剩余比例低于此值开始衰减转化率
  mineralFloor: 0.46, // 贫矿系数下限
  stressK: 1.15, // 矛盾拖转化：有效转化率 × (1 − 矛盾% × k / 100)
  stressDiscountFloor: 0.1,

  // ── 矛盾累积（科技层数 vs 社会等级）─────────────────────
  stressBasePerIteration: 0.35,
  stressPerExcessLayer: 0.58,
  socialCoverage: 3, // 每级社会等级可“覆盖”的科技层数

  // ── 每轮迭代的固定消耗 ───────────────────────────────────
  baselineDrain: 0.045, // 总能量按初始比例固定衰减（存款在迭代中持续消耗）

  // ── 单次迭代变化上限（超出部分留作余波）─────────────────
  caps: {
    temp: 900, // mK
    sea: 3, // m
    stress: 14, // %
    conv: 0.05, // 绝对转化率
    totalPct: 8, // 百分比点
  },

  // ── 终局阈值 ─────────────────────────────────────────────
  totalFloor: 0.2, // 总能量低于初始值的 19%
  availableFloor: 0.0012, // 可利用低于初始值的 0.12%

  // ── 动画时长 ─────────────────────────────────────────────
  tierSeconds: { S: 5.6, M: 8.6, L: 14.0, XL: 18.0 },
  normalDurationScale: (layer) => Math.min(1.35, 0.88 + layer * 0.014),
  majorDurationScale: (layer) => Math.min(2.6, 0.85 + layer * 0.035),
  primarySpan: 0.6, // 主参数占动画前 60%
  secondarySpan: 0.4, // 传导参数在后 40%

  // ── 年份（纯叙事，不参与数值）───────────────────────────
  yearRate: { S: 34, M: 68, L: 132, XL: 300 }, // 恒星年 / 秒
  majorYearBoost: 1.8,

  // ── 球体 ─────────────────────────────────────────────────
  globe: {
    color: 0x2f5d73,
    edgeColor: 0x9dc0cf,
    baseSpin: 0.055, // rad/s
    peakSpin: 0.62,
    spinDecay: 0.42, // /s
    skySpin: 0.012, // 天球绕星球转动的角速度 rad/s
    latBands: 50, // 纬带数（细分程度）
    lonSegments: 80, // 经线数
    atmosphere: 1.012, // 大气层外半径 = 球半径 × 1.012（厚度约 1%）
    layout: {
      radiusOfHeight: 0.62, // 星球半径 = 视口高 × 0.62（直径 > 100%）
      limbAtWidth: 0.3, // 地平线最右处距左边缘的视口宽比例
      centerShiftY: 0.06, // 球心的垂直偏移（视口高比例）
    },
  },
};

export const SOCIAL_RANK_LABEL = ['—', 'I', 'II', 'III'];
