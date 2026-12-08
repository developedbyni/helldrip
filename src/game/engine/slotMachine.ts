import { REEL_COLORS, REEL_ICONS, REEL_SYMBOLS, SLOT_COST, WEAPONS } from '../config';
import { playSfx } from '../audio/sfx';
import { fx, rt, session } from '../state';
import { byId, showToast, updateHud } from '../ui/hud';

const SM_CELL = 46;
const SM_WIN_INNER = 78; // 82px height minus 2px top + 2px bottom border
const SM_PAD = (SM_WIN_INNER - SM_CELL) / 2;
const SM_LOOPS = 5;

function smCellHtml(idx: number): string {
  return `<div class="sm-cell" style="--rc:${REEL_COLORS[idx]}"><span class="sm-ico">${REEL_ICONS[idx]}</span><b>${REEL_SYMBOLS[idx]}</b></div>`;
}

export function getMaxMag(i: number): number {
  return Math.round(WEAPONS[i].mag * (1 + (rt.skills['hs_mag'] || 0) * 0.25));
}

export function resetSlotMachine(): void {
  rt.rewardSpin = null;
  rt.pendingWaveSlot = null;
  const panel = byId('rewardMachine');
  if (panel) {
    panel.hidden = true;
    panel.classList.remove('jackpot', 'major', 'closing');
    panel.innerHTML = '';
    void panel.offsetWidth;
  }
  byId('gameScreen')?.classList.remove('slot-open');
}

export function buySlotSpin(): void {
  if (!rt.gameRunning || rt.gamePaused || rt.deathSeq.active) return;
  if (rt.rewardSpin) {
    playSfx('ui');
    showToast('REELS ALREADY SPINNING');
    return;
  }
  if (rt.player.coins < SLOT_COST) {
    playSfx('ui');
    showToast(`NEED ${SLOT_COST} COINS TO ROLL`);
    return;
  }
  rt.player.coins -= SLOT_COST;
  updateHud();
  startRewardSpin(rt.wave || 1, true, 'PAID ROLL');
}

export function startRewardSpin(round: number, force = false, customTag = ''): void {
  if (!force && (round === rt.lastRewardWave || session.selectedMode !== 'protect')) return;
  if (!customTag && rt.rewardSpin) {
    rt.pendingWaveSlot = round;
    return;
  }
  if (!customTag) rt.lastRewardWave = round;
  const major = !customTag && round % 5 === 0;
  const rolled = Array.from({ length: 3 }, () => Math.floor(Math.random() * 4));
  const targets = rolled.map((sym, i) => (SM_LOOPS + i * 2) * 4 + sym);
  const starts = [1, 2, 3];
  rt.rewardSpin = {
    round,
    major,
    paid: Boolean(customTag),
    elapsed: 0,
    rolled,
    targets,
    starts,
    stops: 0,
    awarded: false,
    lastTick: 0,
    stopTimes: [1.15, 1.85, 2.55],
  };

  const panel = byId('rewardMachine');
  const gs = byId('gameScreen');
  if (gs) gs.classList.add('slot-open');
  if (!panel) return;
  panel.hidden = false;
  panel.classList.remove('jackpot', 'closing');
  panel.classList.toggle('major', major);

  const stripCount = 4 * (SM_LOOPS + 7) + 2;
  const makeStrip = () => Array.from({ length: stripCount }, (_, k) => smCellHtml(k % 4)).join('');
  const headLabel = customTag ? 'SUPPLY SLOT' : major ? 'MAJOR SUPPLY DROP x2' : 'SUPPLY DROP';
  const headRight = customTag ? '60c ROLL' : `WAVE ${round}`;
  panel.innerHTML = `
    <div class="sm-cabinet">
      <div class="sm-marquee">
        <span class="sm-bulbs" aria-hidden="true"><i></i><i></i><i></i></span>
        <div class="sm-title"><small>${headLabel}</small><strong>${headRight}</strong></div>
        <span class="sm-bulbs" aria-hidden="true"><i></i><i></i><i></i></span>
      </div>
      <div class="sm-stage">
        <div class="sm-payline" aria-hidden="true"><span>▸</span><span>◂</span></div>
        <div class="sm-reels">
          <div class="sm-win"><div class="sm-strip" id="smStrip0">${makeStrip()}</div></div>
          <div class="sm-win"><div class="sm-strip" id="smStrip1">${makeStrip()}</div></div>
          <div class="sm-win"><div class="sm-strip" id="smStrip2">${makeStrip()}</div></div>
        </div>
      </div>
      <div class="sm-payout" id="smPayout">ROLLING REELS...</div>
    </div>
    <div class="sm-lever" id="smLever" aria-hidden="true"><div class="sm-slot"></div><div class="sm-rod"></div><div class="sm-knob"></div></div>`;
  playSfx('slotSpin');
  updateRewardSpin(0);
}

export function updateRewardSpin(dt: number): void {
  const spin = rt.rewardSpin;
  if (!spin) return;
  spin.elapsed += dt;
  const t = spin.elapsed;
  const panel = byId('rewardMachine');
  if (!panel) return;

  const lev = byId('smLever');
  if (lev) {
    const pull = t < 0.24 ? t / 0.24 : t < 0.58 ? 1 - (t - 0.24) / 0.34 : 0;
    lev.style.setProperty('--pull', Math.max(0, Math.min(1, pull)).toFixed(3));
  }

  let lockedCount = 0;
  for (let i = 0; i < 3; i++) {
    const st = spin.stopTimes[i];
    const startPx = spin.starts[i] * SM_CELL - SM_PAD;
    const targetPx = spin.targets[i] * SM_CELL - SM_PAD;
    let yPx = startPx;
    if (t < st) {
      const u = Math.min(1, t / st);
      const ease = 1 - Math.pow(1 - u, 3);
      yPx = startPx + ease * (targetPx - startPx);
    } else {
      lockedCount++;
      const since = t - st;
      const bounce = since < 0.22 ? Math.sin((since / 0.22) * Math.PI) * 5 * (1 - since / 0.22) : 0;
      yPx = targetPx + bounce;
    }
    const strip = byId(`smStrip${i}`);
    if (strip) {
      strip.style.transform = `translate3d(0,${(-yPx).toFixed(1)}px,0)`;
      strip.parentElement?.classList.toggle('locked', t >= st);
    }
  }

  const tick = Math.floor(t * 13);
  if (tick !== spin.lastTick && lockedCount < 3) {
    spin.lastTick = tick;
    playSfx('slotTick');
  }
  if (lockedCount > spin.stops) {
    spin.stops = lockedCount;
    playSfx('slotStop');
    fx.shake = Math.max(fx.shake, 0.08);
  }

  if (lockedCount === 3 && !spin.awarded) {
    spin.awarded = true;
    const counts = [0, 0, 0, 0];
    const rewards: string[] = [];
    let totalCoins = 0;
    spin.rolled.forEach((v) => counts[v]++);
    const jackpot = counts.includes(3);
    const mult = (jackpot ? 2 : 1) * (spin.major ? 2 : 1);
    const scale = 1 + Math.floor(spin.round / 10) * 0.2;

    for (let i = 0; i < 4; i++) {
      const n = counts[i] * mult;
      if (!n) continue;
      if (i === 0) {
        const grant = Math.round(n * 35 * scale);
        rt.player.coins += grant;
        totalCoins += grant;
      }
      if (i === 1) {
        rt.wepMag[rt.curWep] = getMaxMag(rt.curWep);
        let stocked = false;
        for (let j = 1; j < 5; j++) {
          if (rt.ownedWeps[j]) {
            rt.wepRes[j] += WEAPONS[j].mag * n;
            stocked = true;
          }
        }
        if (!stocked) {
          const bonus = n * 25;
          rt.player.coins += bonus;
          totalCoins += bonus;
        } else {
          rewards.push(`AMMO +${n} MAG`);
        }
      }
      if (i === 2) {
        if (session.selectedMode === 'protect') {
          const gain = Math.round(n * 65 * scale);
          const restore = Math.min(gain, rt.relic.maxHp - rt.relic.hp);
          rt.relic.hp += restore;
          const reserve = Math.round((gain - restore) * 0.25);
          rt.player.coins += reserve;
          if (restore > 0) rewards.push(`+${Math.ceil(restore)} CONVOY`);
          totalCoins += reserve;
        } else if (session.selectedMode === 'escort' && !rt.payload.down) {
          const gain = Math.round(n * 35);
          const restore = Math.min(gain, rt.payload.maxHp - rt.payload.hp);
          rt.payload.hp += restore;
          const reserve = Math.round((gain - restore) * 0.4);
          rt.player.coins += reserve;
          if (restore > 0) rewards.push(`+${Math.ceil(restore)} PILGRIM`);
          totalCoins += reserve;
        } else {
          const gain = Math.round(n * 28);
          const restore = Math.min(gain, rt.player.maxHp - rt.player.hp);
          rt.player.hp += restore;
          const reserve = Math.round((gain - restore) * 0.6);
          rt.player.coins += reserve;
          if (restore > 0) rewards.push(`+${Math.ceil(restore)} HP`);
          totalCoins += reserve;
        }
      }
      if (i === 3) {
        const gain = n * 24;
        const add = Math.min(rt.player.maxArmor - rt.player.armor, gain);
        rt.player.armor += add;
        const coins = Math.round((gain - add) * 0.5);
        rt.player.coins += coins;
        if (add > 0) rewards.push(`+${Math.ceil(add)} ARMOR`);
        totalCoins += coins;
      }
    }
    if (totalCoins > 0) rewards.unshift(`+${totalCoins} COINS`);

    panel.classList.toggle('jackpot', jackpot);
    const pay = byId('smPayout');
    if (pay) {
      pay.textContent =
        (jackpot ? (spin.major ? 'MEGA JACKPOT x4 · ' : 'JACKPOT x2 · ') : spin.major ? 'MAJOR x2 · ' : '') +
        rewards.join('  ·  ');
    }
    playSfx('slotPayout');
    if (jackpot) fx.shake = Math.max(fx.shake, 0.25);
    updateHud();
  }

  if (t >= 4.85 && !panel.classList.contains('closing')) panel.classList.add('closing');
  if (t >= 5.2) {
    const queuedRound = rt.pendingWaveSlot;
    resetSlotMachine();
    updateHud();
    if (queuedRound !== null && rt.gameRunning && !rt.deathSeq.active) {
      startRewardSpin(queuedRound);
    }
  }
}
