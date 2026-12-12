import { TUNING } from './config.js';
import { derive, rollZone, clamp } from './params.js';
import { Tween } from './anim.js';

const SNAP_KEYS = ['temp', 'sea', 'total', 'conv', 'stress'];

/**
 * 迭代状态机：
 *   idle → running（动画中可排队）→ idle → … → frozen
 * 所有判定只落在五个读数上，不产生任何提示语义。
 */
export class Game {
  constructor(tree) {
    this.tree = tree;
    this.nodes = tree.nodes;
    this.byId = tree.byId;
    this.onFreeze = null;
    this.onIteration = null;
    this.reset();
  }

  reset() {
    const t = TUNING;
    this.phase = 'idle';
    this.zone = rollZone();
    this.state = {
      temp: t.tempStart,
      sea: t.seaStart,
      total: t.totalStart,
      conv: t.conversionStart,
      stress: 0,
      layer: 0,
      socialRank: 0,
      years: 0,
      iterations: 0,
      unlocked: new Set(),
    };
    this.view = {
      temp: t.tempStart,
      sea: t.seaStart,
      total: t.totalStart,
      conv: t.conversionStart,
      stress: 0,
    };
    this.tweens = [];
    this.pending = { temp: 0, sea: 0, stress: 0, conv: 0, totalPct: 0 };
    this.queue = [];
    this.queuedIds = new Set();
    this.active = null;
    this.ending = null;
    this.unlockedOrder = [];
    this.timeline = [];
    this.version = 0;
    this.recordTimeline();
  }

  // ── 查询 ────────────────────────────────────────────────
  isUnlocked(id) {
    return this.state.unlocked.has(id);
  }

  isAvailable(node) {
    if (this.state.unlocked.has(node.id)) return false;
    return node.prereqs.every((pid) => this.state.unlocked.has(pid));
  }

  isQueued(id) {
    return this.queuedIds.has(id);
  }

  get available() {
    return derive(this.state, this.zone).available;
  }

  /** 供 UI 渲染的平滑读数（动画中的中间值） */
  readView() {
    return {
      temp: this.view.temp,
      sea: this.view.sea,
      total: this.view.total,
      stress: this.view.stress,
      available: derive(this.view, this.zone).available,
    };
  }

  // ── 点击 / 排队 ─────────────────────────────────────────
  enqueue(id) {
    if (this.phase === 'frozen') return { ok: false, reason: 'frozen' };
    const node = this.byId[id];
    if (!node || this.queuedIds.has(id) || !this.isAvailable(node)) {
      return { ok: false, reason: 'locked' };
    }
    if (this.phase === 'running') {
      this.queuedIds.add(id);
      this.queue.push(id);
      this.version += 1;
      return { ok: true, queued: true, position: this.queue.length };
    }
    this.startIteration(node);
    return { ok: true, queued: false };
  }

  // ── 迭代 ────────────────────────────────────────────────
  durationFor(node) {
    const base = TUNING.tierSeconds[node.tier] ?? 8;
    const layer = this.state.layer;
    const scale =
      node.col === 'H'
        ? TUNING.majorDurationScale(layer)
        : TUNING.normalDurationScale(layer);
    const seconds = base * scale;
    return node.col === 'H' ? seconds : Math.min(seconds, 22);
  }

  startIteration(node) {
    const state = this.state;
    state.iterations += 1;
    state.unlocked.add(node.id);
    this.unlockedOrder.push(node.id);
    state.layer = state.unlocked.size;
    if (node.socialRank > state.socialRank) state.socialRank = node.socialRank;

    const primary = this.collectPrimaryDelta(node);
    const seaLag = primary.temp * TUNING.seaLagPerMille;
    const stressAuto =
      TUNING.stressBasePerIteration +
      Math.max(0, state.layer - state.socialRank * TUNING.socialCoverage) *
        TUNING.stressPerExcessLayer;

    const nextTemp = Math.max(0, state.temp + primary.temp);
    const nextSea = state.sea + primary.sea + seaLag;
    const nextStress = clamp(state.stress + primary.stress + stressAuto, 0, 100);
    const nextConv = Math.max(0.001, state.conv + primary.conv);
    const nextTotal = Math.max(
      0,
      state.total * (1 + primary.totalPct / 100) * (1 - TUNING.baselineDrain)
    );

    state.temp = nextTemp;
    state.sea = nextSea;
    state.stress = nextStress;
    state.conv = nextConv;
    state.total = nextTotal;

    const dur = this.durationFor(node);
    const primaryDur = dur * TUNING.primarySpan;
    const secondaryDur = dur * TUNING.secondarySpan;
    const directSea = node.effects.some((e) => e.type === 'sea');

    this.tweens = [];
    this.tweenTo('temp', nextTemp, 0, primaryDur);
    this.tweenTo('total', nextTotal, 0, primaryDur);
    this.tweenTo('conv', nextConv, 0, primaryDur * 0.92);
    this.tweenTo('stress', nextStress, dur * 0.05, primaryDur * 0.9);
    this.tweenTo(
      'sea',
      nextSea,
      directSea ? dur * 0.12 : primaryDur,
      directSea ? dur * 0.5 : secondaryDur
    );

    this.active = { node, dur, elapsed: 0 };
    this.phase = 'running';
    this.version += 1;
    this.onIteration?.(node, dur);
  }

  /** 节点效果 + 余波 → 受单次上限约束的实际增量 */
  collectPrimaryDelta(node) {
    const state = this.state;
    const raw = { temp: 0, sea: 0, stress: 0, conv: 0, totalPct: 0 };

    for (const eff of node.effects) {
      switch (eff.type) {
        case 'conversionRel':
          raw.conv += state.conv * (eff.value / 100);
          break;
        case 'conversionAbs':
          raw.conv += eff.value;
          break;
        case 'total':
          raw.totalPct += eff.value;
          break;
        case 'temp':
          raw.temp += eff.value;
          break;
        case 'sea':
          raw.sea += eff.value * TUNING.seaEffectScale;
          break;
        case 'stress':
          raw.stress += eff.value;
          break;
        default:
          break;
      }
    }

    // 上一轮未及展开的余波
    raw.temp += this.pending.temp;
    raw.sea += this.pending.sea;
    raw.stress += this.pending.stress;
    raw.conv += this.pending.conv;
    raw.totalPct += this.pending.totalPct;

    const caps = TUNING.caps;
    const applied = {
      temp: clamp(raw.temp, -caps.temp, caps.temp),
      sea: clamp(raw.sea, -caps.sea, caps.sea),
      stress: clamp(raw.stress, -caps.stress, caps.stress),
      conv: clamp(raw.conv, -caps.conv, caps.conv),
      totalPct: clamp(raw.totalPct, -caps.totalPct, caps.totalPct),
    };

    this.pending = {
      temp: raw.temp - applied.temp,
      sea: raw.sea - applied.sea,
      stress: raw.stress - applied.stress,
      conv: raw.conv - applied.conv,
      totalPct: raw.totalPct - applied.totalPct,
    };

    return applied;
  }

  tweenTo(key, to, delay, duration) {
    const tween = new Tween({ from: this.view[key], to, delay, duration });
    tween.key = key;
    this.tweens.push(tween);
  }

  // ── 循环驱动 ────────────────────────────────────────────
  update(dt) {
    if (this.phase !== 'running' || !this.active) return;
    const state = this.state;
    const node = this.active.node;
    const boost = node.col === 'H' ? TUNING.majorYearBoost : 1;
    state.years += (TUNING.yearRate[node.tier] ?? 40) * boost * dt;

    for (const tween of this.tweens) {
      const value = tween.update(dt);
      this.view[tween.key] = value;
    }
    this.tweens = this.tweens.filter((tw) => !tw.done);

    this.active.elapsed += dt;
    if (this.active.elapsed >= this.active.dur) this.finishIteration();
  }

  finishIteration() {
    this.active = null;
    this.tweens = [];
    for (const key of SNAP_KEYS) this.view[key] = this.state[key];
    this.recordTimeline();

    const ending = this.checkEnding();
    if (ending) {
      this.freeze(ending);
      return;
    }

    this.phase = 'idle';
    this.version += 1;
    if (this.queue.length) {
      const nextId = this.queue.shift();
      this.queuedIds.delete(nextId);
      const node = this.byId[nextId];
      if (node) this.startIteration(node);
    }
  }

  checkEnding() {
    const state = this.state;
    const zone = this.zone;

    if (state.temp > zone.tempHi) {
      return { code: 'HABITAT', label: '环境不宜居', detail: '温度越出宜居窗口' };
    }
    if (state.temp < zone.tempLo) {
      return { code: 'HABITAT', label: '环境不宜居', detail: '温度越出宜居窗口' };
    }
    if (state.sea > zone.seaHi) {
      return { code: 'HABITAT', label: '环境不宜居', detail: '海平面越出宜居窗口' };
    }
    if (state.sea < zone.seaLo) {
      return { code: 'HABITAT', label: '环境不宜居', detail: '海平面越出宜居窗口' };
    }
    if (state.total <= TUNING.totalStart * TUNING.totalFloor) {
      return { code: 'DEPLETION', label: '资源耗尽', detail: '总能量见底' };
    }
    if (state.stress >= 100) {
      return { code: 'STRESS', label: '社会-科技失调', detail: '矛盾到顶' };
    }
    if (this.available <= TUNING.totalStart * TUNING.availableFloor) {
      return { code: 'DEPLETION', label: '资源耗尽', detail: '可利用能量归零' };
    }
    return null;
  }

  freeze(ending) {
    this.phase = 'frozen';
    this.ending = ending;
    this.queue.length = 0;
    this.queuedIds.clear();
    this.version += 1;
    this.onFreeze?.(this.buildSpecimen(ending));
  }

  // ── 标本数据 ────────────────────────────────────────────
  recordTimeline() {
    const d = derive(this.state, this.zone);
    this.timeline.push({
      layer: this.state.layer,
      temp: this.state.temp,
      sea: this.state.sea,
      total: this.state.total,
      available: d.available,
      stress: this.state.stress,
      iterations: this.state.iterations,
    });
  }

  buildSpecimen(ending) {
    const state = this.state;
    const temps = this.timeline.map((p) => p.temp);
    return {
      years: Math.round(state.years),
      iterations: state.iterations,
      layer: state.layer,
      socialRank: state.socialRank,
      cause: ending.label,
      causeDetail: ending.detail,
      causeCode: ending.code,
      tempPeak: Math.round(Math.max(...temps, 0)),
      spent: Math.round(TUNING.totalStart - state.total),
      totalLeft: Math.round(state.total),
      stressFinal: Math.round(state.stress),
      path: this.unlockedOrder.slice(),
      timeline: this.timeline.slice(),
      zone: { ...this.zone },
    };
  }
}
