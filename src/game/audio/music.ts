import { arena } from '../world/arenas';
import { run } from '../engine/run';
import { TRACK_FILES, TRACK_NAMES, TRACK_SAMPLES } from '../config';
import { rt, session, settings } from '../state';
import type { MusicSession } from '../types';
import { audioOutput, getAudioContext, initAudio, playSfx } from './sfx';

const sessions = new Map<'menu' | 'combat', MusicSession>();
const decoded = new Map<number, Promise<AudioBuffer>>();
const rawCache = new Map<number, Promise<ArrayBuffer>>();

function fetchTrackBytes(index: number): Promise<ArrayBuffer> {
  let req = rawCache.get(index);
  if (!req) {
    const url = new URL(`./audio/${TRACK_FILES[index]}`, document.baseURI).href;
    req = fetch(url).then((res) => {
      if (!res.ok) throw new Error(`Track fetch failed: ${res.status}`);
      return res.arrayBuffer();
    });
    rawCache.set(index, req);
    req.catch(() => {
      if (rawCache.get(index) === req) rawCache.delete(index);
    });
  }
  return req.then((buf) => buf.slice(0));
}

function loadTrack(index: number): Promise<AudioBuffer> {
  const ac = getAudioContext();
  if (!ac) return Promise.reject(new Error('AudioContext unavailable'));
  let result = decoded.get(index);
  if (result) {
    decoded.delete(index);
    decoded.set(index, result);
    return result;
  }
  result = fetchTrackBytes(index).then((bytes) => ac.decodeAudioData(bytes));
  decoded.set(index, result);
  if (decoded.size > 2) {
    const oldest = decoded.keys().next().value;
    if (oldest !== undefined) decoded.delete(oldest);
  }
  result.catch(() => {
    if (decoded.get(index) === result) decoded.delete(index);
  });
  return result;
}

function retire(voice: MusicSession['voice']): void {
  const ac = getAudioContext();
  if (!voice || !ac) return;
  const now = ac.currentTime;
  voice.gain.gain.cancelScheduledValues(now);
  voice.gain.gain.setTargetAtTime(0, now, 0.025);
  voice.source.stop(now + 0.14);
}

function gainFor(kind: 'menu' | 'combat'): number {
  const volume = Math.max(0, Math.min(1, settings.musVol));
  if (kind === 'combat' && (!rt.gameRunning || rt.gamePaused)) return rt.gameRunning&&run.slots?volume*.22:0;
  const intensity=Math.min(1,run.combo*0.14+rt.enemies.length*0.045+(rt.bossEntity?0.55:0));
  return volume * (kind === 'menu' ? 0.64 : 0.45+intensity*0.24);
}

function selectTrack(sess: MusicSession, index: number): void {
  const ac = getAudioContext();
  if (!ac || sess.index === index) return;
  sess.index = index;
  const revision = ++sess.revision;
  loadTrack(index)
    .then((buffer) => {
      const ctx = getAudioContext();
      if (!ctx || sessions.get(sess.kind) !== sess || revision !== sess.revision) return;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      const desired = TRACK_SAMPLES[index] / 44100;
      const surplus = Math.max(0, buffer.duration - desired);
      let trim = 0;
      if (surplus > 0.003) {
        const channel = buffer.getChannelData(0);
        const limit = Math.min(channel.length, Math.floor(Math.min(0.045, surplus) * buffer.sampleRate));
        let sample = 0;
        while (sample < limit && Math.abs(channel[sample]) < 0.0003) sample++;
        trim = sample / buffer.sampleRate;
      }
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = trim;
      source.loopEnd = Math.min(buffer.duration, trim + desired);
      if(sess.kind==='combat') {
        const filter=ctx.createBiquadFilter();
        filter.type='lowpass';
        filter.Q.value=0.25;
        filter.frequency.value=16500;
        source.connect(filter);
        filter.connect(gain);
        const shape=()=>{
          if (sess.voice?.source!==source || !sessions.has('combat')) return;
          const cutoff=rt.gamePaused?1250:rt.bossEntity||run.combo>=3?18000:rt.enemies.length?9200:3200;
          filter.frequency.setTargetAtTime(cutoff,ctx.currentTime,0.25);
        };
        const timer=setInterval(shape,200);
        source.onended=()=>{clearInterval(timer);filter.disconnect();};
      } else source.connect(gain);
      gain.connect(audioOutput(ctx));
      gain.gain.setValueAtTime(0, now);
      gain.gain.setTargetAtTime(gainFor(sess.kind), now, 0.032);
      source.addEventListener('ended', () => {
        source.disconnect();
        gain.disconnect();
      });
      source.start(now, trim);
      retire(sess.voice);
      sess.voice = { source, gain };
    })
    .catch(() => {
      if (sess.revision === revision) sess.index = -1;
    });
}

function beginSession(kind: 'menu' | 'combat', index: number): void {
  initAudio();
  const ac = getAudioContext();
  if (!ac) return;
  let sess = sessions.get(kind);
  if (!sess) {
    sess = { kind, index: -1, revision: 0, voice: null, timer: null };
    sessions.set(kind, sess);
    sess.timer = setInterval(() => {
      const ctx = getAudioContext();
      if (sess && sess.voice && ctx) {
        sess.voice.gain.gain.setTargetAtTime(gainFor(kind), ctx.currentTime, 0.035);
      }
    }, 100);
    if (kind === 'menu') session.mm = sess;
    else session.gm = sess;
  }
  selectTrack(sess, index);
}

function endSession(kind: 'menu' | 'combat'): void {
  const sess = sessions.get(kind);
  if (!sess) return;
  sessions.delete(kind);
  sess.revision++;
  if (sess.timer) clearInterval(sess.timer);
  retire(sess.voice);
  if (kind === 'menu') session.mm = null;
  else session.gm = null;
}

export function autoTrack(): number {
  if (session.trackSel > 0) return session.trackSel;
  if (session.selectedMode === 'survival') return rt.wave%arena.rounds===0?4:1+arena.id;
  if (session.selectedMode === 'escort') return [2, 1, 3, 4][(rt.payload.cp || 0) % 4];
  return 1 + ((rt.wave - 1 + (session.selectedMode === 'protect' ? 2 : 0)) % 4);
}

export function syncMusicSwitch(): void {
  const button = document.getElementById('musicSwitch');
  if (!button) return;
  const playing = Boolean(session.mm && settings.musVol > 0);
  const label = playing ? 'Mute music' : 'Play music';
  button.setAttribute('aria-label', label);
  const span = button.querySelector('span');
  if (span) span.textContent = label;
  button.classList.toggle('is-playing', playing);
}

export function menuMusicStart(): void {
  if (session.activeScreen !== 'gameScreen' && settings.musVol > 0) {
    beginSession('menu', session.trackSel || 0);
  }
  syncMusicSwitch();
}

export function menuMusicStop(): void {
  endSession('menu');
}

export function setTrack(index: number): void {
  session.curTrack = Math.max(0, Math.min(4, index | 0));
  if (session.gm) selectTrack(session.gm, session.curTrack);
}

export function startMusic(): void {
  endSession('menu');
  session.curTrack = autoTrack();
  beginSession('combat', session.curTrack);
}

export function stopMusic(): void {
  endSession('combat');
  session.curTrack = 0;
}

export function cycleTrack(): void {
  session.trackSel = (session.trackSel + 1) % TRACK_NAMES.length;
  const btn = document.getElementById('trackBtn');
  if (btn) btn.textContent = TRACK_NAMES[session.trackSel];
  playSfx('ui');
  if (session.gm) setTrack(autoTrack());
  if (session.mm) selectTrack(session.mm, session.trackSel || 0);
}

export function changeMusicVolume(volume: number): void {
  settings.musVol = Math.max(0, Math.min(1, volume));
  if (settings.musVol > 0) {
    session.rememberedMusicVolume = settings.musVol;
    if (session.activeScreen !== 'gameScreen') menuMusicStart();
  } else if (session.mm) {
    menuMusicStop();
  }
  const slider = document.getElementById('musicVolume') as HTMLInputElement | null;
  if (slider) slider.value = String(Math.round(settings.musVol * 100));
  syncMusicSwitch();
}

export function toggleMenuMusic(): void {
  changeMusicVolume(session.mm && settings.musVol > 0 ? 0 : session.rememberedMusicVolume);
}

export function bindMusicAutoStart(): void {
  for (const ev of ['pointerdown', 'keydown', 'touchstart'] as const) {
    window.addEventListener(
      ev,
      (e) => {
        const target = e.target as HTMLElement | null;
        if (session.activeScreen === 'gameScreen' || target?.closest?.('#musicSwitch')) return;
        menuMusicStart();
      },
      { passive: true },
    );
  }
}
