'use strict';

const { featured, works, collage } = window.portfolio;
const gallery = document.querySelector('#gallery');
const filters = document.querySelector('#filters');
const count = document.querySelector('#archive-count');
const viewer = document.querySelector('#viewer');
const viewerMedia = document.querySelector('#viewer-media');
const viewerError = document.querySelector('#viewer-error');
const next = document.querySelector('#viewer-next');
const prev = document.querySelector('#viewer-prev');

const categories = ['全部', ...new Set(works.map(work => work.category))];
let category = categories[0];
let mode = 'film';
let viewerMode = 'film';
let viewerList = [];
let activeIndex = 0;
let focusedBefore = null;

function duration(seconds) {
  const whole = Math.round(seconds);
  return whole < 60 ? `${whole} 秒` : `${Math.floor(whole / 60)} 分 ${whole % 60} 秒`;
}

function filteredWorks() {
  return category === '全部' ? works : works.filter(work => work.category === category);
}

function renderGallery() {
  const visible = filteredWorks();
  count.textContent = `${visible.length} ${mode === 'film' ? '部短片' : '张剧照'}`;
  gallery.replaceChildren();
  for (const work of visible) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.setAttribute('aria-label', `${mode === 'film' ? '播放' : '查看剧照'}《${work.title}》`);
    const frame = document.createElement('span');
    frame.className = 'card-frame';
    const poster = document.createElement('img');
    poster.src = work.poster;
    poster.alt = '';
    poster.width = 640;
    poster.height = 360;
    poster.loading = 'lazy';
    poster.decoding = 'async';
    frame.append(poster);
    if (mode === 'film') {
      const time = document.createElement('span');
      time.className = 'card-duration';
      time.textContent = duration(work.seconds);
      frame.append(time);
    }
    const caption = document.createElement('span');
    caption.className = 'card-caption';
    const label = document.createElement('span');
    label.textContent = work.title;
    const tag = document.createElement('small');
    tag.textContent = work.category;
    caption.append(label, tag);
    card.append(frame, caption);
    card.addEventListener('click', () => openViewer(work, visible, mode));
    gallery.append(card);
  }
}

function unloadMedia() {
  const prior = viewerMedia.querySelector('video');
  if (prior) {
    prior.pause();
    prior.removeAttribute('src');
    prior.load();
  }
  viewerMedia.replaceChildren();
}

function renderViewer() {
  const work = viewerList[activeIndex];
  unloadMedia();
  viewerError.hidden = true;
  document.querySelector('#viewer-title').textContent = work.title;
  document.querySelector('#viewer-meta').textContent = viewerMode === 'film'
    ? `${work.category} · ${duration(work.seconds)}` : `${work.category} · 影片剧照`;
  if (viewerMode === 'film') {
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.poster = work.poster;
    video.src = work.src;
    video.setAttribute('aria-label', `《${work.title}》播放器`);
    video.addEventListener('error', () => {
      viewerError.textContent = '影片暂时无法载入，可以关闭后重新打开。';
      viewerError.hidden = false;
    });
    viewerMedia.append(video);
  } else {
    const still = document.createElement('img');
    still.src = work.still || work.poster;
    still.alt = `${work.title}的影片剧照`;
    viewerMedia.append(still);
  }
  prev.disabled = activeIndex === 0;
  next.disabled = activeIndex === viewerList.length - 1;
  prev.textContent = viewerMode === 'film' ? '上一部' : '上一张';
  next.textContent = viewerMode === 'film' ? '下一部' : '下一张';
}

function openViewer(work, list, view) {
  document.querySelector('#screen-video').pause();
  focusedBefore = document.activeElement;
  viewerMode = view;
  viewerList = list;
  activeIndex = list.indexOf(work);
  renderViewer();
  viewer.showModal();
  document.querySelector('#viewer-close').focus();
}

for (const name of categories) {
  const option = document.createElement('button');
  option.type = 'button';
  option.textContent = name;
  option.setAttribute('aria-pressed', String(name === category));
  option.addEventListener('click', () => {
    category = name;
    for (const sibling of filters.children) {
      sibling.setAttribute('aria-pressed', String(sibling === option));
    }
    renderGallery();
  });
  filters.append(option);
}

for (const tab of document.querySelectorAll('[data-mode]')) {
  tab.addEventListener('click', () => {
    mode = tab.dataset.mode;
    for (const sibling of document.querySelectorAll('[data-mode]')) {
      sibling.setAttribute('aria-pressed', String(sibling === tab));
    }
    renderGallery();
  });
}

const all = [featured, ...works];
const selections = [featured, works[0], works[4], works[5]];
const screeningList = document.querySelector('#screening-list');
const screen = document.querySelector('#screen-video');
const screenButton = document.querySelector('#feature-play');
const featureImage = document.querySelector('#feature-image');
const screenFrames = document.querySelector('#screen-frames');
const screenError = document.querySelector('#screen-error');
const cueFractions = [.06, .48, .82];
let selectedWork = featured;
let pendingSeek = null;

function timecode(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, '0');
  const remainder = String(Math.floor(seconds) % 60).padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function playScreening(seconds, cue) {
  screenError.hidden = true;
  if (screen.hidden) {
    screen.poster = selectedWork.poster;
    screen.src = selectedWork.src;
    screen.setAttribute('aria-label', `《${selectedWork.title}》播放器`);
    screenButton.hidden = true;
    screen.hidden = false;
  }
  if (screen.readyState >= HTMLMediaElement.HAVE_METADATA) {
    screen.currentTime = seconds;
    pendingSeek = null;
  } else {
    pendingSeek = seconds;
  }
  for (const marker of screenFrames.children) {
    marker.setAttribute('aria-pressed', String(marker === cue));
  }
  screen.play().catch(() => {});
}

function renderScreenFrames(work) {
  screenFrames.replaceChildren();
  for (const [index, fraction] of cueFractions.entries()) {
    const seconds = work.seconds * fraction;
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.setAttribute('aria-label', `跳到 ${timecode(seconds)}`);
    marker.setAttribute('aria-pressed', 'false');
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    image.src = `./media/${work.id}-cue-${index}.jpg`;
    const label = document.createElement('span');
    label.textContent = timecode(seconds);
    marker.append(image, label);
    marker.addEventListener('click', () => playScreening(seconds, marker));
    screenFrames.append(marker);
  }
}

function selectScreening(work, button) {
  selectedWork = work;
  pendingSeek = null;
  screen.pause();
  screen.removeAttribute('src');
  screen.load();
  screen.hidden = true;
  screenButton.hidden = false;
  screenError.hidden = true;
  screenButton.setAttribute('aria-label', `播放《${work.title}》`);
  featureImage.src = work.still || work.poster;
  document.querySelector('#feature-title').textContent = work.title;
  document.querySelector('#feature-meta').textContent = `${work.category} · ${duration(work.seconds)}`;
  renderScreenFrames(work);
  for (const item of screeningList.children) {
    item.setAttribute('aria-pressed', String(item === button));
  }
}

for (const work of selections) {
  const button = document.createElement('button');
  button.type = 'button';
  const thumbnail = document.createElement('img');
  thumbnail.alt = '';
  thumbnail.src = work.poster;
  const title = document.createElement('span');
  title.textContent = work.title;
  button.append(thumbnail, title);
  button.addEventListener('click', () => selectScreening(work, button));
  screeningList.append(button);
}
selectScreening(featured, screeningList.firstElementChild);
screenButton.addEventListener('click', () => {
  playScreening(0, null);
  screen.focus({ preventScroll: true });
});
screen.addEventListener('loadedmetadata', () => {
  if (pendingSeek === null) return;
  screen.currentTime = pendingSeek;
  pendingSeek = null;
});
screen.addEventListener('error', () => {
  if (screen.hidden) return;
  screen.hidden = true;
  screenButton.hidden = false;
  screenError.hidden = false;
  screenButton.focus({ preventScroll: true });
});
document.querySelector('#feature-open').addEventListener('click', () => openViewer(selectedWork, all, 'film'));

const heroWorks = [featured, ...collage.map(id => works.find(work => work.id === id))];
for (const tile of document.querySelectorAll('[data-hero]')) {
  const work = heroWorks[Number(tile.dataset.hero)];
  if (!work) continue;
  tile.querySelector('img').src = work.poster;
  tile.querySelector('span').textContent = work.title;
  tile.setAttribute('aria-label', `播放《${work.title}》`);
  tile.hidden = false;
  tile.addEventListener('click', () => openViewer(work, all, 'film'));
}

const board = document.querySelector('.hero');
const nameTiles = [...document.querySelectorAll('.name-tile')];
const tones = [...document.querySelectorAll('[data-tone-option]')];
const framesToggle = document.querySelector('#board-frames');
const undoButton = document.querySelector('#board-undo');
const boardHistory = [];
const faceCount = 5;
const initialTone = board.dataset.tone;

function selectTone(name) {
  board.dataset.tone = name;
  for (const button of tones) {
    button.setAttribute('aria-pressed', String(button.dataset.toneOption === name));
  }
}

function moveTile(tile, x, y) {
  tile.style.setProperty('--x', `${x}px`);
  tile.style.setProperty('--y', `${y}px`);
}

function tilePosition(tile, axis) {
  return parseFloat(tile.style.getPropertyValue(`--${axis}`)) || 0;
}

function setBoardFrames(visible) {
  board.dataset.frames = visible ? 'on' : 'off';
  framesToggle.setAttribute('aria-pressed', String(visible));
}

function rememberBoard() {
  boardHistory.push({
    tone: board.dataset.tone,
    frames: board.dataset.frames !== 'off',
    tiles: nameTiles.map(tile => ({
      face: tile.dataset.face,
      x: tilePosition(tile, 'x'),
      y: tilePosition(tile, 'y')
    }))
  });
  if (boardHistory.length > 24) boardHistory.shift();
  undoButton.disabled = false;
}

function undoBoard() {
  const saved = boardHistory.pop();
  if (!saved) return;
  selectTone(saved.tone);
  setBoardFrames(saved.frames);
  nameTiles.forEach((tile, index) => {
    const { face, x, y } = saved.tiles[index];
    tile.dataset.face = face;
    moveTile(tile, x, y);
  });
  undoButton.disabled = boardHistory.length === 0;
}

undoButton.addEventListener('click', undoBoard);
board.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z' && boardHistory.length) {
    event.preventDefault();
    undoBoard();
  }
});
framesToggle.addEventListener('click', () => {
  rememberBoard();
  setBoardFrames(board.dataset.frames === 'off');
});
for (const button of tones) {
  button.addEventListener('click', () => {
    if (board.dataset.tone === button.dataset.toneOption) return;
    rememberBoard();
    selectTone(button.dataset.toneOption);
  });
}

for (const tile of nameTiles) {
  let start = null;
  let dragged = false;
  tile.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    dragged = false;
    start = {
      x: event.clientX,
      y: event.clientY,
      left: tilePosition(tile, 'x'),
      top: tilePosition(tile, 'y')
    };
    tile.setPointerCapture(event.pointerId);
  });
  tile.addEventListener('pointermove', event => {
    if (!start || !event.isPrimary) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!dragged) {
      if (Math.hypot(dx, dy) < 5) return;
      rememberBoard();
      dragged = true;
    }
    tile.classList.add('is-dragging');
    const maxX = Math.min(48, board.clientWidth * .045);
    moveTile(tile, Math.max(-maxX, Math.min(maxX, start.left + dx)), Math.max(-48, Math.min(48, start.top + dy)));
  });
  tile.addEventListener('lostpointercapture', () => {
    start = null;
    tile.classList.remove('is-dragging');
  });
  tile.addEventListener('click', event => {
    if (dragged && event.detail !== 0) return;
    rememberBoard();
    tile.dataset.face = String((Number(tile.dataset.face) + 1) % faceCount);
  });
}

document.querySelector('#board-remix').addEventListener('click', () => {
  rememberBoard();
  const faces = [0, 1, 2, 3, 4];
  for (const tile of nameTiles) {
    const choices = faces.filter(face => face !== Number(tile.dataset.face));
    const face = choices[Math.floor(Math.random() * choices.length)];
    tile.dataset.face = String(face);
    faces.splice(faces.indexOf(face), 1);
    moveTile(tile, Math.round(Math.random() * 12 - 6), Math.round(Math.random() * 30 - 15));
  }
});

document.querySelector('#board-reset').addEventListener('click', () => {
  rememberBoard();
  nameTiles.forEach((tile, index) => {
    tile.dataset.face = String(index);
    moveTile(tile, 0, 0);
  });
  selectTone(initialTone);
  setBoardFrames(true);
});

document.querySelector('#viewer-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener('close', () => {
  unloadMedia();
  focusedBefore?.focus();
});
prev.addEventListener('click', () => {
  if (activeIndex > 0) {
    activeIndex -= 1;
    renderViewer();
  }
});
next.addEventListener('click', () => {
  if (activeIndex < viewerList.length - 1) {
    activeIndex += 1;
    renderViewer();
  }
});

renderGallery();
