import { levels, phaseInfo } from './levels.mjs';
import { cellName, evaluateBoard, pipes } from './rules.mjs';
import { buildBoard, phaseMessage, renderGoals, setText } from './view.mjs';

const get = (id) => document.getElementById(id);
const board = get('board');
const boardShell = get('board-shell');
const goalsPhase = get('goals-phase');
const phaseButtons = [...document.querySelectorAll('.phase-button')];
const tutorialCount = 2;
const stageStates = levels.map(newState);
let activeIndex = 0;
let paintBoard;

function newState(level) {
  const rotations = [...level.initialRotations];
  return { rotations, phase: 'day', moves: 0, result: evaluateBoard(level, rotations) };
}

function stageLabel(index) {
  return index < tutorialCount ? `튜토리얼 ${index + 1}` : `문제 ${index - tutorialCount + 1}`;
}

const stageButtons = levels.map((level, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'level-button';
  button.textContent = index < tutorialCount ? index + 1 : index - tutorialCount + 1;
  button.title = level.name;
  button.addEventListener('click', () => selectStage(index));
  get(index < tutorialCount ? 'tutorial-buttons' : 'puzzle-buttons').append(button);
  return button;
});

function render() {
  const level = levels[activeIndex];
  const state = stageStates[activeIndex];
  const { phase } = state;
  const activeResult = state.result[phase];

  for (const [index, button] of stageButtons.entries()) {
    const completed = stageStates[index].result.passed;
    button.classList.toggle('done', completed);
    button.setAttribute('aria-current', index === activeIndex ? 'step' : 'false');
    button.setAttribute('aria-label', `${stageLabel(index)} ${levels[index].name}${completed ? ', 완료' : ''}`);
  }
  for (const button of phaseButtons) {
    const { phase: buttonPhase } = button.dataset;
    const result = state.result[buttonPhase];
    button.setAttribute('aria-pressed', String(buttonPhase === phase));
    button.dataset.result = result.passed ? 'pass' : result.leaking.length ? 'fault' : 'open';
    setText(button.querySelector('.phase-result'), result.passed ? '통과' : result.leaking.length ? '금지 점등' : '미연결');
  }

  boardShell.dataset.phase = phase;
  paintBoard(state.rotations, phase, activeResult, state.result.sharedTiles);
  const { sharedTiles } = state.result;
  const conflicts = [...sharedTiles].slice(0, 4).map((index) => cellName(index, level.size));
  const additional = sharedTiles.size > 4 ? ` 외 ${sharedTiles.size - 4}칸` : '';
  get('separation-status').dataset.shared = String(sharedTiles.size > 0);
  setText(get('separation-result'), sharedTiles.size ? `${conflicts.join(', ')}${additional} 공유` : '겹침 없음');
  goalsPhase.dataset.phase = phase;
  setText(goalsPhase, `${phaseInfo[phase].icon} ${phaseInfo[phase].title}`);
  renderGoals(get('goals'), level, phase, activeResult);
  get('phase-message').dataset.fault = String(activeResult.leaking.length > 0);
  setText(get('phase-message'), phaseMessage(level, phase, activeResult));
  setText(get('moves'), String(state.moves));

  const passed = state.result.passed;
  get('clear-actions').hidden = !passed;
  setText(get('clear-text'), passed ? '✓ 두 시간대 통과 · 경로 분리' : '');
  get('next').hidden = activeIndex === levels.length - 1;
}

function selectStage(index) {
  const level = levels[index];
  activeIndex = index;
  setText(get('room-index'), stageLabel(index));
  setText(get('room-name'), level.name);
  setText(get('room-note'), level.note);
  setText(get('board-size'), `${level.size} × ${level.size}`);
  paintBoard = buildBoard(board, level, rotateTile);
  render();
}

function rotateTile(index) {
  const level = levels[activeIndex];
  const state = stageStates[activeIndex];
  state.rotations[index] = (state.rotations[index] + 1) % pipes[level.tiles[index].kind].period;
  state.moves++;
  state.result = evaluateBoard(level, state.rotations);
  render();
}

for (const button of phaseButtons) {
  button.addEventListener('click', () => {
    stageStates[activeIndex].phase = button.dataset.phase;
    render();
  });
}

get('reset').addEventListener('click', () => {
  stageStates[activeIndex] = newState(levels[activeIndex]);
  render();
});

get('next').addEventListener('click', () => {
  if (activeIndex + 1 < levels.length && stageStates[activeIndex].result.passed) {
    selectStage(activeIndex + 1);
    phaseButtons[0].focus();
  }
});

selectStage(0);
