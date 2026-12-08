import { CLASSES, COMMON_LOOK, D_DATA, D_GEN, D_PROP, PRESETS } from './config';
import type {
  ClassId,
  DeathSequenceState,
  DemonLook,
  DifficultyId,
  EnemyEntity,
  ForgeCategory,
  FxState,
  GameMode,
  GameSettings,
  LevelOverlayState,
  MusicSession,
  PayloadState,
  PickupEntity,
  PlayerState,
  PortraitReaction,
  ProjectileEntity,
  PropEntity,
  PylonEntity,
  RelicState,
  RewardSpinState,
  ScreenId,
  ShellCasing,
  StationEntity,
} from './types';

export const settings: GameSettings = {
  resIdx: window.innerWidth >= 900 ? 2 : 1,
  sens: 0.0032,
  invertY: false,
  sfxVol: 0.8,
  musVol: 0.45,
  touchMode: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
  fovDeg: 60,
};

export interface SessionState {
  selectedMode: GameMode;
  selectedDiff: DifficultyId;
  selectedClass: ClassId;
  activeScreen: ScreenId;
  demonPose: number;
  forgeCat: ForgeCategory;
  rememberedMusicVolume: number;
  trackSel: number;
  curTrack: number;
  gm: MusicSession | null;
  mm: MusicSession | null;
}

export const session: SessionState = {
  selectedMode: 'survival',
  selectedDiff: 'normal',
  selectedClass: 'demon',
  activeScreen: 'menuScreen',
  demonPose: 0,
  forgeCat: 'regalia',
  rememberedMusicVolume: 0.45,
  trackSel: 0,
  curTrack: 0,
  gm: null,
  mm: null,
};

export const classLooks: Partial<Record<ClassId, DemonLook>> = {};
export let demon: DemonLook = { ...COMMON_LOOK };

export function setDemon(next: DemonLook): void {
  demon = next;
}

export function chosenLook(key: ClassId): DemonLook {
  const cls = CLASSES[key];
  return {
    ...COMMON_LOOK,
    ...PRESETS[cls.pre],
    eye2: -1,
    regalia: key === 'demon' ? 1 : 0,
    accent: cls.accent,
    aura: 1,
    ...classLooks[key],
  };
}

export function loadSavedLooks(): void {
  try {
    const book = JSON.parse(localStorage.getItem('helldrip.forge.v1') || 'null');
    if (book && typeof book.looks === 'object' && book.looks) {
      const looks = { ...book.looks } as Record<string, DemonLook>;
      if (looks.gunslinger && !looks.demon) looks.demon = looks.gunslinger;
      delete looks.gunslinger;
      for (const k of Object.keys(looks) as ClassId[]) {
        if (Object.hasOwn(CLASSES, k)) classLooks[k] = looks[k];
      }
      const current = book.selectedClass === 'gunslinger' ? 'demon' : book.selectedClass;
      if (current && Object.hasOwn(CLASSES, current)) {
        session.selectedClass = current as ClassId;
      }
    } else {
      const legacy = JSON.parse(localStorage.getItem('helldrip_demon_v4') || 'null');
      if (legacy) classLooks.demon = legacy as DemonLook;
    }
  } catch {
    // Ignore unavailable or corrupted local storage
  }
  demon = chosenLook(session.selectedClass);
}

export function saveDemon(): void {
  classLooks[session.selectedClass] = { ...demon };
  try {
    localStorage.setItem(
      'helldrip.forge.v1',
      JSON.stringify({ selectedClass: session.selectedClass, looks: classLooks }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function okG(cat: string, i: number): boolean {
  const g = (D_GEN[cat] || '')[i] || 'u';
  return g === 'u' || (g === 'm') === (demon.gender === 'male');
}

export function fixGender(): void {
  for (const p of Object.keys(D_PROP)) {
    const cat = D_PROP[p];
    const arr = D_DATA[cat];
    const n = arr.length;
    const val = Number(demon[p]);
    if (!(val >= 0 && val < n) || !okG(cat, val)) {
      const found = [...Array(n).keys()].find((i) => okG(cat, i));
      demon[p] = Math.max(0, found ?? 0);
    }
  }
}

export function shadeHex(hex: string, amt: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, (n >> 16) + amt));
  const g = Math.min(255, Math.max(0, ((n >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

export function createInitialPlayer(): PlayerState {
  return {
    x: 18,
    y: 18,
    z: 0,
    vz: 0,
    fz: 0,
    angle: 0,
    pitch: 0,
    vx: 0,
    vy: 0,
    hp: 100,
    maxHp: 100,
    armor: 50,
    maxArmor: 100,
    coins: 0,
    kills: 0,
    bob: 0,
    bobT: 0,
    abilCd: 0,
    deadeyeTime: 0,
    rampageTime: 0,
    dashTime: 0,
    shadowBoost: 0,
    fovK: 0,
  };
}

export function createInitialPayload(): PayloadState {
  return {
    x: 4.5,
    y: 14,
    targetX: 40,
    state: 'moving',
    bossSpawned: false,
    lockDone: false,
    cp: 0,
    hp: 120,
    maxHp: 120,
    ward: 60,
    quiet: 0,
    down: false,
    spawnSerial: 0,
    bossDead: false,
  };
}

export interface WorldState {
  wallMap: number[][];
  floorMap: number[][];
  ceilMap: number[][];
  stations: StationEntity[];
  props: PropEntity[];
  lightMap: Float32Array;
  flickerMap: Uint8Array;
  lightW: number;
  lightH: number;
  dO: Float32Array;
}

export const world: WorldState = {
  wallMap: [],
  floorMap: [],
  ceilMap: [],
  stations: [],
  props: [],
  lightMap: new Float32Array(1),
  flickerMap: new Uint8Array(1),
  lightW: 1,
  lightH: 1,
  dO: new Float32Array(1),
};

export const lv: LevelOverlayState = {
  doors: [],
  items: [],
  seen: [],
  fH: [],
  stair: {},
  sec: 0,
  t: 0,
  pain: 0,
  grin: 0,
  lastHp: 100,
  map: false,
  gibs: [],
  decor: [],
};

export const fx: FxState = {
  parts: [],
  corpses: [],
  grin: 0,
  mini: 0,
  bl: {},
  ks: 0,
  kt: 0,
  flash: 0,
  shake: 0,
  ladders: [],
  edges: [],
  td: 0,
  cl: null,
  pp: null,
};

export interface RuntimeState {
  gameRunning: boolean;
  gamePaused: boolean;
  frameTicket: number;
  frameImg: ImageData | null;
  frameBuf32: Uint32Array | null;
  zB: Float32Array;
  player: PlayerState;
  skills: Record<string, number>;
  skillPoints: number;
  ownedWeps: boolean[];
  wepMag: number[];
  wepRes: number[];
  curWep: number;
  reloadTimer: number;
  reloadStage: number;
  shootCd: number;
  muzzleFlash: number;
  wepKick: number;
  fireHeld: boolean;
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  pickups: PickupEntity[];
  pylons: PylonEntity[];
  spawnQueue: Array<'cherub' | 'lancer' | 'ophanim' | 'inquisitor' | 'boss'>;
  spawnTimer: number;
  escortTimer: number;
  keys: Record<string, boolean>;
  lastTime: number;
  wave: number;
  waveTimer: number;
  relic: RelicState;
  blastTimer: number;
  blastState: number;
  payload: PayloadState;
  bossEntity: EnemyEntity | null;
  nearStation: StationEntity | null;
  dmgFlash: number;
  hitMarker: number;
  critMarker: number;
  portraitReact: PortraitReaction;
  portraitTimer: number;
  portraitLook: number;
  runElapsed: number;
  lastKiller: string;
  hitStop: number;
  recoilPitch: number;
  swayX: number;
  swayY: number;
  shells: ShellCasing[];
  prevCoinsHud: number;
  hitDirTimer: number;
  hitDirSide: 'L' | 'R' | 'B';
  deathSeq: DeathSequenceState;
  rewardSpin: RewardSpinState | null;
  pendingWaveSlot: number | null;
  lastRewardWave: number;
  stBarBg: HTMLCanvasElement | null;
  stCoinPulse: number;
  stCoinDeltaTxt: string;
  stCoinDeltaCol: string;
  flowP: Int16Array | null;
  flowR: Int16Array | null;
  flowHuman: Int16Array | null;
  flowT: number;
  nextGuide: number;
  joyVec: { x: number; y: number };
  joySprint: boolean;
  isDragLook: boolean;
  lastMX: number;
  lastMY: number;
}

export const rt: RuntimeState = {
  gameRunning: false,
  gamePaused: false,
  frameTicket: 0,
  frameImg: null,
  frameBuf32: null,
  zB: new Float32Array(640),
  player: createInitialPlayer(),
  skills: {},
  skillPoints: 0,
  ownedWeps: [true, false, false, false, false],
  wepMag: [6, 2, 32, 24, 4],
  wepRes: [Infinity, 16, 128, 72, 12],
  curWep: 0,
  reloadTimer: 0,
  reloadStage: 0,
  shootCd: 0,
  muzzleFlash: 0,
  wepKick: 0,
  fireHeld: false,
  enemies: [],
  projectiles: [],
  pickups: [],
  pylons: [],
  spawnQueue: [],
  spawnTimer: 0,
  escortTimer: 2,
  keys: {},
  lastTime: 0,
  wave: 1,
  waveTimer: 0,
  relic: { x: 18, y: 18, hp: 650, maxHp: 650 },
  blastTimer: 22,
  blastState: 0,
  payload: createInitialPayload(),
  bossEntity: null,
  nearStation: null,
  dmgFlash: 0,
  hitMarker: 0,
  critMarker: 0,
  portraitReact: 'normal',
  portraitTimer: 0,
  portraitLook: 0,
  runElapsed: 0,
  lastKiller: '',
  hitStop: 0,
  recoilPitch: 0,
  swayX: 0,
  swayY: 0,
  shells: [],
  prevCoinsHud: -1,
  hitDirTimer: 0,
  hitDirSide: 'B',
  deathSeq: {
    active: false,
    t: 0,
    dur: 2.35,
    tiltDir: 1,
    startZ: 0,
    startPitch: 0,
    title: '',
    cause: '',
    isConvoy: false,
    shownLedger: false,
    drops: [],
  },
  rewardSpin: null,
  pendingWaveSlot: null,
  lastRewardWave: 0,
  stBarBg: null,
  stCoinPulse: 0,
  stCoinDeltaTxt: '',
  stCoinDeltaCol: '#8be8a7',
  flowP: null,
  flowR: null,
  flowHuman: null,
  flowT: 0,
  nextGuide: 0,
  joyVec: { x: 0, y: 0 },
  joySprint: false,
  isDragLook: false,
  lastMX: 0,
  lastMY: 0,
};

loadSavedLooks();
