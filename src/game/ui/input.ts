import { spinAction } from '../engine/payday';
import { choosing, takePact } from '../engine/pacts';
import { reap, bloodPrice } from '../engine/rites';
import { slide, run } from '../engine/run';
import { syncControls } from '../platform';
import {
  fireWeapon,
  nextOwnedWeapon,
  startReload,
  switchWeapon,
  triggerInteract,
  triggerJump,
  useClassAbility,
} from '../engine/combat';
import { startGame } from '../engine/simulation';
import { buySlotSpin } from '../engine/slotMachine';
import { lv, rt, session, settings } from '../state';
import { byId } from './hud';
import { closeSettingsModal, pauseGame } from './modals';

function applyLookDelta(dx: number, dy: number): void {
  rt.player.angle += dx * settings.sens;
  rt.player.pitch = Math.max(
    -0.85,
    Math.min(0.85, rt.player.pitch + dy * settings.sens * 0.85 * (settings.invertY ? 1 : -1)),
  );
  rt.swayX = Math.max(-14, Math.min(14, rt.swayX - dx * 0.14));
  rt.swayY = Math.max(-8, Math.min(8, rt.swayY - dy * 0.08));
}

export function bindInputEvents(): void {
  const gameCanvas = byId<HTMLCanvasElement>('gameCanvas');
  if (!gameCanvas) return;

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if(run.slots){
      if(['Space','Enter','KeyG'].includes(e.code)){
        e.preventDefault();
        if(!e.repeat)spinAction();
      }
      return;
    }
    if (choosing()) {
      if (/^Digit[123]$/.test(e.code) && !e.repeat) { e.preventDefault(); takePact(Number(e.code.slice(-1))-1); }
      return;
    }

    if (
      e.key === 'Enter' &&
      session.activeScreen === 'menuScreen' &&
      !document.querySelector('.modal-bg.active') &&
      e.target === document.body
    ) {
      startGame();
      return;
    }

    if (e.code === 'Escape' && !rt.gameRunning && byId('settingsModal')?.classList.contains('active')) {
      e.preventDefault();
      closeSettingsModal();
      return;
    }

    if (rt.deathSeq.active) {
      if ((e.code === 'Enter' || e.code === 'Space') && rt.deathSeq.t >= 1.75 && !e.repeat) {
        e.preventDefault();
        startGame();
      }
      return;
    }

    if (!rt.gameRunning) {
      if (e.code === 'Enter' && !e.repeat && byId('endModal')?.classList.contains('active')) {
        e.preventDefault();
        startGame();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (e.repeat) return;
      if (rt.gamePaused) closeSettingsModal();
      else pauseGame();
      return;
    }

    if (rt.gamePaused) return;
    rt.keys[e.code] = true;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();

    if (e.code === 'Tab' || e.code === 'KeyM') {
      e.preventDefault();
      if (!e.repeat) lv.map = !lv.map;
      return;
    }
    if (e.code === 'KeyF') {
      triggerInteract();
      return;
    }
    if(!e.repeat && e.code==='KeyC') slide();
    if(!e.repeat && e.code==='KeyV') reap();
    if(!e.repeat && e.code==='KeyX') bloodPrice();
    if (e.code === 'Digit1') switchWeapon(0);
    if (e.code === 'Digit2') switchWeapon(1);
    if (e.code === 'Digit3') switchWeapon(2);
    if (e.code === 'Digit4') switchWeapon(3);
    if (e.code === 'Digit5') switchWeapon(4);
    if (e.code === 'Space' && !e.repeat) triggerJump();
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyE' && !e.repeat) triggerInteract();
    if (e.code === 'KeyQ' && !e.repeat) useClassAbility();
    if ((e.code === 'KeyG' || e.key.toLowerCase() === 'g') && !e.repeat) buySlotSpin();
  });

  window.addEventListener('keyup', (e) => {
    rt.keys[e.code] = false;
  });

  gameCanvas.addEventListener('mousedown', (e) => {
    if (!rt.gameRunning || rt.gamePaused || rt.deathSeq.active) return;
    if (e.button===2) { e.preventDefault(); reap(); return; }
    if (e.button === 0) {
      rt.fireHeld = true;
      rt.isDragLook = true;
      rt.lastMX = e.clientX;
      rt.lastMY = e.clientY;
      if (document.pointerLockElement !== gameCanvas && gameCanvas.requestPointerLock) {
        try {
          const req = gameCanvas.requestPointerLock() as unknown as Promise<void> | undefined;
          req?.catch?.(() => {});
        } catch {
          // Ignore pointer lock rejection
        }
      }
      fireWeapon();
    }
  });

  window.addEventListener('mouseup', (e) => {
    if(e.button!==0) return;
    rt.fireHeld = false;
    rt.isDragLook = false;
  });

  window.addEventListener('mousemove', (e) => {
    if (!rt.gameRunning || rt.gamePaused || rt.deathSeq.active) return;
    if (document.pointerLockElement === gameCanvas) {
      applyLookDelta(e.movementX, e.movementY);
    } else if (rt.isDragLook) {
      applyLookDelta(e.clientX - rt.lastMX, e.clientY - rt.lastMY);
      rt.lastMX = e.clientX;
      rt.lastMY = e.clientY;
    }
  });

  let locked = false;
  document.addEventListener('pointerlockchange', () => {
    const wasLocked = locked;
    locked = document.pointerLockElement === gameCanvas;
    syncControls();
    // Browsers often consume Escape when releasing the pointer.
    if (wasLocked && !locked) pauseGame();
  });
  gameCanvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('blur', pauseGame);
  window.addEventListener('pagehide', pauseGame);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseGame();
  });

  // In-game HUD controls
  const bindHudClick = (el: HTMLElement | null, fn: () => void) => {
    el?.addEventListener('click', () => {
      el.blur();
      fn();
    });
  };
  bindHudClick(byId('abilityKey'), useClassAbility);
  bindHudClick(byId('stAbilHit'), useClassAbility);
  bindHudClick(byId('slotKey'), buySlotSpin);
  bindHudClick(byId('mapKey'), () => {
    lv.map = !lv.map;
  });
  bindHudClick(byId('interactPrompt'), triggerInteract);
  bindHudClick(byId('pauseHudBtn'), pauseGame);
  document.querySelectorAll<HTMLElement>('[data-wep-slot]').forEach((el) => {
    bindHudClick(el, () => switchWeapon(Number(el.dataset.wepSlot)));
  });

  // Mobile Multi-Touch
  let joyId: number | null = null;
  let lookId: number | null = null;
  let lastTX = 0;
  let lastTY = 0;
  let fireId: number | null = null;
  let lastFX = 0;
  let lastFY = 0;

  const joyZone = byId('joyZone');
  const joyKnob = byId('joyKnob');
  const resetTouches = () => {
    joyId = lookId = fireId = null;
    rt.joyVec = { x: 0, y: 0 };
    rt.joySprint = false;
    rt.fireHeld = false;
    if (joyKnob) joyKnob.style.transform = 'translate(-50%,-50%)';
  };
  byId('touchLayer')?.addEventListener('touchcancel', resetTouches);
  document.addEventListener('helldrip:reset-input', resetTouches);

  const updateJoy = (t: Touch) => {
    if (!joyZone || !joyKnob) return;
    const r = joyZone.getBoundingClientRect();
    const dx = t.clientX - (r.left + r.width / 2);
    const dy = t.clientY - (r.top + r.height / 2);
    const max = r.width * 0.4;
    const dist = Math.min(max, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    rt.joyVec.x = (Math.cos(ang) * dist) / max;
    rt.joyVec.y = (Math.sin(ang) * dist) / max;
    rt.joySprint = dist > max * 0.85;
    joyKnob.style.transform = `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px))`;
  };

  joyZone?.addEventListener('touchstart', (e) => {
    e.preventDefault();
    joyId = e.changedTouches[0].identifier;
    updateJoy(e.changedTouches[0]);
  });
  joyZone?.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) if (t.identifier === joyId) updateJoy(t);
  });
  joyZone?.addEventListener('touchend', (e) => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === joyId) {
        joyId = null;
        rt.joyVec = { x: 0, y: 0 };
        rt.joySprint = false;
        if (joyKnob) joyKnob.style.transform = 'translate(-50%,-50%)';
      }
    }
  });

  const lookZone = byId('lookZone');
  lookZone?.addEventListener('touchstart', (e) => {
    e.preventDefault();
    lookId = e.changedTouches[0].identifier;
    lastTX = e.changedTouches[0].clientX;
    lastTY = e.changedTouches[0].clientY;
  });
  lookZone?.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === lookId) {
        applyLookDelta((t.clientX - lastTX) * 1.65, (t.clientY - lastTY) * 1.65);
        lastTX = t.clientX;
        lastTY = t.clientY;
      }
    }
  });
  lookZone?.addEventListener('touchend', (e) => {
    for (const t of Array.from(e.changedTouches)) if (t.identifier === lookId) lookId = null;
  });

  const tFire = byId('tFire');
  tFire?.addEventListener('touchstart', (e) => {
    e.preventDefault();
    fireId = e.changedTouches[0].identifier;
    lastFX = e.changedTouches[0].clientX;
    lastFY = e.changedTouches[0].clientY;
    rt.fireHeld = true;
    fireWeapon();
  });
  tFire?.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === fireId) {
        applyLookDelta((t.clientX - lastFX) * 1.65, (t.clientY - lastFY) * 1.65);
        lastFX = t.clientX;
        lastFY = t.clientY;
      }
    }
  });
  tFire?.addEventListener('touchend', (e) => {
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier === fireId) {
        fireId = null;
        rt.fireHeld = false;
      }
    }
  });

  byId('tSlide')?.addEventListener('touchstart', e=>{e.preventDefault();slide();});
  byId('tReap')?.addEventListener('touchstart', e=>{e.preventDefault();reap();});
  byId('tBlood')?.addEventListener('touchstart', e=>{e.preventDefault();bloodPrice();});
  byId('tJump')?.addEventListener('touchstart', (e) => {
    e.preventDefault();
    triggerJump();
  });
  byId('tReload')?.addEventListener('touchstart', (e) => {
    e.preventDefault();
    startReload();
  });
  byId('tWep')?.addEventListener('touchstart', (e) => {
    e.preventDefault();
    nextOwnedWeapon();
  });
  byId('tBuy')?.addEventListener('touchstart', (e) => {
    e.preventDefault();
    triggerInteract();
  });
}
