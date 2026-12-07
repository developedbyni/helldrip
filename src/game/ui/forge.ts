import { CLASSES, D_DATA, REGALIA_NAMES } from '../config';
import { paintTitleScene } from '../art/backdrops';
import { fitRosterPreviews } from '../art/glyphs';
import { playSfx } from '../audio/sfx';
import { chosenLook, demon, fixGender, okG, saveDemon, session, setDemon } from '../state';
import type { ClassId, ForgeCategory, Gender, SkinTone } from '../types';
import { byId } from './hud';

let onClassChangedCallback: (() => void) | null = null;

export function setOnClassChanged(cb: () => void): void {
  onClassChangedCallback = cb;
}

export function syncGenderButtons(): void {
  ['quickMaleBtn', 'forgeMaleBtn'].forEach((id) => byId(id)?.classList.toggle('selected', demon.gender === 'male'));
  ['quickFemBtn', 'forgeFemBtn'].forEach((id) => byId(id)?.classList.toggle('selected', demon.gender === 'female'));
}

export function updateFitSummary(): void {
  const preview = byId('menuDemonCanvas');
  if (preview) {
    preview.setAttribute(
      'aria-label',
      `${CLASSES[session.selectedClass].name} wearing ${D_DATA.coats[demon.coat]} and ${D_DATA.bottoms[demon.bottom]}`,
    );
  }
}

export function cyclePose(): void {
  playSfx('ui');
  session.demonPose = (session.demonPose + 1) % 3;
}

export function zoomForge(): void {
  const stage = byId('forgePreviewDock');
  const btn = byId('zoomModel');
  if (!stage || !btn) return;
  const zoom = stage.classList.toggle('zoom-face');
  btn.textContent = zoom ? 'Full figure' : 'Inspect face';
  fitRosterPreviews();
}

export function setGender(g: Gender): void {
  demon.gender = g;
  fixGender();
  playSfx('ui');
  saveDemon();
  syncGenderButtons();
  updateFitSummary();
  if (session.activeScreen === 'forgeScreen') renderForgeOptions();
}

export function applyPreset(i: number): void {
  const key = (Object.keys(CLASSES) as ClassId[]).find((k) => CLASSES[k].pre === i);
  if (!key) return;
  saveDemon();
  session.selectedClass = key;
  setDemon(chosenLook(key));
  fixGender();
  saveDemon();
  onClassChangedCallback?.();
  syncGenderButtons();
  renderForgeOptions();
  updateFitSummary();
  playSfx('ui');
}

export function selectClass(k: ClassId): void {
  if (CLASSES[k]) applyPreset(CLASSES[k].pre);
}

export function randomizeDemon(): void {
  playSfx('ui');
  const r = (a: readonly unknown[]) => Math.floor(Math.random() * a.length);
  const rg = (cat: 'hairs' | 'tops' | 'coats' | 'bottoms' | 'shoes') => {
    const a = D_DATA[cat].map((_, i) => i).filter((i) => okG(cat, i));
    return a[Math.floor(Math.random() * a.length)];
  };
  demon.skin = r(D_DATA.skins);
  demon.eye2 = Math.random() < 0.3 ? r(D_DATA.eyeColors) : -1;
  demon.lip = r(D_DATA.lipCols);
  demon.ears = r(D_DATA.ears);
  demon.eye = r(D_DATA.eyes);
  demon.faceDetail = r(D_DATA.faceDetails);
  demon.eyeColor = r(D_DATA.eyeColors);
  demon.hair = rg('hairs');
  demon.hairColor = r(D_DATA.hairColors);
  demon.hairTip = r(D_DATA.hairColors);
  demon.horns = r(D_DATA.horns);
  demon.hornCol = r(D_DATA.hornColors);
  demon.top = rg('tops');
  demon.coat = rg('coats');
  demon.bottom = rg('bottoms');
  demon.shoes = rg('shoes');
  demon.holster = r(D_DATA.holsters);
  demon.gloves = r(D_DATA.gloves);
  demon.shades = r(D_DATA.shades);
  demon.sigil = r(D_DATA.sigils);
  demon.halo = r(D_DATA.halos);
  demon.wings = r(D_DATA.wings);
  demon.tail = r(D_DATA.tails);
  demon.topCol = D_DATA.palette[r(D_DATA.palette)];
  demon.coatCol = D_DATA.palette[r(D_DATA.palette)];
  demon.liningCol = D_DATA.linings[r(D_DATA.linings)];
  demon.botCol = D_DATA.palette[r(D_DATA.palette)];
  saveDemon();
  renderForgeOptions();
  updateFitSummary();
}

export function renderForgeHeader(): void {
  const classesEl = byId('forgeClasses');
  if (classesEl) {
    classesEl.replaceChildren(
      ...(Object.entries(CLASSES) as [ClassId, (typeof CLASSES)[ClassId]][]).map(([id, info]) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'forge-class' + (id === session.selectedClass ? ' chosen' : '');
        button.style.setProperty('--trim', info.accent);
        button.setAttribute('aria-pressed', String(id === session.selectedClass));
        button.textContent = info.name;
        button.addEventListener('click', () => selectClass(id));
        return button;
      }),
    );
  }
  const info = CLASSES[session.selectedClass];
  const roleEl = byId('forgeRole');
  if (roleEl) roleEl.innerHTML = `<b>${info.name}</b><span>${info.desc}</span>`;
  byId('forgePreviewDock')?.style.setProperty('--trim', demon.accent || info.accent);
}

export function renderForgeOptions(): void {
  const el = byId('forgeOpts');
  if (!el) return;
  el.innerHTML = '';

  const addGroup = (title: string, children: HTMLElement[]) => {
    const grp = document.createElement('div');
    grp.className = 'opt-grp';
    const h4 = document.createElement('h4');
    h4.textContent = title;
    const flex = document.createElement('div');
    flex.className = 'opt-flex';
    children.forEach((ch) => flex.appendChild(ch));
    grp.append(h4, flex);
    el.appendChild(grp);
  };

  const makeButtons = (arr: readonly string[], prop: string, cat?: string): HTMLElement[] => {
    const out: HTMLElement[] = [];
    arr.forEach((label, i) => {
      if (cat && !okG(cat, i)) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn sm${demon[prop] === i ? ' selected' : ''}`;
      btn.textContent = label;
      btn.addEventListener('click', () => {
        demon[prop] = i;
        playSfx('ui');
        saveDemon();
        renderForgeOptions();
        updateFitSummary();
      });
      out.push(btn);
    });
    return out;
  };

  const makeSwatches = (arr: readonly (string | SkinTone)[], prop: string, isIdx = true): HTMLElement[] =>
    arr.map((c, i) => {
      const hex = typeof c === 'string' ? c : c.base;
      const sel = isIdx ? demon[prop] === i : demon[prop] === hex;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('aria-label', `${prop} ${i + 1}`);
      btn.title = `${prop} ${i + 1}`;
      btn.className = `swatch${sel ? ' selected' : ''}`;
      btn.style.background = hex;
      btn.addEventListener('click', () => {
        demon[prop] = isIdx ? i : hex;
        playSfx('ui');
        saveDemon();
        renderForgeOptions();
        updateFitSummary();
      });
      return btn;
    });

  const cat = session.forgeCat;
  if (cat === 'regalia') {
    addGroup('Signature gear', makeButtons(REGALIA_NAMES[session.selectedClass], 'regalia'));
    addGroup('Metal & thread', makeSwatches(['#f2b264', '#e54f76', '#ea7552', '#68ded8', '#b38ce9', '#efe2cc', '#94b976'], 'accent', false));
    addGroup('Aura', makeButtons(['None', 'Motes', 'Flares'], 'aura'));
  } else if (cat === 'body') {
    const maleBtn = document.createElement('button');
    maleBtn.type = 'button';
    maleBtn.className = `btn sm${demon.gender === 'male' ? ' selected' : ''}`;
    maleBtn.textContent = 'MALE';
    maleBtn.addEventListener('click', () => setGender('male'));
    const femBtn = document.createElement('button');
    femBtn.type = 'button';
    femBtn.className = `btn sm${demon.gender === 'female' ? ' selected' : ''}`;
    femBtn.textContent = 'FEMALE';
    femBtn.addEventListener('click', () => setGender('female'));
    addGroup('BODY', [maleBtn, femBtn]);
    addGroup('SKIN TONE', makeSwatches(D_DATA.skins, 'skin', true));
    addGroup('EXPRESSION', makeButtons(D_DATA.eyes, 'eye'));
    addGroup('EYE GLOW COLOR', makeSwatches(D_DATA.eyeColors, 'eyeColor', true));
    addGroup('FACE DETAILS / SCARS / PAINT', makeButtons(D_DATA.faceDetails, 'faceDetail'));
    addGroup('EARS', makeButtons(D_DATA.ears, 'ears'));
    addGroup('LIP COLOR', makeSwatches(D_DATA.lipCols, 'lip', true));
    const matchBtn = document.createElement('button');
    matchBtn.type = 'button';
    matchBtn.className = `btn sm${demon.eye2 < 0 ? ' selected' : ''}`;
    matchBtn.textContent = 'MATCH';
    matchBtn.addEventListener('click', () => {
      demon.eye2 = -1;
      playSfx('ui');
      saveDemon();
      renderForgeOptions();
    });
    addGroup('SECOND EYE (HETEROCHROMIA)', [matchBtn, ...makeSwatches(D_DATA.eyeColors, 'eye2', true)]);
  } else if (cat === 'hair') {
    addGroup('HAIRSTYLES', makeButtons(D_DATA.hairs, 'hair', 'hairs'));
    addGroup('MAIN HAIR COLOR', makeSwatches(D_DATA.hairColors, 'hairColor', true));
    addGroup('TIPS / UNDERDYE COLOR', makeSwatches(D_DATA.hairColors, 'hairTip', true));
    addGroup('HORN STYLE (8)', makeButtons(D_DATA.horns, 'horns'));
    addGroup('HORN COLOR', makeSwatches(D_DATA.hornColors, 'hornCol', true));
  } else if (cat === 'tops') {
    addGroup('INNER TOP LAYER', makeButtons(D_DATA.tops, 'top', 'tops'));
    addGroup('INNER TOP COLOR', makeSwatches(D_DATA.palette, 'topCol', false));
  } else if (cat === 'coats') {
    addGroup('OUTERWEAR / COAT LAYER', makeButtons(D_DATA.coats, 'coat', 'coats'));
    addGroup('COAT OUTER COLOR', makeSwatches(D_DATA.palette, 'coatCol', false));
    addGroup('COAT INNER LINING COLOR', makeSwatches(D_DATA.linings, 'liningCol', false));
  } else if (cat === 'bottoms') {
    addGroup('BOTTOMS', makeButtons(D_DATA.bottoms, 'bottom', 'bottoms'));
    addGroup('BOTTOMS COLOR', makeSwatches(D_DATA.palette, 'botCol', false));
    addGroup('FOOTWEAR', makeButtons(D_DATA.shoes, 'shoes', 'shoes'));
    addGroup('FOOTWEAR COLOR', makeSwatches(D_DATA.palette, 'shoeCol', false));
  } else if (cat === 'drip') {
    addGroup('HOLSTERS & BELTS', makeButtons(D_DATA.holsters, 'holster'));
    addGroup('GLOVES & WRAPS', makeButtons(D_DATA.gloves, 'gloves'));
    addGroup('SHADES / VISOR', makeButtons(D_DATA.shades, 'shades'));
    addGroup('TORSO SIGIL TATTOO', makeButtons(D_DATA.sigils, 'sigil'));
    addGroup('SIGIL GLOW COLOR', makeSwatches(D_DATA.linings, 'sigilCol', false));
    addGroup('FLOATING HALO', makeButtons(D_DATA.halos, 'halo'));
    addGroup('HALO COLOR', makeSwatches(D_DATA.linings, 'haloCol', false));
    addGroup('DEMON WINGS', makeButtons(D_DATA.wings, 'wings'));
    addGroup('DEMON TAIL', makeButtons(D_DATA.tails, 'tail'));
  }

  renderForgeHeader();
}

export function setForgeCat(cat: ForgeCategory): void {
  playSfx('ui');
  session.forgeCat = cat;
  document.querySelectorAll<HTMLButtonElement>('#forgeCats button').forEach((b) => {
    const active = b.dataset.forgeCat === cat;
    b.classList.toggle('selected', active);
    if (active && b.scrollIntoView) b.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  });
  renderForgeOptions();
  const opts = byId('forgeOpts');
  if (opts) opts.scrollTop = 0;
}

export function openForge(): void {
  playSfx('ui');
  byId('menuScreen')?.classList.remove('active');
  byId('forgeScreen')?.classList.add('active');
  session.activeScreen = 'forgeScreen';
  syncGenderButtons();
  setForgeCat(session.forgeCat);
  paintTitleScene(byId<HTMLCanvasElement>('forgeScene'), 'forge');
  fitRosterPreviews();
}

export function closeForge(): void {
  playSfx('ui');
  saveDemon();
  byId('forgeScreen')?.classList.remove('active');
  byId('menuScreen')?.classList.add('active');
  session.activeScreen = 'menuScreen';
  updateFitSummary();
  fitRosterPreviews();
}

export function bindForgeEvents(): void {
  byId('forgeDoneBtn')?.addEventListener('click', closeForge);
  byId('forgePoseBtn')?.addEventListener('click', cyclePose);
  byId('zoomModel')?.addEventListener('click', zoomForge);
  byId('randomizeDemonBtn')?.addEventListener('click', randomizeDemon);
  document.querySelectorAll<HTMLButtonElement>('#forgeCats button[data-forge-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.forgeCat as ForgeCategory;
      if (cat) setForgeCat(cat);
    });
  });
}
