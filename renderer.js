// ===== 配置 =====
const CONFIG = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60,
  longBreakInterval: 4,
};

// ===== 状态 =====
let state = {
  mode: 'focus',
  timeLeft: CONFIG.focus,
  totalTime: CONFIG.focus,
  isRunning: false,
  timerId: null,
  pomodorosCompleted: 0,
  currentCycle: 0,
};

// ===== DOM 引用 =====
const $ = (id) => document.getElementById(id);
const minutesEl = $('minutes');
const secondsEl = $('seconds');
const startBtn = $('startBtn');
const resetBtn = $('resetBtn');
const modeTabs = document.querySelector('.mode-tabs');
const modeTabBtns = document.querySelectorAll('.mode-tab');
const timerWrapper = document.querySelector('.timer-wrapper');
const ringProgress = document.querySelector('.ring-progress');
const pomodoroDone = $('pomodoroDone');
const pomodoroTarget = $('pomodoroTarget');
const taskInput = $('taskInput');
const addTaskBtn = $('addTaskBtn');
const taskList = $('taskList');
const notifSound = $('notificationSound');

const CIRCUMFERENCE = 2 * Math.PI * 130;

// ===== 计时器 =====
function getConfigTime(mode) {
  switch (mode) {
    case 'focus': return CONFIG.focus;
    case 'shortBreak': return CONFIG.shortBreak;
    case 'longBreak': return CONFIG.longBreak;
    default: return CONFIG.focus;
  }
}

function updateDisplay() {
  const m = Math.floor(state.timeLeft / 60);
  const s = state.timeLeft % 60;
  minutesEl.textContent = String(m).padStart(2, '0');
  secondsEl.textContent = String(s).padStart(2, '0');

  const progress = state.totalTime > 0
    ? 1 - state.timeLeft / state.totalTime
    : 0;
  ringProgress.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);
}

function switchMode(mode) {
  if (state.isRunning) {
    stopTimer();
  }
  state.mode = mode;
  state.totalTime = getConfigTime(mode);
  state.timeLeft = state.totalTime;
  startBtn.textContent = '开始';
  state.isRunning = false;
  clearTimer();

  modeTabBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  modeTabs.dataset.mode = mode;
  timerWrapper.className = 'timer-wrapper' + (mode !== 'focus' ? ` ${mode}` : '');

  // 根据模式更新主按钮颜色
  const primaryBtn = document.querySelector('.btn-primary');
  if (mode === 'focus') {
    primaryBtn.style.background = '';
  } else if (mode === 'shortBreak') {
    primaryBtn.style.background = '';
  } else if (mode === 'longBreak') {
    primaryBtn.style.background = '';
  }

  updateDisplay();
  ringProgress.style.transition = 'none';
  requestAnimationFrame(() => {
    ringProgress.style.transition = '';
  });
}

function startTimer() {
  if (state.isRunning) return;
  state.isRunning = true;
  startBtn.textContent = '暂停';
  state.timerId = setInterval(tick, 1000);
}

function pauseTimer() {
  state.isRunning = false;
  startBtn.textContent = '继续';
  clearInterval(state.timerId);
  state.timerId = null;
}

function stopTimer() {
  state.isRunning = false;
  startBtn.textContent = '开始';
  clearInterval(state.timerId);
  state.timerId = null;
}

function clearTimer() {
  clearInterval(state.timerId);
  state.timerId = null;
}

function tick() {
  if (state.timeLeft <= 0) {
    onTimerComplete();
    return;
  }
  state.timeLeft--;
  updateDisplay();
}

function onTimerComplete() {
  stopTimer();
  playNotification();

  if (state.mode === 'focus') {
    state.pomodorosCompleted++;
    state.currentCycle++;
    pomodoroDone.textContent = state.pomodorosCompleted;
    savePomodoroCount();

    const text = `已完成 ${state.pomodorosCompleted} 个番茄！`;
    sendNotification('专注结束', text);

    const nextMode = (state.currentCycle % CONFIG.longBreakInterval === 0)
      ? 'longBreak'
      : 'shortBreak';
    switchMode(nextMode);
    startTimer();
  } else {
    sendNotification('休息结束', '该开始新的专注了！');
    switchMode('focus');
  }
}

// ===== 通知 =====
function sendNotification(title, body) {
  if (window.electronAPI) {
    window.electronAPI.sendNotification(title, body);
  }
  // 回退：浏览器 Notification
  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(title, { body });
  } else if ('Notification' in window && Notification.permission !== 'denied') {
    Notification.requestPermission().then((perm) => {
      if (perm === 'granted') new Notification(title, { body });
    });
  }
}

function playNotification() {
  // 使用 Web Audio API 生成提示音（无需外部文件）
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const playTone = (freq, duration, startTime) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + duration);
    };
    playTone(880, 0.15, ctx.currentTime);
    playTone(1100, 0.15, ctx.currentTime + 0.2);
    playTone(1320, 0.3, ctx.currentTime + 0.4);
  } catch (_) {
    // 静默失败，通知仍可用
  }
}

// ===== 任务列表 =====
function loadTasks() {
  try {
    return JSON.parse(localStorage.getItem('pomodoro_tasks') || '[]');
  } catch { return []; }
}

function saveTasks(tasks) {
  localStorage.setItem('pomodoro_tasks', JSON.stringify(tasks));
}

function renderTasks() {
  const tasks = loadTasks();
  taskList.innerHTML = '';
  tasks.forEach((task, index) => {
    const li = document.createElement('li');
    li.className = 'task-item';

    const check = document.createElement('span');
    check.className = 'task-check' + (task.done ? ' done' : '');
    check.addEventListener('click', () => toggleTask(index));

    const text = document.createElement('span');
    text.className = 'task-text' + (task.done ? ' done' : '');
    text.textContent = task.text;

    const del = document.createElement('button');
    del.className = 'task-delete';
    del.textContent = '✕';
    del.addEventListener('click', () => deleteTask(index));

    li.appendChild(check);
    li.appendChild(text);
    li.appendChild(del);
    taskList.appendChild(li);
  });
}

function addTask() {
  const text = taskInput.value.trim();
  if (!text) return;
  const tasks = loadTasks();
  tasks.push({ text, done: false });
  saveTasks(tasks);
  taskInput.value = '';
  renderTasks();
}

function toggleTask(index) {
  const tasks = loadTasks();
  tasks[index].done = !tasks[index].done;
  saveTasks(tasks);
  renderTasks();
}

function deleteTask(index) {
  const tasks = loadTasks();
  tasks.splice(index, 1);
  saveTasks(tasks);
  renderTasks();
}

// ===== 持久化番茄计数 =====
function loadPomodoroCount() {
  try {
    const saved = localStorage.getItem('pomodoro_count');
    if (saved) {
      const { count, date } = JSON.parse(saved);
      const today = new Date().toISOString().slice(0, 10);
      if (date === today) {
        state.pomodorosCompleted = count;
        pomodoroDone.textContent = count;
      }
    }
  } catch { /* ignore */ }
}

function savePomodoroCount() {
  const today = new Date().toISOString().slice(0, 10);
  localStorage.setItem('pomodoro_count', JSON.stringify({
    count: state.pomodorosCompleted,
    date: today,
  }));
}

// ===== 事件绑定 =====
startBtn.addEventListener('click', () => {
  if (state.timeLeft <= 0) {
    switchMode(state.mode);
  }
  if (state.isRunning) {
    pauseTimer();
  } else {
    startTimer();
  }
});

resetBtn.addEventListener('click', () => {
  switchMode(state.mode);
});

modeTabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    switchMode(btn.dataset.mode);
  });
});

addTaskBtn.addEventListener('click', addTask);
taskInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addTask();
});

// ===== 键盘快捷键 =====
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    startBtn.click();
  }
  if (e.code === 'KeyR') {
    resetBtn.click();
  }
});

// ===== 初始化 =====
function init() {
  pomodoroTarget.textContent = CONFIG.longBreakInterval;
  loadPomodoroCount();
  renderTasks();
  switchMode('focus');
}

init();
