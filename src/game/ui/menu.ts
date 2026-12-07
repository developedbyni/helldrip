import { CLASSES, DIFFS } from '../config';
import { drawHandPreview, drawHiBitDemon, drawHudPortrait } from '../art/roster';
import { toggleMenuMusic } from '../audio/music';
import { playSfx } from '../audio/sfx';
import { startGame } from '../engine/simulation';
import { session } from '../state';
import type { ClassId, DifficultyId, GameMode } from '../types';
import { cyclePose, openForge, selectClass, setOnClassChanged } from './forge';
import { byId, modeTitle } from './hud';
import { openSettingsModal } from './modals';

let lastMenuTick = 0;

export function updateNavSummary(): void {
  const deployText = byId('deployText');
  if (deployText) deployText.textContent = `Play ${modeTitle(session.selectedMode).toLowerCase()}`;
  const navSummary = byId('navSummary');
  if (navSummary) {
    navSummary.textContent = `${CLASSES[session.selectedClass].name}  /  ${session.selectedDiff.toUpperCase()}`;
  }
}

export function setMenuTab(t: 'mode' | 'class' | 'diff'): void {
  playSfx('ui');
  document.querySelectorAll<HTMLButtonElement>('.loadout-nav button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.tab === t));
  });
  (['mode', 'class', 'diff'] as const).forEach((k) => {
    const pane = byId(`pane-${k}`);
    if (pane) pane.hidden = k !== t;
  });
}

export function renderClassCards(): void {
  const grid = byId('classGrid');
  if (grid) {
    grid.replaceChildren(
      ...(Object.entries(CLASSES) as [ClassId, (typeof CLASSES)[ClassId]][]).map(([k, c]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'class-pick';
        btn.setAttribute('aria-pressed', String(session.selectedClass === k));
        btn.innerHTML = `<strong>${c.name}</strong><small>${c.power}</small>`;
        btn.addEventListener('click', () => selectClass(k));
        return btn;
      }),
    );
  }
  const badge = byId('stageClassBadge');
  if (badge) badge.textContent = CLASSES[session.selectedClass].name;
  updateNavSummary();
}

export function selectMode(m: GameMode): void {
  playSfx('ui');
  session.selectedMode = m;
  document.querySelectorAll<HTMLButtonElement>('.mission-choice').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  });
  updateNavSummary();
}

export function selectDiff(d: DifficultyId, audible = true): void {
  if (audible) playSfx('ui');
  session.selectedDiff = d;
  document.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.diff === d));
  });
  const df = DIFFS[d];
  const statsText = byId('diffStatsText');
  if (statsText) {
    statsText.textContent = `${df.name}: Enemy Speed ${df.eSpd}x • HP ${df.eHp}x • DMG ${df.eDmg}x • Coins ${df.coins}x`;
  }
  updateNavSummary();
}

export function animateMenu(now: number): void {
  if (session.activeScreen !== 'gameScreen' && now - lastMenuTick > 100) {
    lastMenuTick = now;
    const t = now / 1000;
    if (session.activeScreen === 'menuScreen') {
      drawHiBitDemon(byId<HTMLCanvasElement>('menuDemonCanvas'), t);
    }
    if (session.activeScreen === 'forgeScreen') {
      drawHiBitDemon(byId<HTMLCanvasElement>('forgeDemonCanvas'), t);
      drawHudPortrait(byId<HTMLCanvasElement>('forgePortraitPrev'), 'normal', Math.round(Math.sin(t * 1.3)));
      drawHandPreview(byId<HTMLCanvasElement>('forgeHandPrev'));
    }
  }
  requestAnimationFrame(animateMenu);
}

export function bindMenuEvents(): void {
  setOnClassChanged(renderClassCards);
  byId('musicSwitch')?.addEventListener('click', toggleMenuMusic);
  byId('openSettingsBtn')?.addEventListener('click', openSettingsModal);
  byId('deployBtn')?.addEventListener('click', () => startGame());
  byId('menuPoseBtn')?.addEventListener('click', cyclePose);
  byId('openForgeBtn')?.addEventListener('click', openForge);

  document.querySelectorAll<HTMLButtonElement>('.loadout-nav button[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab as 'mode' | 'class' | 'diff';
      if (tab) setMenuTab(tab);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('.mission-choice[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode as GameMode;
      if (mode) selectMode(mode);
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const diff = btn.dataset.diff as DifficultyId;
      if (diff) selectDiff(diff);
    });
  });
}
