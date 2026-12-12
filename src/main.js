import { TECH_TREE_MARKDOWN, parseTechTree } from './data/techTree.js';
import { Game } from './core/game.js';
import { createGlobe } from './render/globe.js';
import { createParamPanel } from './ui/paramsPanel.js';
import { createTopBar } from './ui/topBar.js';
import { createTreeView } from './ui/treeView.js';
import { createSpecimenView } from './ui/specimenView.js';
import { saveSpecimen } from './store/archive.js';
import { createAudio } from './audio/audio.js';

const tree = parseTechTree(TECH_TREE_MARKDOWN);
const game = new Game(tree);

const $ = (id) => document.getElementById(id);

const audio = createAudio();

const globe = createGlobe($('globe'));

const params = createParamPanel({
  listEl: $('paramList'),
  metaEl: $('paramMeta'),
  panelEl: $('paramPanel'),
});

const top = createTopBar({
  iterEl: $('iterLabel'),
  rankEl: $('rankLabel'),
  yearEl: $('yearValue'),
  marker: $('flowMarker'),
});

const treeView = createTreeView({
  canvas: $('treeCanvas'),
  svg: $('treeLinks'),
  scroll: $('treeScroll'),
  colsEl: $('treeCols'),
  metaEl: $('treeMeta'),
  tooltip: $('tooltip'),
  onPick: (id) => {
    const result = game.enqueue(id);
    if (result.ok) {
      audio.play(result.queued ? 'queue' : 'pick');
      treeView.refresh(game, tree);
    } else if (result.reason === 'locked') {
      audio.play('locked');
      params.flashLocked();
    }
  },
});

const specimenView = createSpecimenView({
  overlay: $('overlay'),
  sheet: $('sheet'),
  byId: tree.byId,
  onRestart: () => newRun(),
  onOpen: () => audio.play('open'),
  onClose: () => audio.play('close'),
});

let uiVersion = -1;

// ── 定格 ──────────────────────────────────────────────────
game.onFreeze = (spec) => {
  const record = saveSpecimen(spec);
  audio.play('freeze');
  audio.setMood('frozen');
  document.body.classList.add('frozen');
  top.setSpeed(0.05);
  renderFreezeCaption(record);
  specimenView.refreshCountLabel($('archiveBtn'));
  treeView.refresh(game, tree);
};

game.onIteration = (node) => {
  audio.play('iteration');
  globe.pulse();
  treeView.revealNode(node.id);
  top.setSpeed(0.58);
  uiVersion = -1;
};

function renderFreezeCaption(spec) {
  const el = $('freezeCaption');
  el.hidden = false;
  el.innerHTML = `
    <div>Iteration #${spec.id} · 存活 ${spec.years.toLocaleString('en-US')} 恒星年</div>
    <div>终局　${spec.cause}</div>
  `;
  el.onclick = () => specimenView.openSpecimen(spec);
}

// ── 新生 ──────────────────────────────────────────────────
function newRun() {
  audio.play('restart');
  audio.setMood('run');
  document.body.classList.remove('frozen');
  $('freezeCaption').hidden = true;
  game.reset();
  params.setZone(game.zone);
  top.setSpeed(0.12);
  treeView.setLayout(tree.nodes);
  treeView.refresh(game, tree);
  uiVersion = game.version;
  globe.regenerate();
  globe.pulse();
}

$('restartBtn').addEventListener('click', newRun);
$('archiveBtn').addEventListener('click', () => specimenView.openArchive());

// ── 主循环 ────────────────────────────────────────────────
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  game.update(dt);
  globe.update(dt);

  params.update(game.readView(), {
    layer: game.state.layer,
    total: tree.nodes.length,
  });
  top.update(game.state, dt);

  if (game.version !== uiVersion) {
    uiVersion = game.version;
    treeView.refresh(game, tree);
    if (game.phase === 'idle') top.setSpeed(0.12);
  }

  if (game.active) {
    treeView.setProgress(game.active.node.id, game.active.elapsed / game.active.dur);
  }

  requestAnimationFrame(frame);
}

// ── 启动 ──────────────────────────────────────────────────
const bootEl = $('boot');
const bootAt = performance.now();
const BOOT_MIN_MS = 1200;

function dismissBoot() {
  if (!bootEl) return;
  const hold = Math.max(0, BOOT_MIN_MS - (performance.now() - bootAt));
  setTimeout(() => {
    bootEl.dataset.done = '1';
    bootEl.addEventListener('transitionend', () => bootEl.remove(), { once: true });
  }, hold);
}

params.setZone(game.zone);
treeView.build(tree.nodes);
treeView.refresh(game, tree);
specimenView.refreshCountLabel($('archiveBtn'));
top.setSpeed(0.12);

// 浏览器要求先有手势才允许出声：首次点击或按键时铺开背景音乐
['pointerdown', 'keydown'].forEach((type) => {
  window.addEventListener(type, () => audio.unlock(), { once: true });
});

requestAnimationFrame(frame);
// 资源就绪：先让首帧落屏，再收掉「加载中」
requestAnimationFrame(() => requestAnimationFrame(dismissBoot));
