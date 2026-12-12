/**
 * 声音：背景 Pad 与交互音效全部由 WebAudio 现场合成，不加载任何音频文件。
 * 浏览器要求用户先有手势，所以 unlock() 挂在首次点击 / 按键上。
 */

const LOOP_SECONDS = 60;
const PAD_SECONDS = 15;

// A 小调 / 太空感音阶（半音相对 A4 = 440）
const PAD_CHORDS = [
  [0, 7, 12, 15],
  [0, 5, 12, 17],
  [-2, 5, 10, 17],
  [-4, 3, 8, 15],
];

const SPARKLE_STEPS = [0, 5, 7, 12, 15, 19];

const hz = (semi) => 440 * Math.pow(2, semi / 12);

export function createAudio() {
  let ctx = null;
  let out = null; // 总输出
  let music = null; // 音乐总线
  let sfx = null; // 音效总线
  let delay = null; // 简易混响
  let noise = null; // 白噪声缓冲
  let loopTimer = null;
  let nextLoopAt = 0;
  let mood = 'run';

  // ── 建图 ────────────────────────────────────────────────
  function ensure() {
    if (ctx) return true;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    ctx = new Ctor();

    out = ctx.createGain();
    out.gain.value = 0.9;
    out.connect(ctx.destination);

    // 一条 0.45s 的反馈延迟，给 Pad 与闪烁音留出空间感
    delay = ctx.createDelay(1);
    delay.delayTime.value = 0.45;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.34;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    delay.connect(feedback).connect(delay);
    delay.connect(wet).connect(out);

    music = ctx.createGain();
    music.gain.value = 0.25;
    music.connect(out);
    music.connect(delay);

    sfx = ctx.createGain();
    sfx.gain.value = 0.9;
    sfx.connect(out);

    noise = makeNoise();
    return true;
  }

  function makeNoise() {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  // ── 背景音乐 ────────────────────────────────────────────
  /** 多振荡器 + 低通 + 长包络的 Pad */
  function pad(freq, start, dur) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.6;

    const gain = ctx.createGain();
    filter.connect(gain).connect(music);

    ['sine', 'triangle', 'sine'].forEach((type, i) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = [-6, 0, 7][i];
      osc.connect(filter);
      osc.start(start);
      osc.stop(start + dur + 1);
    });

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.08, start + 4);
    gain.gain.setValueAtTime(0.08, start + dur - 6);
    gain.gain.linearRampToValueAtTime(0.0001, start + dur);
  }

  /** 稀疏漂移的高音闪烁 */
  function sparkle(freq, start, dur) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.connect(gain).connect(music);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.03, start + dur * 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.start(start);
    osc.stop(start + dur + 0.1);
  }

  /** 排一个 60 秒循环：四段和弦 + 14 粒闪烁 */
  function scheduleLoop(t0) {
    PAD_CHORDS.forEach((chord, ci) => {
      const chordStart = t0 + ci * PAD_SECONDS;
      chord.forEach((semi) => {
        pad(hz(semi - 12), chordStart, PAD_SECONDS + 2);
        pad(hz(semi), chordStart, PAD_SECONDS + 2);
      });
    });

    for (let i = 0; i < 14; i += 1) {
      // 伪随机但可复现：sin + 黄金比例
      const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const r2 = Math.abs(Math.sin(i * 78.233) * 12345.6789) % 1;
      const when = t0 + r1 * LOOP_SECONDS * 0.95;
      const semi = SPARKLE_STEPS[Math.floor(r2 * SPARKLE_STEPS.length)] + 24;
      sparkle(hz(semi), when, 3 + r2 * 4);
    }
  }

  function startAmbient() {
    nextLoopAt = ctx.currentTime + 0.25;
    scheduleLoop(nextLoopAt);
    nextLoopAt += LOOP_SECONDS;

    // 提前 6 秒补上下一轮，避免断档
    loopTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      if (nextLoopAt - ctx.currentTime < 6) {
        scheduleLoop(nextLoopAt);
        nextLoopAt += LOOP_SECONDS;
      }
    }, 1500);
  }

  // ── 交互音效 ────────────────────────────────────────────
  /** 带包络的单音 */
  function blip({
    freq,
    to = freq,
    type = 'sine',
    at = 0,
    dur = 0.4,
    gain = 0.05,
    attack = 0.006,
  }) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t + dur * 0.85);

    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(env).connect(sfx);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** 滤波噪声：界面的「空气」声 */
  function air({ at = 0, dur = 0.5, gain = 0.02, from = 800, to = 2400, q = 0.8 }) {
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = q;
    band.frequency.setValueAtTime(from, t);
    band.frequency.exponentialRampToValueAtTime(to, t + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + dur * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(band).connect(env).connect(sfx);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  const SOUNDS = {
    // 解锁一枚节点：A5 + 泛音 + 一点空气
    pick() {
      blip({ freq: hz(12), dur: 0.55, gain: 0.05 });
      blip({ freq: hz(19), dur: 0.42, gain: 0.028, at: 0.02 });
      air({ dur: 0.35, gain: 0.012, from: 2400, to: 5200 });
    },
    // 排队等待：更闷的一粒
    queue() {
      blip({ freq: hz(7), dur: 0.32, gain: 0.04 });
    },
    // 前置未满足：两声低哑的拒绝
    locked() {
      blip({ freq: 132, to: 96, type: 'triangle', dur: 0.2, gain: 0.05 });
      blip({ freq: 110, to: 82, type: 'triangle', dur: 0.24, gain: 0.035, at: 0.09 });
    },
    // 开始一轮迭代：低频缓慢抬头 + 空气铺开
    iteration() {
      blip({ freq: hz(-12), to: hz(-5), dur: 1.1, gain: 0.03, attack: 0.14 });
      air({ dur: 1.1, gain: 0.018, from: 500, to: 1600, q: 0.9 });
    },
    // 定格：下坠的低频 + 三音哀叹 + 噪声退潮
    freeze() {
      blip({ freq: 96, to: 38, dur: 3.2, gain: 0.09, attack: 0.6 });
      blip({ freq: hz(-12), dur: 2.8, gain: 0.045, attack: 0.5 });
      blip({ freq: hz(-16), dur: 3.4, gain: 0.035, attack: 0.8, at: 0.25 });
      air({ dur: 2.6, gain: 0.022, from: 3200, to: 900, q: 0.7 });
    },
    // 展开 / 收起标本层
    open() {
      air({ dur: 0.45, gain: 0.02, from: 700, to: 2400 });
    },
    close() {
      air({ dur: 0.4, gain: 0.018, from: 2200, to: 700 });
    },
    // 新生：A 小三和弦上行 + 空气
    restart() {
      [-12, -9, -5].forEach((semi, i) => {
        blip({ freq: hz(semi), dur: 0.9, gain: 0.035, at: i * 0.13, attack: 0.05 });
      });
      air({ dur: 1.2, gain: 0.018, from: 800, to: 3000 });
    },
  };

  // ── 对外 ────────────────────────────────────────────────
  function applyMood() {
    if (!music) return;
    const target = mood === 'frozen' ? 0.38 : 0.85;
    music.gain.setTargetAtTime(target, ctx.currentTime, 1.6);
  }

  /** 首次手势后启动：建上下文、铺开音乐 */
  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (!loopTimer) startAmbient();
  }

  function play(name) {
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const sound = SOUNDS[name];
    if (sound) sound();
  }

  /** 定格时压低音乐，新生时抬回 */
  function setMood(next) {
    if (next === mood) return;
    mood = next;
    applyMood();
  }

  return { unlock, play, setMood };
}
