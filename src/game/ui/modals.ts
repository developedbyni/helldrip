import { pactList } from '../engine/pacts';
import { run } from '../engine/run';
import { syncGameplay, toggleTouchMode } from '../platform';
import { CLASSES } from '../config';
import { changeMusicVolume, cycleTrack, menuMusicStart, stopMusic } from '../audio/music';
import { playSfx } from '../audio/sfx';
import { resetDeathVisuals } from '../engine/combat';
import { resizeGameCanvas, startGame } from '../engine/simulation';
import { resetSlotMachine } from '../engine/slotMachine';
import { rt, session, settings } from '../state';
import { byId, fmtRunTime, modeTitle, runProgressLabel } from './hud';

export function setRes(i: number): void {
  playSfx('ui');
  settings.resIdx = i;
  document.querySelectorAll<HTMLElement>('[data-res]').forEach((b) => {
    b.classList.toggle('selected', Number(b.dataset.res) === i);
  });
  if (rt.gameRunning) resizeGameCanvas();
}

export function toggleInvertY(): void {
  playSfx('ui');
  settings.invertY = !settings.invertY;
  const btn = byId('invertYBtn');
  if (btn) btn.textContent = settings.invertY ? 'ON' : 'OFF';
}

export function toggleTouch(): void {
  playSfx('ui');
  toggleTouchMode();
}

export function setPauseTab(tab: 'pause' | 'settings' | 'controls'): void {
  playSfx('ui');
  (['pause', 'settings', 'controls'] as const).forEach((id) => {
    const btn = byId(`ptab-${id}`);
    const pane = byId(`ppane-${id}`);
    if (btn) btn.setAttribute('aria-pressed', String(id === tab));
    if (pane) pane.hidden = id !== tab;
  });
}

export function syncPauseModalMode(inGame: boolean): void {
  const kicker = byId('pauseModalKicker');
  if (kicker) {
    kicker.textContent = inGame
      ? `${CLASSES[session.selectedClass].name} · ${session.selectedDiff.toUpperCase()}`
      : 'HELLDRIP';
  }
  const title = byId('pauseModalTitle');
  if (title) title.textContent = inGame ? 'PAUSED' : 'SETTINGS';
  const pauseTabBtn = byId('ptab-pause');
  if (pauseTabBtn) pauseTabBtn.hidden = !inGame;
  const footer = byId('settingsOnlyFooter');
  if (footer) footer.hidden = inGame;
  if (inGame) {
    const setText = (id: string, text: string) => {
      const el = byId(id);
      if (el) el.textContent = text;
    };
    setText('pactList', 'Best chain ×'+run.longest+(pactList()?'   /   '+pactList():''));
    setText('pStatMode', modeTitle(session.selectedMode).toUpperCase());
    setText('pStatWave', runProgressLabel());
    setText('pStatKills', String(rt.player.kills || 0));
    setText('pStatTime', fmtRunTime(rt.runElapsed));
  }
}

export function openSettingsModal(): void {
  playSfx('ui');
  syncPauseModalMode(rt.gameRunning);
  setPauseTab(rt.gameRunning ? 'pause' : 'settings');
  byId('settingsModal')?.classList.add('active');
}

export function pauseGame(): void {
  if (!rt.gameRunning || rt.gamePaused || rt.deathSeq.active) return;
  rt.gamePaused = true;
  syncGameplay();
  document.dispatchEvent(new Event('helldrip:reset-input'));
  rt.keys = {};
  rt.fireHeld = false;
  rt.isDragLook = false;
  if (document.pointerLockElement) document.exitPointerLock();
  syncPauseModalMode(true);
  (['pause', 'settings', 'controls'] as const).forEach((id) => {
    const btn = byId(`ptab-${id}`);
    const pane = byId(`ppane-${id}`);
    if (btn) btn.setAttribute('aria-pressed', String(id === 'pause'));
    if (pane) pane.hidden = id !== 'pause';
  });
  playSfx('ui');
  byId('settingsModal')?.classList.add('active');
}

export function closeSettingsModal(): void {
  byId('settingsModal')?.classList.remove('active');
  if (rt.gameRunning) {
    rt.gamePaused = false;
    syncGameplay();
    rt.lastTime = performance.now();
  }
}

export function returnToMenu(onReturn?: () => void): void {
  resetSlotMachine();
  rt.gameRunning = false;
  syncGameplay();
  rt.gamePaused = false;
  resetDeathVisuals();
  stopMusic();
  setTimeout(menuMusicStart, 50);
  if (document.pointerLockElement) document.exitPointerLock();
  document.querySelectorAll('.modal-bg').forEach((m) => m.classList.remove('active'));
  byId('touchLayer')?.classList.remove('active');
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  byId('menuScreen')?.classList.add('active');
  session.activeScreen = 'menuScreen';
  onReturn?.();
}

export function bindModalEvents(onReturnToMenu: () => void): void {
  byId('pauseCloseBtn')?.addEventListener('click', closeSettingsModal);
  byId('resumeBtn')?.addEventListener('click', closeSettingsModal);
  byId('settingsDoneBtn')?.addEventListener('click', closeSettingsModal);
  byId('restartBtn')?.addEventListener('click', () => startGame());
  byId('retryBtn')?.addEventListener('click', () => startGame());
  byId('quitToMenuBtn')?.addEventListener('click', () => returnToMenu(onReturnToMenu));
  byId('endMenuBtn')?.addEventListener('click', () => returnToMenu(onReturnToMenu));

  document.querySelectorAll<HTMLElement>('[data-ptab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.ptab as 'pause' | 'settings' | 'controls';
      if (tab) setPauseTab(tab);
    });
  });

  document.querySelectorAll<HTMLElement>('[data-pause-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.pauseNav as 'settings' | 'controls';
      if (tab) setPauseTab(tab);
    });
  });

  document.querySelectorAll<HTMLElement>('[data-res]').forEach((btn) => {
    btn.classList.toggle('selected', Number(btn.dataset.res) === settings.resIdx);
    btn.addEventListener('click', () => setRes(Number(btn.dataset.res)));
  });

  byId<HTMLInputElement>('sensRange')?.addEventListener('input', (e) => {
    settings.sens = Number((e.target as HTMLInputElement).value) * 0.00065;
  });

  byId<HTMLInputElement>('fovRange')?.addEventListener('input', (e) => {
    const val = Number((e.target as HTMLInputElement).value);
    settings.fovDeg = val;
    const lbl = byId('fovVal');
    if (lbl) lbl.textContent = String(val);
  });

  byId('invertYBtn')?.addEventListener('click', toggleInvertY);
  byId('touchBtn')?.addEventListener('click', toggleTouch);
  const touchBtn = byId('touchBtn');
  if (touchBtn) touchBtn.textContent = settings.touchMode ? 'ON' : 'OFF';

  byId<HTMLInputElement>('sfxRange')?.addEventListener('input', (e) => {
    settings.sfxVol = Number((e.target as HTMLInputElement).value) / 100;
  });

  byId('trackBtn')?.addEventListener('click', cycleTrack);

  byId<HTMLInputElement>('musicVolume')?.addEventListener('input', (e) => {
    changeMusicVolume(Number((e.target as HTMLInputElement).value) / 100);
  });
}
