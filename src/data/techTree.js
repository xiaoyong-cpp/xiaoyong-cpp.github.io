/**
 * 科技树唯一数据源：Markdown 表格式文本。
 * 运行时解析为有向无环图，并做完整性校验。
 *
 * 格式：ID | 名称 | 列 | 前置(逗号分隔) | 时长档 | 效果(参数:增量, ...) | 社会等级
 */

export const TECH_TREE_MARKDOWN = `
| ID | 名称 | 列 | 前置 | 时长档 | 效果 | 社会等级 |
|---|---|---|---|---|---|---|
| 1 | 使用工具 | E |  | S | 可利用:+0.5%, 总能量:-0.2% |  |
| 2 | 社会行为 | S | 1 | S | 矛盾:-5, 转化:+0.02 | I |
| 3 | 高级工具 | E | 2 | S | 可利用:+0.5%, 温度:+10mK, 总能量:-0.3% |  |
| 4 | 国家与团体 | S | 3 | S | 矛盾:-10, 转化:+0.03 | II |
| 5 | 职业 | E | 3 | S | 可利用:+0.1%, 温度:+10mK, 总能量:-0.2% |  |
| 6 | 统治与被统治 | S | 4 | M | 温度:+50mK, 可利用:+0.25%, 矛盾:-10 | III |
| 7 | 初期自动化（农场、田地等） | H | 5,6 | M | 温度:+100mK, 可利用:+0.5%, 总能量:-0.2% |  |
| 8 | 解释学（理解与解释世界，神学或科学出现） | S | 7 | M | 仅作为节点限制，无改动 |  |
| 9 | 交通 | E | 4 | M | 矛盾:-10 |  |
| 10 | 文字与记录 | S | 8 | S | 矛盾:-5, 转化:+0.01 |  |
| 11 | 灌溉与水利 | V | 9 | S | 海平面:+1m, 可利用:+0.2%, 总能量:-0.2% |  |
| 12 | 早期冶炼 | E | 9 | S | 可利用:+0.3%, 温度:+20mK, 总能量:-0.3% |  |
| 13 | 城邦与法律 | S | 10,11 | M | 矛盾:-15, 转化:+0.03 | II |
| 14 | 轮子与道路 | E | 9,12 | M | 可利用:+0.2%, 总能量:-0.2% |  |
| 15 | 作物驯化 | V | 11 | M | 海平面:-1m, 可利用:+0.3%, 总能量:-0.3% |  |
| 16 | 手工业分工 | E | 12,13 | M | 可利用:+0.4%, 温度:+30mK, 总能量:-0.4%, 矛盾:+3 |  |
| 17 | 哲学与伦理 | S | 10 | M | 矛盾:-10, 转化:+0.02 |  |
| 18 | 天文观测 | V | 8 | M | 温度:-20mK, 总能量:-0.3% |  |
| 19 | 货币与贸易 | S | 13,14 | M | 矛盾:-8, 可利用:+0.2%, 转化:+0.02 |  |
| 20 | 大型水利工程 | V | 11,15 | M | 海平面:-3m, 可利用:+0.4%, 总能量:-0.6% |  |
| 21 | 机械钟与精密制造 | E | 14,17 | M | 可利用:+0.5%, 温度:+40mK, 总能量:-0.5% |  |
| 22 | 印刷术 | S | 10,17 | M | 矛盾:-12, 转化:+0.03 |  |
| 23 | 科学方法 | S | 18,22 | L | 矛盾:-10, 转化:+0.04 |  |
| 24 | 蒸汽动力 | E | 21,23 | L | 可利用:+0.8%, 温度:+300mK, 总能量:-1.0% |  |
| 25 | 化石能源开采 | E | 12,24 | L | 可利用:+0.6%, 温度:+500mK, 总能量:-1.2% |  |
| 26 | 铁路与电报 | E | 14,24 | L | 可利用:+0.3%, 温度:+100mK, 总能量:-0.5%, 矛盾:-5 |  |
| 27 | 公共卫生 | V | 15,20 | L | 海平面:-2m, 矛盾:-10, 总能量:-0.4% |  |
| 28 | 大规模城市化 | S | 19,26 | L | 矛盾:+8, 可利用:+0.3%, 温度:+150mK |  |
| 29 | 电力系统 | E | 24,25 | L | 可利用:+1.0%, 温度:+400mK, 总能量:-1.5% |  |
| 30 | 内燃机 | E | 24,25 | L | 可利用:+0.8%, 温度:+600mK, 总能量:-1.2% |  |
| 31 | 现代医学 | V | 23,27 | L | 海平面:-1m, 矛盾:-15, 总能量:-0.5% |  |
| 32 | 航空 | E | 26,30 | L | 可利用:+0.5%, 温度:+200mK, 总能量:-0.8% |  |
| 33 | 化肥与绿色革命 | V | 23,27 | L | 海平面:+2m, 可利用:+0.6%, 温度:+200mK, 总能量:-0.6% |  |
| 34 | 计算机 | E | 29,32 | L | 可利用:+1.2%, 温度:+300mK, 总能量:-1.8% |  |
| 35 | 信息网络 | S | 34 | L | 矛盾:-10, 转化:+0.05 |  |
| 36 | 核裂变 | E | 29,34 | L | 可利用:+1.5%, 温度:+800mK, 总能量:-2.0% |  |
| 37 | 气候监测 | V | 33,34 | L | 温度:-300mK, 总能量:-0.8% |  |
| 38 | 全球化治理 | S | 35 | L | 矛盾:-20, 转化:+0.06 | III |
| 39 | 基因工程 | V | 31,35 | L | 海平面:-2m, 可利用:+0.4%, 总能量:-1.0% |  |
| 40 | 可再生能源 | V | 29,37 | L | 温度:-400mK, 可利用:+0.8%, 总能量:-1.2% |  |
| 41 | 人工智能 | H | 34,35 | XL | 可利用:+1.5%, 温度:+600mK, 总能量:-2.0%, 矛盾:+10 |  |
| 42 | 碳捕集与地球工程 | V | 37,40 | L | 温度:-600mK, 海平面:-2m, 总能量:-2.0% |  |
| 43 | 受控核聚变 | E | 36,40 | XL | 可利用:+2.0%, 温度:+1000mK, 总能量:-3.0% |  |
| 44 | 行星级能源网 | H | 41,43 | XL | 可利用:+2.5%, 温度:+1500mK, 总能量:-3.5%, 矛盾:+12 |  |
| 45 | 轨道工业 | E | 32,43 | XL | 可利用:+1.2%, 温度:+500mK, 总能量:-2.5% |  |
| 46 | 近地殖民 | H | 41,45 | XL | 可利用:+1.0%, 温度:+800mK, 总能量:-2.8%, 矛盾:+8 |  |
| 47 | 生态闭环 | V | 39,42 | L | 海平面:-3m, 矛盾:-10, 总能量:-1.5% |  |
| 48 | 社会算法治理 | S | 38,41 | XL | 矛盾:-30, 转化:+0.08 | III |
| 49 | 小行星采矿 | E | 45,46 | XL | 可利用:+1.8%, 温度:+600mK, 总能量:-3.0% |  |
| 50 | 大气改造 | V | 42,46 | XL | 温度:-1000mK, 海平面:-5m, 总能量:-3.5% |  |
| 51 | 行星级计算 | H | 44,48 | XL | 可利用:+2.0%, 温度:+1200mK, 总能量:-4.0%, 矛盾:+15 |  |
| 52 | 恒星能量采集雏形 | E | 49,51 | XL | 可利用:+3.0%, 温度:+2000mK, 总能量:-5.0% |  |
| 53 | 文明自省 | S | 48,51 | XL | 矛盾:-40, 转化:+0.10 | III |
| 54 | 恒星系文明 | H | 52,53 | XL | 可利用:+4.0%, 温度:+3000mK, 总能量:-6.0%, 矛盾:+20 |  |
`;

const COLUMNS = ['E', 'S', 'V', 'H'];
const TIERS = ['S', 'M', 'L', 'XL'];
const SOCIAL_RANKS = { I: 1, II: 2, III: 3 };

/** 效果参数别名 → 内部字段 */
const EFFECT_ALIASES = {
  '可利用': 'conversionRel',
  '转化': 'conversionAbs',
  '温度': 'temp',
  '海平面': 'sea',
  '总能量': 'total',
  '矛盾': 'stress',
};

function splitCells(line) {
  const raw = line.trim();
  const inner = raw.replace(/^\|/, '').replace(/\|$/, '');
  return inner.split('|').map((c) => c.trim());
}

function isSeparatorRow(cells) {
  return cells.every((c) => /^:?-{2,}:?$/.test(c.replace(/\s/g, '')) || c === '');
}

function parseNumber(text) {
  const cleaned = text
    .replace(/[＋+]/g, '')
    .replace(/[－—–−]/g, '-')
    .replace(/mK|MJ|GJ|m|%/g, '')
    .replace(/\s/g, '');
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

function parseEffects(cell) {
  if (!cell || /无改动|无效果|无/.test(cell)) return [];
  const parts = cell.split(/[,，;；]/).map((p) => p.trim()).filter(Boolean);
  const effects = [];
  for (const part of parts) {
    const match = part.match(/^(.+?)\s*[:：]\s*(.+)$/);
    if (!match) continue;
    const label = match[1].trim();
    const type = EFFECT_ALIASES[label];
    if (!type) continue;
    const value = parseNumber(match[2]);
    if (value === null) continue;
    effects.push({ type, label, value });
  }
  return effects;
}

/**
 * 解析 Markdown 表格式科技树。
 * @returns {{nodes: Array, byId: Object, order: Array}}
 */
export function parseTechTree(markdown) {
  const lines = markdown.split(/\r?\n/);
  const tableLines = lines.filter((l) => l.trim().startsWith('|'));
  const body = tableLines.slice(1).filter((l) => !isSeparatorRow(splitCells(l)));

  const nodes = [];
  const byId = Object.create(null);
  const errors = [];

  for (const line of body) {
    const cells = splitCells(line);
    if (cells.length < 6) continue;
    const [idRaw, name, col, prereqRaw, tier, effectRaw, socialRaw] = cells;
    const id = Number(idRaw);
    if (!Number.isInteger(id)) continue;

    const node = {
      id,
      name: name.trim(),
      col: col.trim().toUpperCase(),
      prereqs: prereqRaw
        ? prereqRaw.split(/[,，]/).map((p) => Number(p.trim())).filter(Number.isInteger)
        : [],
      tier: tier.trim().toUpperCase(),
      effects: parseEffects(effectRaw),
      social: socialRaw ? socialRaw.trim().toUpperCase() : null,
      socialRank: socialRaw ? SOCIAL_RANKS[socialRaw.trim().toUpperCase()] || 0 : 0,
      depth: 0,
      row: 0,
    };

    if (!COLUMNS.includes(node.col)) errors.push(`节点 ${id} 的列 ${node.col} 非法`);
    if (!TIERS.includes(node.tier)) errors.push(`节点 ${id} 的时长档 ${node.tier} 非法`);
    if (byId[id]) errors.push(`节点 ID ${id} 重复`);

    nodes.push(node);
    byId[id] = node;
  }

  // 前置存在性
  for (const node of nodes) {
    for (const pid of node.prereqs) {
      if (!byId[pid]) errors.push(`节点 ${node.id} 的前置 ${pid} 不存在`);
      if (pid === node.id) errors.push(`节点 ${node.id} 前置自身`);
    }
  }

  // 无环校验（DFS 三色标记）+ 深度 = 最长前驱路径 + 1
  const state = Object.create(null);
  const depthMemo = Object.create(null);
  const visit = (node, stack) => {
    if (state[node.id] === 2) return depthMemo[node.id];
    if (state[node.id] === 1) {
      errors.push(`检测到环：${stack.concat(node.id).join(' → ')}`);
      return 0;
    }
    state[node.id] = 1;
    let depth = 0;
    for (const pid of node.prereqs) {
      const parent = byId[pid];
      if (!parent) continue;
      depth = Math.max(depth, visit(parent, stack.concat(node.id)) + 1);
    }
    state[node.id] = 2;
    depthMemo[node.id] = depth;
    return depth;
  };
  for (const node of nodes) visit(node, []);

  // 列内按深度排序，得到行号
  const colRows = Object.create(null);
  for (const node of nodes) node.depth = depthMemo[node.id] || 0;
  const ordered = nodes.slice().sort((a, b) => a.depth - b.depth || a.id - b.id);
  for (const node of ordered) {
    const used = colRows[node.col] || 0;
    node.row = Math.max(used, node.depth);
    colRows[node.col] = node.row + 1;
  }

  if (errors.length) {
    console.warn('[科技树校验]', errors.join('\n'));
  }

  return { nodes, byId, errors, columns: COLUMNS };
}

export { COLUMNS, TIERS, SOCIAL_RANKS };
