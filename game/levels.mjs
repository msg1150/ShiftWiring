import { levelData } from './level-data.mjs';
import { directions, neighbor, phases, pipes } from './rules.mjs';

export const phaseInfo = {
  day: { title: '낮', icon: '☀' },
  night: { title: '밤', icon: '☾' },
};

const devices = {
  dayPower: { name: '낮 전원', symbol: phaseInfo.day.icon, source: 'day' },
  nightPower: { name: '밤 전원', symbol: phaseInfo.night.icon, source: 'night' },
  control: { name: '관제실', symbol: '관' },
  rescue: { name: '구조등', symbol: '구' },
  vent: { name: '환기기', symbol: '환' },
  relay: { name: '전송기', symbol: '전' },
  alarm: { name: '경보선', symbol: '경' },
  spare: { name: '예비선', symbol: '예' },
};

function loadLevel(entry) {
  const size = entry.grid.length;
  const rows = entry.grid.map((row) => row.trim().split(/\s+/));
  function requireValid(check, message) {
    if (!check) throw new Error(`${entry.id}: ${message}`);
  }
  requireValid([4, 5].includes(size) && rows.every((row) => row.length === size), '4×4 또는 5×5 격자가 필요합니다.');
  const tiles = rows.flat().map((token) => {
    const match = /^([ILT])([0-3])([DN])?$/.exec(token);
    requireValid(match && Number(match[2]) < pipes[match[1]].period, `잘못된 타일 코드 ${token}`);
    const [, kind, turns, gate] = match;
    return { kind, turns: Number(turns), gate: gate && (gate === 'D' ? 'day' : 'night') };
  });

  const usedEdges = new Set();
  const usedPorts = new Set();
  const ports = entry.ports.map(([id, cell, side]) => {
    const col = cell.charCodeAt(0) - 65;
    const row = Number(cell.slice(1)) - 1;
    const index = row * size + col;
    const position = `${cell}:${side}`;
    requireValid(/^[A-E][1-5]$/.test(cell) && row < size && col < size &&
      directions[side] && neighbor(index, size, directions[side]) === -1, `장치 위치가 보드 밖과 닿아야 합니다. ${position}`);
    requireValid(Object.hasOwn(devices, id) && !usedPorts.has(id) && !usedEdges.has(position),
      `등록되지 않았거나 중복된 장치 ${id} ${position}`);
    usedPorts.add(id);
    usedEdges.add(position);
    return { ...devices[id], id, index, row, col, side };
  });

  for (const phase of phases) {
    const { required, forbidden } = entry[phase];
    const goals = [...required, ...forbidden];
    requireValid(ports.some((port) => port.source === phase), `${phase} 전원이 필요합니다.`);
    requireValid(required.length && forbidden.length && new Set(goals).size === goals.length &&
      goals.every((id) => ports.some((port) => port.id === id && !port.source)), `${phase}의 필수·금지 장치를 확인하세요.`);
  }

  return {
    id: entry.id, name: entry.name, note: entry.note,
    day: entry.day, night: entry.night, size, tiles, ports,
    initialRotations: tiles.map((tile) => tile.turns),
  };
}

export const levels = levelData.map(loadLevel);
