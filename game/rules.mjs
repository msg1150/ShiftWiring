export const phases = ['day', 'night'];

export const directions = {
  N: { bit: 1, opposite: 'S', row: -1, col: 0, label: '위' },
  E: { bit: 2, opposite: 'W', row: 0, col: 1, label: '오른쪽' },
  S: { bit: 4, opposite: 'N', row: 1, col: 0, label: '아래' },
  W: { bit: 8, opposite: 'E', row: 0, col: -1, label: '왼쪽' },
};

export const pipes = {
  I: { mask: 5, period: 2, label: '직선' },
  L: { mask: 3, period: 4, label: 'ㄱ자' },
  T: { mask: 11, period: 4, label: 'T자' },
};

export function pipeMask(kind, turns) {
  const { mask } = pipes[kind];
  return ((mask << turns) | (mask >> (4 - turns))) & 15;
}

export function cellName(index, size) {
  return String.fromCharCode(65 + index % size) + (Math.floor(index / size) + 1);
}

export function neighbor(index, size, direction) {
  const row = Math.floor(index / size) + direction.row;
  const col = index % size + direction.col;
  return row >= 0 && row < size && col >= 0 && col < size ? row * size + col : -1;
}

export function evaluate(level, rotations, phase) {
  const masks = level.tiles.map((tile, index) => {
    // 닫힌 차단기는 방향을 보존하지만 어느 쪽에서도 전기가 들어갈 수 없다.
    return tile.gate && tile.gate !== phase ? 0 : pipeMask(tile.kind, rotations[index]);
  });
  const parents = Array(masks.length).fill(null);
  const queue = [];
  const poweredPorts = new Set();
  const connected = (port) => masks[port.index] & directions[port.side].bit;

  for (const port of level.ports) {
    if (port.source !== phase || !connected(port)) continue;
    poweredPorts.add(port.id);
    if (parents[port.index]) continue;
    parents[port.index] = { index: -1, side: port.side };
    queue.push(port.index);
  }

  // 전원부터 연결된 칸을 방문한다. 이웃 타일의 맞닿는 두 면이 모두 열려야 한다.
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor];
    for (const direction of Object.values(directions)) {
      if (!(masks[index] & direction.bit)) continue;
      const next = neighbor(index, level.size, direction);
      if (next < 0 || parents[next] || !(masks[next] & directions[direction.opposite].bit)) continue;
      parents[next] = { index, side: direction.opposite };
      queue.push(next);
    }
  }

  for (const port of level.ports) {
    if (!port.source && parents[port.index] && connected(port)) poweredPorts.add(port.id);
  }
  const { required, forbidden } = level[phase];
  const missing = required.filter((id) => !poweredPorts.has(id));
  const leaking = forbidden.filter((id) => poweredPorts.has(id));
  const leakMasks = Array(masks.length).fill(0);
  const leakSources = new Set();

  // 금지 장치까지 전기가 흐른 경로를 전원 방향으로 되짚어 표시한다.
  for (const id of leaking) {
    const port = level.ports.find((item) => item.id === id);
    let index = port.index;
    leakMasks[index] |= directions[port.side].bit;
    for (;;) {
      const parent = parents[index];
      const direction = directions[parent.side];
      leakMasks[index] |= direction.bit;
      if (parent.index < 0) {
        const source = level.ports.find((item) =>
          item.source === phase && item.index === index && item.side === parent.side);
        leakSources.add(source.id);
        break;
      }
      index = parent.index;
      leakMasks[index] |= directions[direction.opposite].bit;
    }
  }

  return {
    passed: missing.length === 0 && leaking.length === 0,
    poweredPorts, poweredTiles: new Set(queue), missing, leaking, leakMasks, leakSources,
  };
}

export function evaluateBoard(level, rotations) {
  const day = evaluate(level, rotations, 'day');
  const night = evaluate(level, rotations, 'night');
  // 한 타일의 파이프는 하나의 전도체다. 진입 방향이나 막다른 가지 여부와 무관하게 센다.
  const sharedTiles = new Set([...level.tiles.keys()].filter((index) =>
    day.poweredTiles.has(index) && night.poweredTiles.has(index)));
  return { day, night, sharedTiles, passed: day.passed && night.passed && sharedTiles.size === 0 };
}
