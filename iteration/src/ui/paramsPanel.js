import { PARAMS, formatParam, positionOf, clamp } from '../core/params.js';

/** 左下角五参数读数：条形 + 数字，无图标、无状态配色 */
export function createParamPanel({ listEl, metaEl, panelEl }) {
  const rows = new Map();

  for (const meta of PARAMS) {
    const row = document.createElement('div');
    row.className = 'param';
    row.dataset.key = meta.key;

    const head = document.createElement('div');
    head.className = 'param-head';

    const label = document.createElement('span');
    label.className = 'param-label';
    label.textContent = meta.label;

    const value = document.createElement('span');
    value.className = 'param-value';
    const valueText = document.createElement('span');
    valueText.textContent = '0';
    const unit = document.createElement('span');
    unit.className = 'param-unit';
    unit.textContent = meta.unit;
    value.append(valueText, unit);

    head.append(label, value);

    const bar = document.createElement('div');
    bar.className = 'bar';

    const rail = document.createElement('div');
    rail.className = meta.needle ? 'bar-rail' : 'bar-rail ticks';

    const zone = document.createElement('div');
    zone.className = 'bar-zone';
    if (!meta.zone) zone.style.display = 'none';

    const fill = document.createElement('div');
    fill.className = 'bar-fill';
    if (meta.needle) fill.style.display = 'none';

    const needle = document.createElement('div');
    needle.className = 'bar-needle';

    bar.append(rail, zone, fill, needle);
    row.append(head, bar);
    listEl.append(row);

    rows.set(meta.key, { meta, valueText, zone, fill, needle, bar });
  }

  function setZone(zone) {
    for (const key of ['temp', 'sea']) {
      const row = rows.get(key);
      const [lo, hi] = row.meta.range();
      const span = hi - lo;
      const zLo = key === 'temp' ? zone.tempLo : zone.seaLo;
      const zHi = key === 'temp' ? zone.tempHi : zone.seaHi;
      const left = clamp((zLo - lo) / span, 0, 1) * 100;
      const width = clamp((zHi - zLo) / span, 0, 1) * 100;
      row.zone.style.left = `${left}%`;
      row.zone.style.width = `${width}%`;
    }
  }

  function update(view, info) {
    for (const [key, row] of rows) {
      const v = view[key];
      row.valueText.textContent = formatParam(key, v);
      const pos = positionOf(key, v);
      row.needle.style.left = `${pos * 100}%`;
      if (!row.meta.needle) {
        row.fill.style.width = `${pos * 100}%`;
      }
    }
    if (metaEl && info) {
      metaEl.textContent = `层 ${String(info.layer).padStart(2, '0')} / ${info.total}`;
    }
  }

  function flashLocked() {
    panelEl.animate(
      [
        { borderColor: 'rgba(232,230,222,0.18)' },
        { borderColor: 'rgba(232,230,222,0.09)' },
      ],
      { duration: 700, easing: 'cubic-bezier(0.16,0.84,0.24,1)' }
    );
  }

  return { update, setZone, flashLocked };
}
