import { SOCIAL_RANK_LABEL } from '../core/config.js';

/** 顶部：迭代序号 / 社会等级 / 时间流速条 / 恒星年 */
export function createTopBar({ iterEl, rankEl, yearEl, marker }) {
  let phase = 0;
  let speed = 0.14;

  function update(state, dt) {
    iterEl.textContent = `迭代 ${String(state.iterations).padStart(2, '0')}`;
    rankEl.textContent = `纪元 ${SOCIAL_RANK_LABEL[state.socialRank] || '—'}`;
    yearEl.textContent = Math.round(state.years).toLocaleString('en-US');

    phase = (phase + dt * speed) % 1;
    const rail = marker.parentElement;
    const width = rail ? rail.clientWidth : 0;
    marker.style.transform = `translateX(${(phase * Math.max(0, width - 2)).toFixed(1)}px)`;
  }

  function setSpeed(value) {
    speed = value;
  }

  return { update, setSpeed };
}
