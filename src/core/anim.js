/** 非线性缓动：全部动画一律缓入缓出，不使用线性曲线 */

export const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export const easeInOutQuint = (t) =>
  t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/** 数值呼吸：前段几乎不动，中段加速，末段回落 */
export const breathe = (t) => easeInOutQuint(t);

/**
 * 一个进程内的补间：自带延迟（delay 秒后才开始），时长 dur 秒。
 * 时间由外部 update(dt) 驱动，便于与渲染循环同步。
 */
export class Tween {
  constructor({ from, to, delay = 0, duration, ease = easeInOutQuint }) {
    this.from = from;
    this.to = to;
    this.delay = delay;
    this.duration = Math.max(0.001, duration);
    this.ease = ease;
    this.time = 0;
    this.value = from;
    this.done = false;
  }

  update(dt) {
    if (this.done) return this.value;
    this.time += dt;
    const local = this.time - this.delay;
    if (local <= 0) {
      this.value = this.from;
      return this.value;
    }
    const p = Math.min(1, local / this.duration);
    this.value = this.from + (this.to - this.from) * this.ease(p);
    if (p >= 1) {
      this.value = this.to;
      this.done = true;
    }
    return this.value;
  }
}

export const easeCss = 'cubic-bezier(0.16, 0.84, 0.24, 1)';
