import { COLUMNS } from '../data/techTree.js';

const GAP = 16;
const ROW_H = 34;
const NODE_H = 26;
const PAD_TOP = 6;
const COL_NAMES = { E: '能量', S: '社会', V: '环境', H: '汇合' };

/**
 * 右下角科技树：四列并排，列内实线、跨列虚线，
 * 节点越往上连线越细越暗；前置可悬停查看，后果不可见。
 */
export function createTreeView({ canvas, svg, scroll, colsEl, metaEl, tooltip, onPick }) {
  const refs = new Map();
  const linkEls = [];
  let nodeW = 134;
  let laidOut = false;
  let hovered = null;

  function measure() {
    canvas.style.width = '100%';
    const avail = Math.max(320, canvas.clientWidth || 560);
    nodeW = Math.max(88, (avail - GAP * 3) / 4);
    canvas.style.width = `${nodeW * 4 + GAP * 3}px`;
  }

  function build(nodes) {
    measure();
    svg.innerHTML = '';
    canvas.querySelectorAll('.nd').forEach((el) => el.remove());
    refs.clear();
    linkEls.length = 0;

    const maxRow = nodes.reduce((m, n) => Math.max(m, n.row), 0);
    canvas.style.height = `${PAD_TOP * 2 + (maxRow + 1) * ROW_H}px`;

    for (const node of nodes) {
      const x = COLUMNS.indexOf(node.col) * (nodeW + GAP);
      const y = PAD_TOP + node.row * ROW_H;

      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'nd';
      el.dataset.id = String(node.id);
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.width = `${nodeW}px`;

      const idx = document.createElement('span');
      idx.className = 'idx';
      idx.textContent = String(node.id).padStart(2, '0');

      const name = document.createElement('span');
      name.className = 'nm';
      name.textContent = node.name;

      el.append(idx, name);
      canvas.append(el);

      el.addEventListener('click', () => onPick(node.id));
      el.addEventListener('mouseenter', () => {
        hovered = node;
        showTooltip(node);
      });
      el.addEventListener('mousemove', (e) => moveTooltip(e));
      el.addEventListener('mouseleave', () => {
        hovered = null;
        hideTooltip();
      });

      refs.set(node.id, { node, el, x, y });
    }

    for (const node of nodes) {
      for (const pid of node.prereqs) {
        const from = refs.get(pid);
        const to = refs.get(node.id);
        if (!from || !to) continue;
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.dataset.from = String(pid);
        path.dataset.to = String(node.id);
        path.setAttribute('d', linkPath(from, to));
        const depth = node.depth || 0;
        path.setAttribute('stroke-width', Math.max(0.5, 1.3 - depth * 0.045).toFixed(2));
        path.setAttribute('stroke-opacity', Math.max(0.14, 0.6 - depth * 0.036).toFixed(2));
        if (from.node.col !== node.col) path.setAttribute('stroke-dasharray', '3 3');
        svg.append(path);
        linkEls.push({ path, from: pid, to: node.id });
      }
    }

    laidOut = true;
    layoutCols();
  }

  function linkPath(from, to) {
    const x1 = from.x + nodeW;
    const y1 = from.y + NODE_H / 2;
    const x2 = to.x;
    const y2 = to.y + NODE_H / 2;
    if (from.node.col === to.node.col) {
      const cx = from.x + nodeW / 2;
      const sy = from.y + NODE_H;
      const ey = to.y;
      const dy = Math.max(10, (ey - sy) * 0.45);
      return `M ${cx} ${sy} C ${cx} ${sy + dy}, ${cx} ${ey - dy}, ${cx} ${ey}`;
    }
    const dx = Math.max(16, Math.abs(x2 - x1) * 0.4);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }

  function layoutCols() {
    if (!colsEl) return;
    colsEl.style.gridTemplateColumns = `repeat(4, ${nodeW}px)`;
    colsEl.style.gap = `${GAP}px`;
  }

  function relayout(nodes) {
    measure();
    const maxRow = nodes.reduce((m, n) => Math.max(m, n.row), 0);
    canvas.style.height = `${PAD_TOP * 2 + (maxRow + 1) * ROW_H}px`;
    for (const { node, el, x } of refs.values()) {
      const nx = COLUMNS.indexOf(node.col) * (nodeW + GAP);
      if (nx !== x) {
        el.style.left = `${nx}px`;
        refs.get(node.id).x = nx;
      }
      el.style.width = `${nodeW}px`;
    }
    for (const link of linkEls) {
      const from = refs.get(link.from);
      const to = refs.get(link.to);
      if (from && to) link.path.setAttribute('d', linkPath(from, to));
    }
    layoutCols();
  }

  function refresh(game, tree) {
    const unlocked = game.state.unlocked;
    const activeId = game.active ? game.active.node.id : -1;
    for (const { node, el } of refs.values()) {
      let cls = 'nd';
      if (unlocked.has(node.id)) cls += ' done';
      else if (game.isQueued(node.id)) cls += ' queued';
      else if (game.phase !== 'frozen' && game.isAvailable(node)) cls += ' open';
      if (node.id === activeId) cls += ' active';
      if (el.className !== cls) el.className = cls;
    }
    for (const link of linkEls) {
      const done = unlocked.has(link.from) && unlocked.has(link.to);
      link.path.classList.toggle('done', done);
    }
    if (metaEl) metaEl.textContent = `${unlocked.size} / ${tree.nodes.length}`;
    if (hovered) showTooltip(hovered, game);
  }

  function showTooltip(node, game) {
    const colName = COL_NAMES[node.col] || node.col;
    const prereqText = node.prereqs.length
      ? node.prereqs
          .map((pid) => {
            const ref = refs.get(pid);
            return ref ? `${pid} ${ref.node.name}` : String(pid);
          })
          .join(' · ')
      : '无';

    let status = '未解锁';
    if (game) {
      if (game.isUnlocked(node.id)) status = '已迭代';
      else if (game.isQueued(node.id)) status = '已排队';
      else if (game.isAvailable(node)) status = '可迭代';
      else status = '前置未满足';
    }

    tooltip.innerHTML = `
      <span class="tt-name">${node.id} ${escapeHtml(node.name)}</span>
      <span class="tt-row">列 <em>${colName}</em>　强度 <em>${node.tier}</em></span>
      <span class="tt-row">前置 <em>${escapeHtml(prereqText)}</em></span>
      <span class="tt-row">状态 <em>${status}</em></span>
    `;
    tooltip.hidden = false;
    requestAnimationFrame(() => {
      tooltip.dataset.show = '1';
    });
  }

  function moveTooltip(event) {
    const pad = 16;
    const rect = tooltip.getBoundingClientRect();
    let x = event.clientX + pad;
    let y = event.clientY + pad;
    if (x + rect.width > window.innerWidth - 10) x = event.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 10) y = event.clientY - rect.height - pad;
    tooltip.style.left = `${Math.max(8, x)}px`;
    tooltip.style.top = `${Math.max(8, y)}px`;
  }

  function hideTooltip() {
    tooltip.dataset.show = '0';
  }

  function revealNode(id) {
    const ref = refs.get(id);
    if (!ref) return;
    ref.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  /** 正在展开的节点：底边一条 1px 细线表示进度 */
  function setProgress(id, ratio) {
    const ref = refs.get(id);
    if (!ref) return;
    ref.el.style.setProperty('--p', `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%`);
  }

  function setLayout(nodes) {
    if (!laidOut) build(nodes);
    else relayout(nodes);
  }

  window.addEventListener('resize', () => {
    if (laidOut) relayout([...refs.values()].map((r) => r.node));
  });

  return { build, refresh, revealNode, setLayout, setProgress, isLaidOut: () => laidOut };
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
