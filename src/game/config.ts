import type {
  CheckpointDef,
  ClassConfig,
  ClassId,
  DemonLook,
  DifficultyConfig,
  DifficultyId,
  ResolutionPreset,
  SkinTone,
  WeaponConfig,
} from './types';

export const RES_LIST: ResolutionPreset[] = [
  { w: 320, h: 180 },
  { w: 480, h: 270 },
  { w: 640, h: 360 },
];

export const DIFFS: Record<DifficultyId, DifficultyConfig> = {
  easy: { name: 'EASY (MORTAL)', eSpd: 0.65, eHp: 0.68, eDmg: 0.5, eRate: 0.72, coins: 1.25, orbChance: 0.22, elites: 0 },
  normal: { name: 'NORMAL (DAMNED)', eSpd: 1.0, eHp: 1.0, eDmg: 1.0, eRate: 1.0, coins: 1.0, orbChance: 0.16, elites: 0 },
  hard: { name: 'HARD (INFERNAL)', eSpd: 1.24, eHp: 1.48, eDmg: 1.55, eRate: 1.25, coins: 1.3, orbChance: 0.15, elites: 1 },
  nightmare: { name: 'NIGHTMARE (APOCALYPSE)', eSpd: 1.4, eHp: 1.95, eDmg: 2.15, eRate: 1.45, coins: 1.6, orbChance: 0.18, elites: 2 },
};

export const CLASSES: Record<ClassId, ClassConfig> = {
  demon: {
    name: 'DEMON',
    pre: 0,
    desc: 'Quick reloads. Deadeye refills your magazine and quickens your trigger for four seconds.',
    power: 'Deadeye',
    cooldown: 18,
    accent: '#f2b264',
  },
  vampire: {
    name: 'VAMPIRE',
    pre: 1,
    desc: 'Recover health with each kill. Blood Rite siphons nearby foes in sight.',
    power: 'Blood Rite',
    cooldown: 20,
    accent: '#e54f76',
  },
  oni: {
    name: 'ONI',
    pre: 2,
    desc: 'Begin with reinforced armor. Iron Roar staggers nearby foes and restores your guard.',
    power: 'Iron Roar',
    cooldown: 22,
    accent: '#ea7552',
  },
  djinn: {
    name: 'DJINN',
    pre: 3,
    desc: 'Move swiftly on smokeless flame. Slipstream grants a brief burst of speed and protection.',
    power: 'Slipstream',
    cooldown: 16,
    accent: '#68ded8',
  },
};

export const WEAPONS: WeaponConfig[] = [
  { id: 0, name: 'HELLHOUND .666', short: '.666', cost: 0, ammoCost: 0, dmg: 40, rate: 0.34, spread: 0.025, pellets: 1, mag: 6, relTime: 1.1, range: 22, sfx: 'revolver', col: '#f06648', inf: true, kick: 0.022 },
  { id: 1, name: 'BRIMSTONE DB', short: 'DB', cost: 120, ammoCost: 50, dmg: 19, rate: 0.78, spread: 0.13, pellets: 8, mag: 2, relTime: 1.25, range: 14, sfx: 'shotgun', col: '#eab973', kick: 0.062 },
  { id: 2, name: 'IRON FANG SMG', short: 'SMG', cost: 240, ammoCost: 75, dmg: 16, rate: 0.1, spread: 0.055, pellets: 1, mag: 32, relTime: 1.3, range: 18, sfx: 'smg', col: '#d9986c', kick: 0.012 },
  { id: 3, name: 'SERAPH RIFLE', short: 'RIFLE', cost: 400, ammoCost: 95, dmg: 34, rate: 0.19, spread: 0.022, pellets: 1, mag: 24, relTime: 1.5, range: 24, sfx: 'rifle', col: '#67bfd4', kick: 0.026 },
  { id: 4, name: 'DEVASTATOR', short: 'DEV', cost: 650, ammoCost: 130, dmg: 155, rate: 0.95, spread: 0.01, pellets: 1, mag: 4, relTime: 1.85, range: 26, sfx: 'rocket', col: '#f0463c', proj: true, kick: 0.08 },
];

export const TRACK_NAMES = ['AUTO', 'BLOOD RITUAL', 'HELLFIRE RIDE', 'FALLEN CHOIR', 'DOOM MARCH'] as const;

export const TRACK_FILES = [
  'title-theme.mp3',
  'blood-ritual.mp3',
  'hellfire-ride.mp3',
  'fallen-choir.mp3',
  'doom-march.mp3',
] as const;

export const TRACK_SAMPLES = [1245176, 641455, 549818, 592112, 784000] as const;

export const CPS: CheckpointDef[] = [
  { x: 10, n: 'BRIDGE ENTRANCE' },
  { x: 20, n: 'SEAL GATE' },
  { x: 30, n: 'BROKEN SPAN' },
  { x: 33, n: 'ASCENSION GATE' },
];

export const BOSS_VARIANTS: readonly [string, 'nova' | 'dash' | 'summon', string | null][] = [
  ['ARCHANGEL MALAKIEL', 'nova', null],
  ['AZRAEL, PALE SERAPH', 'dash', 'rgba(103,191,212,.34)'],
  ['GABRIEL THE HOLLOW', 'summon', 'rgba(168,118,196,.34)'],
  ['URIEL, ASH SERAPH', 'nova', 'rgba(240,118,52,.34)'],
];

export const SLOT_COST = 60;
export const REEL_SYMBOLS = ['COINS', 'AMMO', 'REPAIR', 'WARD'] as const;
export const REEL_ICONS = ['◈', '▮', '✚', '◆'] as const;
export const REEL_COLORS = ['#f5cb6e', '#f08f62', '#83d9a3', '#67bfd4'] as const;

export const D_DATA = {
  skins: [
    { n: 'Obsidian', hi: '#5a506e', base: '#3a324a', sh1: '#231d30', sh2: '#120e1a' },
    { n: 'Crimson', hi: '#f2576e', base: '#c92440', sh1: '#8c1227', sh2: '#520715' },
    { n: 'Ashen Pale', hi: '#e6e0eb', base: '#bfb6c7', sh1: '#8f8599', sh2: '#5c5466' },
    { n: 'Warm Bronze', hi: '#de9d6a', base: '#b37140', sh1: '#7d4822', sh2: '#4d2810' },
    { n: 'Deep Ebony', hi: '#82553f', base: '#593423', sh1: '#381e12', sh2: '#210f08' },
    { n: 'Porcelain', hi: '#fff3f6', base: '#ebd5dc', sh1: '#bfa5ae', sh2: '#8a6f78' },
    { n: 'Lilac Abyss', hi: '#c294e3', base: '#905fb5', sh1: '#633982', sh2: '#3b1d52' },
    { n: 'Terracotta', hi: '#d97659', base: '#ad4d34', sh1: '#782e1d', sh2: '#4a180d' },
    { n: 'Sand', hi: '#f2d3b3', base: '#cfa780', sh1: '#9c7552', sh2: '#694a30' },
    { n: 'Bone', hi: '#fcf9f2', base: '#e3dccf', sh1: '#b5ada0', sh2: '#7d766b' },
  ] as SkinTone[],
  eyes: ['Cold Glare', 'Cocky Smirk', 'Feral Grin', 'Stoic', 'Battle Scowl', 'Siren Gaze'],
  faceDetails: ['None', 'Nose & Cheek Scar', 'Nose Bandage', 'Under-Eye Runes', 'Demon Fangs', 'Piercings', 'Tear Streaks', 'Ash War Paint', 'Hellglow Cracks'],
  ears: ['Round', 'Pointed', 'Long Swept', 'Spiked Fins'],
  lipCols: ['#6b5a73', '#a8203e', '#4a0d1c', '#1a1220', '#8f4dff', '#d99b26', '#f0e6d8'],
  eyeColors: ['#f5c542', '#ff2a4b', '#4dd2ff', '#c66bff', '#5cff8d', '#ff7b29', '#ffffff', '#ff5ca8'],
  hairs: [
    'Windswept Wolf Cut', 'Layered Shag', 'Curtain Mullet', 'Messy Spiky Fringe',
    'Razor Hime Cut', 'Slick Back Undercut', 'High Ponytail', 'Twin Tails',
    'Braided Locs', 'Long Flowing', 'Messy Bob', 'Rebel Spikes',
    'Buzz Cut', 'Side Part Fade', 'Pixie Cut', 'Braided Crown',
  ],
  hairColors: ['#d8d4de', '#14111a', '#c91835', '#f5f0fa', '#ff4da6', '#8f4dff', '#d99b26', '#3d5a80', '#265c4b', '#5e3422', '#ff6b2b', '#4d1933'],
  horns: ['Swept Demon', 'Short Oni', 'Twisted Ram', 'Jagged Crown', 'Broken Horn', 'Tall Spire', 'Curved Bull', 'None'],
  hornColors: ['#1d1626', '#8a1428', '#e3dccf', '#d99b26', '#4a1d6b'],
  tops: ['Bare Chest', 'Compression Shirt', 'Cropped Hoodie', 'Distressed Mesh', 'Oversized Graphic Tee', 'Tactical Corset/Harness', 'Ribbed Tank', 'High-Neck Techwear', 'Sleeveless Muscle Tee', 'Henley Shirt', 'Halter Crop Top', 'Off-Shoulder Knit', 'Bandeau Wrap'],
  coats: ['None', 'Draped Off-Shoulder Trench', 'Cropped Leather Biker', 'Oversized Bomber', 'Techwear Parka', 'Tattered Demon Cloak', 'Open Flannel', 'Fur-Trimmed Vest', 'Cathedral Tailcoat', 'Lace Shrug', 'Cape Mantle', 'Varsity Jacket', 'Pauldron Jacket'],
  bottoms: ['Bootcut Jeans', 'Baggy Wide-Leg Jeans', 'Stacked Sweatpants', 'Tactical Cargo Pants', 'Strapped Leather Pants', 'Pleated Skirt + Thigh-Highs', 'Tech Joggers', 'Ripped Jeans', 'Tailored Slacks', 'Mini Skirt', 'Biker Shorts', 'Long Slit Skirt', 'Cargo Shorts', 'Hellfire Flares'],
  shoes: ['Chunky Platform Boots', 'Combat Boots', 'High-Top Sneakers', 'Street Runners', 'Demon Greaves', 'Bandaged Barefoot', 'Stiletto Boots', 'Heeled Thigh Boots', 'Dress Loafers', 'Spiked Sabatons'],
  holsters: ['Dual Gun Holster + Thigh Straps', 'Studded Chain Belt', 'Layered Silver Chains', 'None'],
  gloves: ['Fingerless Tactical Gloves', 'Bandaged Hand Wraps', 'None'],
  shades: ['None', 'Cyber Visor', 'Red Tinted Shades'],
  sigils: ['None', 'Cursed Maw Emblem', 'Glowing Hell Runes', 'Flame Scars', 'Shackled Chains'],
  halos: ['Shattered Spiked Halo', 'Bleeding Ring', 'Crown Halo', 'Twin Rings', 'None'],
  wings: ['None', 'Demon Bat', 'Torn Fallen Feathers', 'Skeletal', 'Hellfire Energy'],
  tails: ['Spade Demon', 'Spiked', 'Whip', 'None'],
  palette: ['#181520', '#2b2430', '#a8132e', '#ebe6f0', '#253954', '#491d5e', '#264232', '#d96b1c', '#5e3b28', '#8a95a8'],
  linings: ['#ff6b2b', '#e6193c', '#f5c542', '#b84dff', '#4dd2ff', '#ebe6f0', '#181520'],
};

export const REGALIA_NAMES: Record<ClassId, [string, string, string]> = {
  demon: ['Cinderbrand', 'Azazel', 'Hellforged'],
  vampire: ['Blood Court', 'Nightwing', 'Mourning Lace'],
  oni: ['Iron Guard', 'War Mask', 'Festival Cord'],
  djinn: ['Ember Vessel', 'Brass Court', 'Starfire'],
};

export const D_GEN: Record<string, string> = {
  hairs: 'uummfmufuffmmmff',
  tops: 'uufuufuummfff',
  coats: 'uuuuuumumffum',
  bottoms: 'uuuuufuumfffmu',
  shoes: 'uuuuuuffmm',
};

export const D_PROP: Record<string, keyof typeof D_DATA> = {
  hair: 'hairs',
  top: 'tops',
  coat: 'coats',
  bottom: 'bottoms',
  shoes: 'shoes',
};

export const COMMON_LOOK: DemonLook = {
  gender: 'male',
  skin: 0,
  eye: 0,
  faceDetail: 1,
  eyeColor: 0,
  eye2: -1,
  lip: 0,
  ears: 0,
  hair: 0,
  hairColor: 0,
  hairTip: 1,
  horns: 0,
  hornCol: 0,
  top: 0,
  coat: 1,
  bottom: 0,
  shoes: 0,
  holster: 0,
  gloves: 0,
  shades: 0,
  sigil: 1,
  sigilCol: '#f5c542',
  halo: 0,
  haloCol: '#18121f',
  wings: 0,
  tail: 0,
  topCol: '#181520',
  coatCol: '#24202b',
  liningCol: '#ff6b2b',
  botCol: '#1d1b24',
  shoeCol: '#14101c',
};

export const PRESETS: Partial<DemonLook>[] = [
  {
    gender: 'male', skin: 2, eye: 0, faceDetail: 1, eyeColor: 1, hair: 0, hairColor: 1, hairTip: 1,
    horns: 0, hornCol: 2, top: 0, coat: 1, bottom: 0, shoes: 1, holster: 0, gloves: 0, shades: 0,
    sigil: 1, sigilCol: '#f5c542', halo: 4, haloCol: '#18121f', wings: 0, tail: 0,
    topCol: '#181520', coatCol: '#652e3d', liningCol: '#efb46b', botCol: '#1d1b24', shoeCol: '#14101c',
  },
  {
    gender: 'female', skin: 5, eye: 5, faceDetail: 4, eyeColor: 1, hair: 9, hairColor: 1, hairTip: 2,
    horns: 7, hornCol: 0, top: 5, coat: 8, bottom: 8, shoes: 7, holster: 1, gloves: 0, shades: 0,
    sigil: 2, sigilCol: '#e6193c', halo: 4, haloCol: '#ff2a4b', wings: 1, tail: 3,
    topCol: '#181520', coatCol: '#4d1933', liningCol: '#d64d68', botCol: '#181520', shoeCol: '#14101c',
  },
  {
    gender: 'male', skin: 1, eye: 1, faceDetail: 4, eyeColor: 1, hair: 11, hairColor: 1, hairTip: 6,
    horns: 1, hornCol: 2, top: 1, coat: 12, bottom: 3, shoes: 4, holster: 2, gloves: 1, shades: 0,
    sigil: 3, sigilCol: '#ff6b2b', halo: 4, haloCol: '#f5c542', wings: 0, tail: 3,
    topCol: '#ebe6f0', coatCol: '#253954', liningCol: '#ed704c', botCol: '#253954', shoeCol: '#ebe6f0',
  },
  {
    gender: 'female', skin: 6, eye: 0, faceDetail: 5, eyeColor: 2, hair: 6, hairColor: 7, hairTip: 5,
    horns: 7, hornCol: 4, top: 7, coat: 10, bottom: 13, shoes: 0, holster: 0, gloves: 0, shades: 0,
    sigil: 4, sigilCol: '#4dd2ff', halo: 4, haloCol: '#4dd2ff', wings: 0, tail: 3,
    topCol: '#181520', coatCol: '#264746', liningCol: '#58dacf', botCol: '#253954', shoeCol: '#181520',
  },
];
