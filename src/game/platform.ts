/// <reference types="vite/client" />

import { setHostMuted } from './audio/sfx';
import { rt, settings } from './state';

export const onCrazyGames = import.meta.env.MODE === 'crazygames';

interface HostSettings {
  muteAudio?: boolean;
}

interface CrazySDK {
  init(): Promise<void>;
  game: {
    gameplayStart(): void;
    gameplayStop(): void;
    settings: HostSettings;
    addSettingsChangeListener(listener: (next: HostSettings) => void): void;
  };
  user: { systemInfo?: { device?: { type?: string } } };
}

let host: CrazySDK['game'] | undefined;
let playing = false;
let touchOverride = false;

// Reconcile the current state even if the SDK arrives after the first Play click.
export function syncGameplay(): void {
  const active = rt.gameRunning && !rt.gamePaused && !document.hidden;
  if (!host || playing === active) return;
  playing = active;
  try {
    if (active) host.gameplayStart();
    else host.gameplayStop();
  } catch (error) {
    console.warn('CrazyGames gameplay event unavailable', error);
  }
}

export function syncControls(): void {
  const touch = settings.touchMode;
  const btn = document.getElementById('touchBtn');
  if (btn) btn.textContent = touch ? 'ON' : 'OFF';
  document.getElementById('touchLayer')?.classList.toggle('active', touch && rt.gameRunning);
  const hint = document.getElementById('lockHint');
  if (hint) hint.style.display = touch || document.pointerLockElement || !rt.gameRunning ? 'none' : '';
}

export function toggleTouchMode(): void {
  touchOverride = true;
  settings.touchMode = !settings.touchMode;
  syncControls();
}

function applySettings(next: HostSettings): void {
  setHostMuted(Boolean(next?.muteAudio));
}

async function connect(): Promise<void> {
  const sdk = (window as Window & { CrazyGames?: { SDK: CrazySDK } }).CrazyGames?.SDK;
  if (!sdk) return;
  await sdk.init();
  host = sdk.game;
  syncGameplay();
  applySettings(host.settings);
  host.addSettingsChangeListener(applySettings);
  const device = sdk.user?.systemInfo?.device?.type;
  if (!touchOverride && (device === 'desktop' || device === 'mobile' || device === 'tablet')) {
    settings.touchMode = device !== 'desktop';
    syncControls();
  }
}

export function initPlatform(): void {
  if (!onCrazyGames) return;
  // Never block the title screen on a third-party network request.
  const script = document.createElement('script');
  script.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
  script.async = true;
  script.onload = () => {
    connect().catch((error) => console.warn('CrazyGames SDK unavailable', error));
  };
  document.head.appendChild(script);
}
