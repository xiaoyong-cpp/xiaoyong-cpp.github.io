import { TECH_TREE_MARKDOWN, parseTechTree } from './data/techTree.js';
import { Game } from './core/game.js';
import { createGlobe } from './render/globe.js';
import { createParamPanel } from './ui/paramsPanel.js';
import { createTopBar } from './ui/topBar.js';
import { createTreeView } from './ui/treeView.js';
import { createSpecimenView } from './ui/specimenView.js';
import { saveSpecimen } from './store/archive.js';

const tree = parseTechTree(TECH_TREE_MARKDOWN);
const game = new Game(tree);

const $ = (id) => document.getElementById(id);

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
      treeView.refresh(game, tree);
    } else if (result.reason === 'locked') {
      params.flashLocked();
    }
  },
});

const specimenView = createSpecimenView({
  overlay: $('overlay'),
  sheet: $('sheet'),
  byId: tree.byId,
  onRestart: () => newRun(),
});

let uiVersion = -1;

// ── 定格 ──────────────────────────────────────────────────
game.onFreeze = (spec) => {
  const record = saveSpecimen(spec);
  document.body.classList.add('frozen');
  top.setSpeed(0.05);
  renderFreezeCaption(record);
  specimenView.refreshCountLabel($('archiveBtn'));
  treeView.refresh(game, tree);
};

game.onIteration = (node) => {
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
params.setZone(game.zone);
treeView.build(tree.nodes);
treeView.refresh(game, tree);
specimenView.refreshCountLabel($('archiveBtn'));
top.setSpeed(0.12);

requestAnimationFrame(frame);
