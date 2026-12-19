export type GameMode = 'survival' | 'protect' | 'escort';
export type DifficultyId = 'easy' | 'normal' | 'hard' | 'nightmare';
export type ClassId = 'demon' | 'vampire' | 'oni' | 'djinn';
export type ScreenId = 'menuScreen' | 'forgeScreen' | 'gameScreen';
export type Gender = 'male' | 'female';
export type ForgeCategory = 'regalia' | 'body' | 'hair' | 'tops' | 'coats' | 'bottoms' | 'drip';
export type PortraitReaction = 'normal' | 'hurt' | 'shoot';

export interface ResolutionPreset {
  w: number;
  h: number;
}

export interface GameSettings {
  resIdx: number;
  sens: number;
  invertY: boolean;
  sfxVol: number;
  musVol: number;
  touchMode: boolean;
  fovDeg: number;
}

export interface DifficultyConfig {
  name: string;
  eSpd: number;
  eHp: number;
  eDmg: number;
  eRate: number;
  coins: number;
  orbChance: number;
  elites: number;
}

export interface ClassConfig {
  name: string;
  pre: number;
  desc: string;
  power: string;
  cooldown: number;
  accent: string;
}

export interface WeaponConfig {
  id: number;
  name: string;
  short: string;
  cost: number;
  ammoCost: number;
  dmg: number;
  rate: number;
  spread: number;
  pellets: number;
  mag: number;
  relTime: number;
  range: number;
  sfx: string;
  col: string;
  inf?: boolean;
  proj?: boolean;
  kick: number;
}

export interface SkinTone {
  n: string;
  hi: string;
  base: string;
  sh1: string;
  sh2: string;
}

export interface DemonLook {
  gender: Gender;
  skin: number;
  eye: number;
  faceDetail: number;
  eyeColor: number;
  eye2: number;
  lip: number;
  ears: number;
  hair: number;
  hairColor: number;
  hairTip: number;
  horns: number;
  hornCol: number;
  top: number;
  coat: number;
  bottom: number;
  shoes: number;
  holster: number;
  gloves: number;
  shades: number;
  sigil: number;
  sigilCol: string;
  halo: number;
  haloCol: string;
  wings: number;
  tail: number;
  topCol: string;
  coatCol: string;
  liningCol: string;
  botCol: string;
  shoeCol: string;
  regalia?: number;
  accent?: string;
  aura?: number;
  [key: string]: string | number | undefined;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vz: number;
  fz: number;
  angle: number;
  pitch: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  coins: number;
  kills: number;
  bob: number;
  bobT: number;
  abilCd: number;
  deadeyeTime: number;
  rampageTime: number;
  dashTime: number;
  shadowBoost: number;
  fovK: number;
}

export type EnemyType = 'cherub' | 'lancer' | 'ophanim' | 'inquisitor' | 'boss';

export interface EnemyEntity {
  type: EnemyType;
  spr?: string;
  name?: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  spd: number;
  dmg: number;
  range: number;
  rate: number;
  coins: number;
  sz: number;
  cd: number;
  windup: number;
  pain: number;
  age: number;
  taunt?: number;
  wing?: number;
  chargeAngle?: number;
  chargeTime?: number;
  cover?: number;
  evade?: number;
  huntsHuman?: boolean;
  orbitDir?: number;
  abil?: 'nova' | 'dash' | 'summon';
  at?: number;
  enr?: number;
  dash?: number;
  dh?: number;
  _m?: number;
  _px?: number;
  _py?: number;
}

export interface ProjectileEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fromPlayer: boolean;
  dmg: number;
  ownerName?: string;
  col?: string;
  rocket?: boolean;
  reflected?: boolean;
  life?: number;
}

export interface PickupEntity {
  x: number;
  y: number;
  type: 'coin' | 'orb' | 'hp' | 'armor';
  val?: number;
}

export interface StationEntity {
  x: number;
  y: number;
  type: 'wep' | 'shrine';
  wepId?: number;
}

export interface PropEntity {
  x: number;
  y: number;
}

export interface PylonEntity {
  x: number;
  y: number;
  z: number;
  hp: number;
}

export interface RelicState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}

export interface PayloadState {
  x: number;
  y: number;
  targetX: number;
  state: string;
  bossSpawned: boolean;
  lockDone: boolean;
  cp: number;
  hp: number;
  maxHp: number;
  ward: number;
  quiet: number;
  down: boolean;
  spawnSerial: number;
  bossDead: boolean;
}

export interface DoorState {
  x: number;
  y: number;
  id: number;
  st: number;
  o: number;
  t: number;
}

export interface LevelItem {
  x: number;
  y: number;
  t: 'a' | 'm' | 'h' | 'H';
  got: number;
  tmp?: number;
  _s?: number;
}

export interface GibDecal {
  x: number;
  y: number;
  o: number;
}

export interface DecorProp {
  x: number;
  y: number;
}

export interface LevelOverlayState {
  doors: DoorState[];
  items: LevelItem[];
  seen: number[][];
  fH: number[][];
  stair: Record<string, number>;
  sec: number;
  t: number;
  pain: number;
  grin: number;
  lastHp: number;
  map: boolean;
  gibs: GibDecal[];
  decor: DecorProp[];
}

export interface ParticleEntity {
  k: 'd' | 'c';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  rest?: number;
  sz?: number;
  col?: string;
  img?: HTMLCanvasElement;
  sx?: number;
  sy?: number;
  cw?: number;
  ch?: number;
  w?: number;
  h?: number;
  bn?: number;
}

export interface CorpseEntity {
  x: number;
  y: number;
  key: string;
  sz: number;
  z0: number;
  t: number;
  dir: number;
  mode: 'gib' | 'fall';
  big: boolean;
}

export interface FxState {
  parts: ParticleEntity[];
  corpses: CorpseEntity[];
  grin: number;
  mini: number;
  bl: Record<string, HTMLCanvasElement>;
  ks: number;
  kt: number;
  flash: number;
  shake: number;
  ladders: unknown[];
  edges: unknown[];
  td: number;
  cl: unknown;
  pp: PickupEntity[] | null;
}

export interface ShellCasing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  col: string;
}

export interface DeathDrop {
  delay: number;
  speed: number;
  tail: number;
}

export interface DeathSequenceState {
  active: boolean;
  t: number;
  dur: number;
  tiltDir: number;
  startZ: number;
  startPitch: number;
  title: string;
  cause: string;
  isConvoy: boolean;
  shownLedger: boolean;
  drops: DeathDrop[];
}

export interface RewardSpinState {
  round: number;
  major: boolean;
  paid: boolean;
  elapsed: number;
  rolled: number[];
  targets: number[];
  starts: number[];
  stops: number;
  awarded: boolean;
  lastTick: number;
  stopTimes: [number, number, number];
}

export interface MusicSession {
  kind: 'menu' | 'combat';
  index: number;
  revision: number;
  voice: { source: AudioBufferSourceNode; gain: GainNode } | null;
  timer: ReturnType<typeof setInterval> | null;
}

export interface CheckpointDef {
  x: number;
  n: string;
}

export interface SkillMods {
  dmg: number;
  rel: number;
  fir: number;
  crit: number;
  spd: number;
  dr: number;
  coins: number;
  orbBonus: number;
  cdMult: number;
}
