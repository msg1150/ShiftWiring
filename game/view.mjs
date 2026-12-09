import { phaseInfo } from './levels.mjs';
import { cellName, directions, neighbor, pipeMask, pipes } from './rules.mjs';

function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label) node.textContent = label;
  return node;
}

export function setText(node, label) {
  if (node.textContent !== label) node.textContent = label;
}

const arrowDirections = { ArrowUp: 'N', ArrowRight: 'E', ArrowDown: 'S', ArrowLeft: 'W' };

export function buildBoard(board, level, rotate) {
  board.replaceChildren();
  board.style.setProperty('--size', level.size);
  const tiles = level.tiles.map((tile, index) => {
    const button = element('button', 'tile');
    button.type = 'button';
    button.style.gridRow = Math.floor(index / level.size) + 2;
    button.style.gridColumn = index % level.size + 2;
    button.dataset.cell = cellName(index, level.size);
    const segments = Object.keys(directions).map((side) => {
      const segment = element('span', 'segment');
      segment.dataset.side = side;
      segment.setAttribute('aria-hidden', 'true');
      button.append(segment);
      return segment;
    });
    const hub = element('span', 'hub');
    hub.setAttribute('aria-hidden', 'true');
    const conflictMark = element('span', 'conflict-mark', '×');
    conflictMark.setAttribute('aria-hidden', 'true');
    button.append(hub, conflictMark);
    if (tile.gate) {
      const badge = element('span', 'gate-badge', phaseInfo[tile.gate].icon);
      badge.dataset.gate = tile.gate;
      badge.setAttribute('aria-hidden', 'true');
      button.append(badge);
    }
    button.addEventListener('click', () => rotate(index));
    button.addEventListener('keydown', (event) => {
      const side = arrowDirections[event.key];
      if (!side) return;
      event.preventDefault();
      const next = neighbor(index, level.size, directions[side]);
      if (next >= 0) tiles[next].button.focus();
    });
    board.append(button);
    return { button, segments, hub, conflictMark };
  });

  const terminals = level.ports.map((port) => {
    const node = element('span', 'terminal');
    node.dataset.side = port.side;
    node.dataset.device = port.id;
    node.style.gridRow = { N: 1, S: level.size + 2 }[port.side] ?? port.row + 2;
    node.style.gridColumn = { W: 1, E: level.size + 2 }[port.side] ?? port.col + 2;
    const disk = element('span', 'terminal-disk', port.symbol);
    disk.setAttribute('aria-hidden', 'true');
    node.append(disk);
    board.append(node);
    return node;
  });

  // 타일 DOM을 유지해서 회전과 시간대 전환 뒤에도 키보드 포커스가 그대로 남는다.
  return (rotations, phase, result, sharedTiles) => {
    for (const [index, tile] of level.tiles.entries()) {
      const { button, segments, hub, conflictMark } = tiles[index];
      const mask = pipeMask(tile.kind, rotations[index]);
      const blocked = Boolean(tile.gate && tile.gate !== phase);
      const live = result.poweredTiles.has(index);
      const leak = result.leakMasks[index];
      const openings = [];
      for (const segment of segments) {
        const direction = directions[segment.dataset.side];
        const open = Boolean(mask & direction.bit);
        segment.hidden = !open;
        segment.classList.toggle('leak', Boolean(leak & direction.bit));
        if (open) openings.push(direction.label);
      }
      hub.classList.toggle('leak', Boolean(leak));
      button.classList.toggle('live', live);
      button.classList.toggle('blocked', blocked);
      const shared = sharedTiles.has(index);
      button.classList.toggle('shared', shared);
      conflictMark.hidden = !shared;
      const attributes = [cellName(index, level.size), pipes[tile.kind].label, openings.join('·') + ' 방향'];
      if (tile.gate) attributes.push(`${phaseInfo[tile.gate].title} 차단기 ${blocked ? '닫힘' : '열림'}`);
      if (live) attributes.push(leak ? '금지 장치 연결 경로' : '전류 흐름');
      if (shared) attributes.push('낮과 밤이 공유하는 칸');
      button.setAttribute('aria-label', attributes.join(', '));
    }

    for (const [index, port] of level.ports.entries()) {
      const node = terminals[index];
      const powered = result.poweredPorts.has(port.id);
      const sourceActive = port.source === phase;
      const leak = result.leaking.includes(port.id) || result.leakSources.has(port.id);
      const state = port.source
        ? sourceActive ? powered ? '공급 중' : '배선과 연결 안 됨' : '비활성'
        : powered ? '켜짐' : '꺼짐';
      node.classList.toggle('source', Boolean(port.source));
      node.classList.toggle('source-active', sourceActive);
      node.classList.toggle('live', powered);
      node.classList.toggle('leak', leak);
      node.setAttribute('aria-label', `${port.name}, ${state}`);
      node.setAttribute('role', 'img');
      node.title = `${port.name} · ${state}`;
    }
  };
}

function deviceList(level, ids, result, required) {
  const group = element('section', 'goal-group');
  group.append(element('h3', 'goal-label', required ? '켜야 할 장치' : '꺼야 할 장치'));
  const list = element('ul', 'device-list');
  for (const id of ids) {
    const port = level.ports.find((item) => item.id === id);
    const powered = result.poweredPorts.has(id);
    const item = element('li', 'device-row');
    const symbol = element('span', 'device-mark', port.symbol);
    symbol.setAttribute('aria-hidden', 'true');
    const state = element('span', 'device-state', powered ? '켜짐' : '꺼짐');
    state.classList.toggle('matched', powered === required);
    state.classList.toggle('fault', powered && !required);
    item.append(symbol, element('span', 'device-name', port.name), state);
    list.append(item);
  }
  group.append(list);
  return group;
}

export function renderGoals(node, level, phase, result) {
  const { required, forbidden } = level[phase];
  node.replaceChildren(deviceList(level, required, result, true), deviceList(level, forbidden, result, false));
}

export function phaseMessage(level, phase, result) {
  if (result.leaking.length) {
    const names = level.ports.filter((port) => result.leaking.includes(port.id)).map((port) => port.name).join(', ');
    return `${phaseInfo[phase].title} 전기가 ${names}에 닿았습니다. 붉은 경로를 확인하세요.`;
  }
  if (result.passed) return `${phaseInfo[phase].title}의 장치 조건을 만족했습니다.`;
  const names = level.ports.filter((port) => result.missing.includes(port.id)).map((port) => port.name).join(', ');
  return `전기가 ${names}에 아직 닿지 않았습니다.`;
}
