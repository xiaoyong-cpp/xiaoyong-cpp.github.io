import { loadSpecimens, saveSpecimen } from '../store/archive.js';

const CHART_W = 820;
const CHART_H = 214;
const PAD_TOP = 10;
const PAD_BOTTOM = 18;

/**
 * 定格两层界面：
 *   第一层 静物展示 —— 由 main 负责角落文字；
 *   第二层 标本解剖 —— 这里的 sheet。
 * 另外承载标本陈列室与并排对照。
 */
export function createSpecimenView({ overlay, sheet, byId, onRestart, onOpen, onClose }) {
  let mode = 'specimen';
  let current = null;
  let selection = [];
  let openedFrom = null;

  function show() {
    overlay.hidden = false;
    requestAnimationFrame(() => {
      overlay.dataset.show = '1';
    });
    onOpen?.();
  }

  function hide() {
    overlay.dataset.show = '0';
    setTimeout(() => {
      overlay.hidden = true;
    }, 420);
  }

  function close(silent = false) {
    hide();
    if (!silent) onClose?.();
    mode = 'specimen';
    current = null;
    openedFrom = null;
    selection = [];
  }

  function openSpecimen(spec) {
    mode = 'specimen';
    current = spec;
    renderSpecimen(spec);
    show();
  }

  function openArchive() {
    mode = 'archive';
    selection = [];
    renderArchive();
    show();
  }

  // ── 标本解剖 ────────────────────────────────────────────
  function renderSpecimen(spec) {
    const stats = [
      ['存活', `${spec.years.toLocaleString('en-US')}`, '恒星年'],
      ['迭代次数', String(spec.iterations), '次'],
      ['最终科技层数', String(spec.layer), '层'],
      ['社会等级', ['—', 'I', 'II', 'III'][spec.socialRank] || '—', ''],
      ['总消耗', spec.spent.toLocaleString('en-US'), 'GJ'],
      ['温度峰值', spec.tempPeak.toLocaleString('en-US'), 'mK'],
    ];

    sheet.innerHTML = `
      <div class="sheet-head">
        <div>
          <span class="sheet-title">标本 #${spec.id}</span>
          <span class="sheet-sub">Iteration #${spec.id} · 终局 ${escapeHtml(spec.cause)}</span>
        </div>
        <button class="sheet-close" data-act="close" type="button">收起</button>
      </div>
      <div class="stat-grid">
        ${stats
          .map(
            ([label, value, unit]) => `
          <div class="stat">
            <span class="stat-label">${label}</span>
            <span class="stat-value">${escapeHtml(value)}${unit ? `<small>${unit}</small>` : ''}</span>
          </div>`
          )
          .join('')}
      </div>
      <div class="chart-block">
        <div class="chart-title">
          <span>温度 / 可利用能量 随层数</span>
          <span class="chart-legend">
            <span><i></i>温度</span>
            <span><i class="dash"></i>可利用</span>
          </span>
        </div>
        ${chartSvg(spec)}
      </div>
      <div class="cause-line">死因　${escapeHtml(spec.cause)} · ${escapeHtml(spec.causeDetail || '')}</div>
      <div class="path-block">
        <div class="chart-title"><span>走过的路径</span><span>${spec.path.length} 节点</span></div>
        <div class="path-list">
          ${spec.path
            .map((id) => {
              const node = byId[id];
              if (!node) return '';
              return `<span class="chip${node.col === 'H' ? ' h' : ''}">${id} ${escapeHtml(node.name)}</span>`;
            })
            .join('')}
        </div>
      </div>
      <div class="sheet-actions">
        <button data-act="archive" type="button">标本陈列室</button>
        <button data-act="restart" type="button">新生</button>
      </div>
    `;
    bindActions();
  }

  // ── 陈列室 ──────────────────────────────────────────────
  function renderArchive() {
    const all = loadSpecimens().sort((a, b) => b.years - a.years);

    const listHtml = all.length
      ? all
          .map(
            (spec) => `
        <button class="archive-item" data-act="select" data-id="${spec.id}" data-sel="${
          selection.includes(spec.id) ? 1 : 0
        }" type="button">
          <span class="ai-top"><span>#${spec.id}</span><span>${spec.years.toLocaleString('en-US')} 年</span></span>
          <span class="ai-bottom">${escapeHtml(spec.cause)} · 层 ${spec.layer}</span>
        </button>`
          )
          .join('')
      : '<div class="archive-empty">尚无标本。<br />一次迭代会替这里添上一件。</div>';

    let compareHtml;
    if (!all.length) {
      compareHtml = '<div class="archive-empty">选择两件标本，可并排对照同一科技层数下的温度与资源差异。</div>';
    } else if (selection.length === 0) {
      compareHtml = '<div class="archive-empty">选择一件查看解剖，选择两件并排对照。</div>';
    } else {
      const picked = selection.map((id) => all.find((s) => s.id === id)).filter(Boolean);
      compareHtml = `
        <div class="compare-grid">
          ${picked
            .map(
              (spec) => `
            <div class="compare-col">
              <div class="compare-head">
                <span>#${spec.id} ${escapeHtml(spec.cause)}</span>
                <span class="compare-meta">${spec.years.toLocaleString('en-US')} 年 · 层 ${spec.layer}</span>
              </div>
              ${chartSvg(spec, { width: 420, height: 150 })}
              <div class="diff-table">
                <div class="diff-row"><span>总消耗</span><span></span><span>${spec.spent.toLocaleString('en-US')} GJ</span></div>
                <div class="diff-row"><span>温度峰值</span><span></span><span>${spec.tempPeak.toLocaleString('en-US')} mK</span></div>
                <div class="diff-row"><span>终局矛盾</span><span></span><span>${spec.stressFinal ?? '—'} %</span></div>
              </div>
            </div>`
            )
            .join('')}
        </div>
        ${picked.length === 2 ? diffTable(picked[0], picked[1]) : ''}
      `;
    }

    sheet.innerHTML = `
      <div class="sheet-head">
        <div>
          <span class="sheet-title">标本陈列室</span>
          <span class="sheet-sub">${all.length} 件 · 按存活恒星年排序</span>
        </div>
        <button class="sheet-close" data-act="close" type="button">收起</button>
      </div>
      <div class="archive-layout">
        <div class="archive-list">${listHtml}</div>
        <div class="compare-area">${compareHtml}</div>
      </div>
      <div class="sheet-actions">
        ${openedFrom ? '<button data-act="back" type="button">返回标本</button>' : ''}
        <button data-act="restart" type="button">新生</button>
      </div>
    `;
    bindActions();
  }

  function diffTable(a, b) {
    const rows = [
      ['存活恒星年', a.years, b.years],
      ['迭代次数', a.iterations, b.iterations],
      ['最终科技层数', a.layer, b.layer],
      ['总消耗 GJ', a.spent, b.spent],
      ['温度峰值 mK', a.tempPeak, b.tempPeak],
    ];
    return `
      <div class="diff-table">
        <div class="diff-row head"><span>对照项</span><span>#${a.id}</span><span>#${b.id}</span></div>
        ${rows
          .map(
            ([label, va, vb]) => `
          <div class="diff-row"><span>${label}</span><span>${Number(va).toLocaleString('en-US')}</span><span>${Number(
              vb
            ).toLocaleString('en-US')}</span></div>`
          )
          .join('')}
      </div>
    `;
  }

  function bindActions() {
    sheet.querySelectorAll('[data-act]').forEach((el) => {
      el.addEventListener('click', () => {
        const act = el.dataset.act;
        if (act === 'close') {
          close();
        } else if (act === 'archive') {
          openedFrom = current;
          mode = 'archive';
          selection = current ? [current.id] : [];
          renderArchive();
        } else if (act === 'back') {
          const spec = openedFrom || current;
          openedFrom = null;
          if (spec) {
            mode = 'specimen';
            current = spec;
            renderSpecimen(spec);
          }
        } else if (act === 'restart') {
          close(true);
          onRestart?.();
        } else if (act === 'select') {
          const id = Number(el.dataset.id);
          if (selection.includes(id)) selection = selection.filter((x) => x !== id);
          else {
            selection.push(id);
            if (selection.length > 2) selection.shift();
          }
          renderArchive();
        }
      });
    });
  }

  function refreshCountLabel(btn) {
    const count = loadSpecimens().length;
    btn.textContent = `标本陈列室 · ${count}`;
  }

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !overlay.hidden) close();
  });

  return { openSpecimen, openArchive, close, refreshCountLabel, saveSpecimen };
}

// ── 曲线 ──────────────────────────────────────────────────
function chartSvg(spec, { width = CHART_W, height = CHART_H } = {}) {
  const points = spec.timeline || [];
  if (points.length < 2) return '<div class="archive-empty">数据不足以成图</div>';

  const innerH = height - PAD_TOP - PAD_BOTTOM;
  const tempMax = Math.max(
    (spec.zone?.tempHi ?? 4000) * 1.18,
    ...points.map((p) => p.temp)
  );
  const availMax = Math.max(1, ...points.map((p) => p.available));

  const x = (i) => (i / (points.length - 1)) * width;
  const yTemp = (v) => PAD_TOP + (1 - v / tempMax) * innerH;
  const yAvail = (v) => PAD_TOP + (1 - v / availMax) * innerH;

  const line = (fn, key) =>
    points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${fn(p[key]).toFixed(1)}`).join(' ');

  const zone = spec.zone || { tempLo: 0, tempHi: 0 };
  const zoneY = yTemp(zone.tempHi);
  const zoneH = Math.max(0, yTemp(zone.tempLo) - zoneY);

  // 不可逆拐点：可利用峰值层、温度越出绿区层
  const peakIdx = points.reduce((best, p, i) => (p.available > points[best].available ? i : best), 0);
  const exitIdx = points.findIndex((p) => p.temp > zone.tempHi || p.temp < zone.tempLo);

  const marks = [];
  if (peakIdx > 0 && peakIdx < points.length - 1) {
    marks.push({ i: peakIdx, label: `峰 ${points[peakIdx].layer}` });
  }
  if (exitIdx > 0) {
    marks.push({ i: exitIdx, label: `离窗 ${points[exitIdx].layer}` });
  }

  const last = points[points.length - 1];
  return `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img">
      <rect class="zone-band" x="0" y="${zoneY.toFixed(1)}" width="${width}" height="${zoneH.toFixed(
    1
  )}"></rect>
      <line class="zone-edge" x1="0" y1="${zoneY.toFixed(1)}" x2="${width}" y2="${zoneY.toFixed(
    1
  )}"></line>
      <line class="zone-edge" x1="0" y1="${(zoneY + zoneH).toFixed(1)}" x2="${width}" y2="${(
    zoneY + zoneH
  ).toFixed(1)}"></line>
      <line class="grid-line" x1="0" y1="${(PAD_TOP + innerH).toFixed(1)}" x2="${width}" y2="${(
    PAD_TOP + innerH
  ).toFixed(1)}"></line>
      ${marks
        .map(
          (m) => `
        <line class="mark-line" x1="${x(m.i).toFixed(1)}" y1="${PAD_TOP}" x2="${x(m.i).toFixed(
            1
          )}" y2="${PAD_TOP + innerH}"></line>
        <text class="mark-text" x="${(x(m.i) + 4).toFixed(1)}" y="${PAD_TOP + 8}">${m.label}</text>`
        )
        .join('')}
      <path class="line-avail" d="${line(yAvail, 'available')}"></path>
      <path class="line-temp" d="${line(yTemp, 'temp')}"></path>
      <text class="axis-text" x="0" y="${height - 4}">0</text>
      <text class="axis-text" x="${width}" y="${height - 4}" text-anchor="end">层 ${
    last.layer
  } · 温度 ${Math.round(last.temp)} mK</text>
    </svg>
  `;
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
