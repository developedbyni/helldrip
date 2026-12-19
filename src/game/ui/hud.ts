import { CLASSES, CPS, SLOT_COST, WEAPONS } from '../config';
import { rt, session, world } from '../state';
import { currentArena } from '../world/arenas';
import type { EnemyEntity, GameMode } from '../types';

let bannerTimeout: ReturnType<typeof setTimeout> | undefined;
let toastTimeout: ReturnType<typeof setTimeout> | undefined;
let coinPlateTimeout: ReturnType<typeof setTimeout> | undefined;
let coinDeltaTimeout: ReturnType<typeof setTimeout> | undefined;

export function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

export function modeTitle(m: GameMode): string {
  return m === 'protect' ? 'DEFENSE' : m.toUpperCase();
}

export function fmtRunTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

export function enemyDisplayName(e: EnemyEntity | null): string {
  if (!e) return 'The Fallen Host';
  if (e.name) {
    return e.name.replace(/\b\w+/g, (w) => (w.length > 2 ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase()));
  }
  const map: Record<string, string> = {
    cherub: 'a Cherub',
    lancer: 'a Lancer',
    ophanim: 'an Ophanim',
    inquisitor: 'an Inquisitor',
    boss: 'Archangel Malakiel',
  };
  return map[e.type] || 'a Fallen Angel';
}

export function runProgressLabel(): string {
  if (session.selectedMode === 'escort') {
    const pct = Math.min(100, Math.floor(((rt.payload.x - 4.5) / (rt.payload.targetX - 4.5)) * 100));
    return rt.payload.bossDead && pct >= 100 ? 'EXTRACTED' : `${pct}%`;
  }
  return `WAVE ${rt.wave}`;
}

export function showBanner(text: string): void {
  const b = byId('bannerMsg');
  if (!b) return;
  b.textContent = text;
  b.style.opacity = '1';
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    b.style.opacity = '0';
  }, 2400);
}

export function showToast(text: string): void {
  const s = byId('toastMsg');
  if (!s) return;
  s.textContent = text;
  s.style.opacity = '1';
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    s.style.opacity = '0';
  }, 2200);
}

export function updateWepPills(): void {
  document.querySelectorAll('#wepBar .wep-pill').forEach((p, idx) => {
    p.classList.toggle('owned', rt.ownedWeps[idx]);
    p.classList.toggle('locked', !rt.ownedWeps[idx]);
    p.classList.toggle('active', idx === rt.curWep);
  });
}

export function drawMapSymbols(
  c: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  sx: number,
  sy: number,
  full: boolean,
): void {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `bold ${full ? Math.max(8, sy * 1.35) : 7}px monospace`;
  function icon(x: number, y: number, label: string, col: string) {
    const X = ox + x * sx;
    const Y = oy + y * sy;
    const w = c.measureText(label).width + 3;
    c.fillStyle = '#141018';
    c.fillRect(X - w / 2, Y - 4, w, 9);
    c.fillStyle = col;
    c.fillText(label, X, Y);
  }
  world.stations.forEach((s) =>
    icon(
      s.x,
      s.y,
      s.type === 'wep' ? (full ? WEAPONS[s.wepId ?? 0].short : 'W') : '+',
      s.type === 'wep' ? '#ffd56d' : '#83e6f4',
    ),
  );
  if (session.selectedMode === 'protect') icon(rt.relic.x, rt.relic.y, full ? 'CONVOY' : 'C', '#9ff4b3');
  if (session.selectedMode === 'escort') {
    icon(rt.payload.x, rt.payload.y, full ? 'PILGRIM' : 'H', '#9ff4b3');
    rt.pylons.forEach((p) => icon(p.x, p.y, full ? 'SEAL' : 'X', '#ff91d8'));
  }
  c.restore();
}

export function updateHud(): void {
  const hpHud = byId('hpHud');
  const armorHud = byId('armorHud');
  const coinsHud = byId('coinsHud');
  const hpFill = byId('hpFill');
  const hpChip = byId('hpChip');
  const arFill = byId('arFill');
  const hpBox = byId('hpBox');
  const killsHud = byId('killsHud');
  const wepNameHud = byId('wepNameHud');
  const ammoHud = byId('ammoHud');

  if (hpHud) hpHud.textContent = `${Math.ceil(rt.player.hp)}%`;
  if (armorHud) armorHud.textContent = `${Math.ceil(rt.player.armor)}%`;
  const hpP = Math.max(0, Math.min(100, (rt.player.hp / rt.player.maxHp) * 100));
  if (hpFill) hpFill.style.width = `${hpP}%`;
  if (hpChip) hpChip.style.width = `${hpP}%`;
  if (arFill) arFill.style.width = `${Math.max(0, Math.min(100, (rt.player.armor / rt.player.maxArmor) * 100))}%`;
  if (hpBox) hpBox.classList.toggle('low', hpP < 30);

  const w = WEAPONS[rt.curWep];
  if (wepNameHud) wepNameHud.textContent = rt.reloadTimer > 0 ? 'RELOADING...' : w.name;
  if (ammoHud) ammoHud.textContent = `${rt.wepMag[rt.curWep]} / ${w.inf ? '∞' : rt.wepRes[rt.curWep]}`;

  const objTitle = byId('objTitle');
  const objSub = byId('objSub');
  const bw = byId('objBarWrap');
  const bf = byId('objBarFill');
  if (session.selectedMode === 'survival') {
    if (objTitle) objTitle.textContent = `${currentArena().name.toUpperCase()}  /  WAVE ${rt.wave}  ·  ${rt.enemies.length+rt.spawnQueue.length} LEFT`;
    if (objSub) {
      objSub.textContent =
        !rt.enemies.length && !rt.spawnQueue.length
          ? 'WAVE CLEAR'
          : '';
    }
    if (bw) bw.style.display = 'none';
  } else if (session.selectedMode === 'protect') {
    if (objTitle) objTitle.textContent = `DEFENSE · WAVE ${rt.wave}`;
    if (objSub) objSub.textContent = `Convoy: ${Math.ceil(rt.relic.hp)}/${rt.relic.maxHp} · Gate Shift: ${Math.ceil(rt.blastTimer)}s`;
    if (bw) bw.style.display = 'block';
    if (bf) bf.style.width = `${(rt.relic.hp / rt.relic.maxHp) * 100}%`;
  } else {
    const pct = Math.min(100, Math.floor(((rt.payload.x - 4.5) / (rt.payload.targetX - 4.5)) * 100));
    if (objTitle) {
      objTitle.textContent =
        rt.payload.state === 'lockdown'
          ? `LOCKDOWN · PYLONS: ${rt.pylons.length}`
          : rt.payload.state === 'boss'
            ? 'SLAY ARCHANGEL MALAKIEL'
            : `ESCORT · ${pct}%`;
    }
    if (objSub) {
      const nextCp = CPS[Math.min(rt.payload.cp, CPS.length - 1)];
      objSub.textContent =
        rt.payload.state === 'lockdown'
          ? 'Shatter the 2 glowing Seal Pylons.'
          : rt.payload.state === 'boss'
            ? 'Defeat Archangel Malakiel to clear the gate.'
            : Math.hypot(rt.player.x - rt.payload.x, rt.player.y - rt.payload.y) > 3.4
              ? 'STAY CLOSE TO THE PILGRIM'
              : `NEXT: ${nextCp.n} (${Math.max(0, Math.ceil(nextCp.x - rt.payload.x))}m)`;
    }
    if (bw) bw.style.display = 'block';
    if (bf) bf.style.width = `${pct}%`;
  }

  if (session.selectedMode === 'escort' && rt.payload.down) {
    if (objTitle) objTitle.textContent = 'PILGRIM DOWN';
    if (objSub) objSub.textContent = 'Reach the pilgrim and press E to revive.';
  }
  if (rt.bossEntity) {
    const bossHpFill = byId('bossHpFill');
    if (bossHpFill) bossHpFill.style.width = `${Math.max(0, (rt.bossEntity.hp / rt.bossEntity.maxHp) * 100)}%`;
    const lbl = byId('bossBarLabel');
    if (lbl) lbl.textContent = rt.bossEntity.name || 'ARCHANGEL MALAKIEL';
  }

  const coinsNow = Math.floor(rt.player.coins || 0);
  if (coinsHud) coinsHud.textContent = String(coinsNow);
  if (killsHud) killsHud.textContent = `KILLS ${rt.player.kills || 0}`;
  if (rt.prevCoinsHud >= 0 && coinsNow !== rt.prevCoinsHud) {
    const diff = coinsNow - rt.prevCoinsHud;
    const plate = byId('coinPlate');
    const delta = byId('coinDelta');
    rt.stCoinPulse = 1.0;
    rt.stCoinDeltaTxt = (diff > 0 ? '+' : '') + diff;
    rt.stCoinDeltaCol = diff > 0 ? '#8be8a7' : '#f06648';
    if (plate) {
      plate.classList.remove('bump', 'spend');
      void plate.offsetWidth;
      plate.classList.add(diff > 0 ? 'bump' : 'spend');
      if (coinPlateTimeout) clearTimeout(coinPlateTimeout);
      coinPlateTimeout = setTimeout(() => plate.classList.remove('bump', 'spend'), 260);
    }
    if (delta) {
      delta.textContent = (diff > 0 ? '+' : '') + diff;
      delta.className = `coin-delta show ${diff > 0 ? 'pos' : 'neg'}`;
      if (coinDeltaTimeout) clearTimeout(coinDeltaTimeout);
      coinDeltaTimeout = setTimeout(() => delta.classList.remove('show'), 950);
    }
  }
  rt.prevCoinsHud = coinsNow;

  const slBtn = byId<HTMLButtonElement>('slotKey');
  const slLbl = byId('slotLabel');
  if (slBtn) {
    const canRoll = !rt.rewardSpin && coinsNow >= SLOT_COST;
    slBtn.disabled = false;
    slBtn.setAttribute('aria-disabled', String(!canRoll));
    slBtn.classList.toggle('ready', canRoll);
    if (slLbl) slLbl.textContent = rt.rewardSpin ? 'ROLLING...' : `SLOT · ${SLOT_COST}c`;
  }

  if (!rt.gameRunning || performance.now() < rt.nextGuide) return;
  rt.nextGuide = performance.now() + 110;

  const role = CLASSES[session.selectedClass];
  const abBtn = byId<HTMLButtonElement>('abilityKey');
  const abLbl = byId('abilLabel');
  const abFill = byId('abilFill');
  if (abBtn) {
    const pct = Math.max(0, Math.min(100, (1 - rt.player.abilCd / role.cooldown) * 100));
    abBtn.style.setProperty('--ac', role.accent);
    abBtn.disabled = rt.player.abilCd > 0;
    abBtn.classList.toggle('ready', rt.player.abilCd <= 0);
    if (abLbl) abLbl.textContent = role.power.toUpperCase() + (rt.player.abilCd > 0 ? ` · ${Math.ceil(rt.player.abilCd)}s` : '');
    if (abFill) abFill.style.width = `${pct.toFixed(1)}%`;
  }

  const vitals = byId('humanVitals');
  if (vitals) {
    vitals.hidden = session.selectedMode !== 'escort';
    if (session.selectedMode === 'escort') {
      vitals.classList.toggle('down', Boolean(rt.payload.down));
      const hpW = Math.max(0, Math.min(100, (rt.payload.hp / rt.payload.maxHp) * 100)).toFixed(1);
      const wdW = Math.max(0, Math.min(100, (rt.payload.ward / 60) * 100)).toFixed(1);
      vitals.innerHTML = rt.payload.down
        ? '<b>PILGRIM DOWN</b><span>PRESS E NEAR PILGRIM TO REVIVE</span>'
        : `<div class="hv-row"><b>PILGRIM</b><span>${Math.ceil(rt.payload.hp)} HP · ${Math.ceil(rt.payload.ward)} WARD</span></div><div class="hv-bars"><i class="hv-hp" style="width:${hpW}%"></i><i class="hv-wd" style="width:${wdW}%"></i></div>`;
    }
  }

  if (session.selectedMode === 'protect' && !rt.rewardSpin && objSub) {
    const rem = 5 - ((rt.wave - 1) % 5);
    objSub.textContent = `Convoy ${Math.ceil(rt.relic.hp)}/${rt.relic.maxHp} · Gate ${Math.ceil(rt.blastTimer)}s · ${rem === 1 ? 'Major Slot next' : `Major Slot in ${rem}w`}`;
  }

  const wepSt = world.stations.filter((s) => s.type === 'wep');
  const sg = byId('supplyGuide');
  if (wepSt.length && sg) {
    const nearest = wepSt.reduce((a, b) =>
      Math.hypot(a.x - rt.player.x, a.y - rt.player.y) < Math.hypot(b.x - rt.player.x, b.y - rt.player.y) ? a : b,
    );
    const wep = WEAPONS[nearest.wepId ?? 0];
    const cost = rt.ownedWeps[wep.id] ? wep.ammoCost : wep.cost;
    const a = Math.atan2(nearest.y - rt.player.y, nearest.x - rt.player.x) - rt.player.angle;
    const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
    const idx = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
    sg.classList.toggle('can-buy', coinsNow >= cost);
    sg.innerHTML = `<span class="sg-arr">${arrows[idx]}</span><b>${wep.short}</b><em>${Math.round(Math.hypot(nearest.x - rt.player.x, nearest.y - rt.player.y))}m</em><small>${cost}c</small>`;
  }

  if (session.selectedMode === 'escort' && rt.payload.bossDead && !rt.payload.down && objSub) {
    objSub.textContent = `Escort pilgrim to extraction gate · ${Math.max(0, Math.ceil(rt.payload.targetX - rt.payload.x))}m`;
  }
}
