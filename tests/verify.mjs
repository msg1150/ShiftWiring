import assert from 'node:assert/strict';
import { levels } from '../game/levels.mjs';
import { evaluate, evaluateBoard, phases, pipeMask } from '../game/rules.mjs';
import { solutions } from './solutions.mjs';

assert.equal(levels.length, 8);
assert.equal(new Set(levels.map((level) => level.id)).size, 8);
assert(levels.slice(0, 2).every((level) => level.size === 4));
assert(levels.slice(2).some((level) => level.size === 5));
assert.deepEqual(Object.keys(solutions), levels.map((level) => level.id));

for (const level of levels) {
  const rotations = solutions[level.id].flatMap((row) => [...row].map(Number));
  assert.equal(rotations.length, level.size ** 2, level.id);
  assert(!evaluateBoard(level, level.initialRotations).passed, `${level.name}: 처음부터 완료 상태입니다.`);
  const solved = evaluateBoard(level, rotations);
  for (const phase of phases) {
    const result = solved[phase];
    assert(result.passed, `${level.name} ${phase}: 미연결 ${result.missing}, 금지 점등 ${result.leaking}`);
    assert(result.leakMasks.every((mask) => mask === 0), level.name);
  }
  assert.deepEqual([...solved.sharedTiles], [], `${level.name}: 경로가 겹칩니다.`);
  assert(solved.passed, level.name);
  console.log(`PASS  ${level.name} (${level.size}×${level.size})`);
}

// 갈림점은 장치 조건을 둘 다 맞추지만, 서로 반대쪽으로부터 같은 칸에 전원을 보낸다.
const junction = levels[1];
const withConflict = evaluateBoard(junction, junction.initialRotations);
assert(withConflict.day.passed && withConflict.night.passed);
assert.deepEqual([...withConflict.sharedTiles], [9]);
assert(!withConflict.passed);

// 동일한 선분을 역방향으로 지나며, 양쪽 차단기가 서로의 목표까지 전류가 가는 것을 막는다.
const reverse = {
  size: 5,
  tiles: Array.from({ length: 25 }, () => ({ kind: 'I' })),
  ports: [
    { id: 'dayPower', source: 'day', index: 10, side: 'W' },
    { id: 'nightPower', source: 'night', index: 14, side: 'E' },
    { id: 'control', index: 0, side: 'N' },
    { id: 'rescue', index: 24, side: 'S' },
  ],
  day: { required: ['control'], forbidden: ['rescue'] },
  night: { required: ['rescue'], forbidden: ['control'] },
};
reverse.tiles[10] = { kind: 'T', gate: 'day' };
reverse.tiles[14] = { kind: 'T', gate: 'night' };
const reverseRotations = Array(25).fill(0);
reverseRotations.fill(1, 11, 14);
reverseRotations[14] = 2;
const counterflow = evaluateBoard(reverse, reverseRotations);
assert(counterflow.day.passed && counterflow.night.passed);
assert.deepEqual([...counterflow.sharedTiles], [11, 12, 13]);
assert(!counterflow.passed);

const switches = levels[2];
const switchedRotations = solutions[switches.id].flatMap((row) => [...row].map(Number));
const day = evaluate(switches, switchedRotations, 'day');
const night = evaluate(switches, switchedRotations, 'night');
assert(day.poweredTiles.has(5) && !night.poweredTiles.has(5), '낮 차단기');
assert(!day.poweredTiles.has(10) && night.poweredTiles.has(10), '밤 차단기');
switchedRotations[11] = 2;
const leaking = evaluateBoard(switches, switchedRotations);
assert(leaking.day.passed && !leaking.night.passed && !leaking.passed);
assert.deepEqual(leaking.night.leaking, ['alarm']);
assert(leaking.night.leakSources.has('nightPower'));
assert.equal(leaking.night.leakMasks[11], 12);

const last = levels.at(-1);
const lastRotations = solutions[last.id].flatMap((row) => [...row].map(Number));
lastRotations[12] = 1;
const sharedJunction = evaluateBoard(last, lastRotations);
assert(sharedJunction.day.passed && sharedJunction.night.passed && !sharedJunction.passed);
assert.deepEqual([...sharedJunction.sharedTiles], [12]);

// 양쪽 면이 맞지 않으면 끊어진다. 한 시간대만 켜지는 막힌 가지는 공유에 포함되지 않는다.
const first = levels[0];
assert(evaluate(first, first.initialRotations, 'day').poweredTiles.has(4));
assert(!evaluate(first, first.initialRotations, 'day').poweredTiles.has(5));
const junctionSolved = solutions[junction.id].flatMap((row) => [...row].map(Number));
const clearedJunction = evaluateBoard(junction, junctionSolved);
assert(clearedJunction.passed && clearedJunction.night.poweredTiles.has(9));
assert(!clearedJunction.day.poweredTiles.has(9) && clearedJunction.sharedTiles.size === 0);
assert.deepEqual([0, 1].map((turns) => pipeMask('I', turns)), [5, 10]);
assert.deepEqual([0, 1, 2, 3].map((turns) => pipeMask('L', turns)), [3, 6, 12, 9]);
assert.deepEqual([0, 1, 2, 3].map((turns) => pipeMask('T', turns)), [11, 7, 14, 13]);
console.log('PASS  장치 조건 통과/공유로 실패, 역방향 선분, 금지 경로, 차단기, 맞닿은 면, 막힌 가지, 90도 회전');
