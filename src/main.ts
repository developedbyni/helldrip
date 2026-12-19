import './styles/index.css';
import { initPlatform } from './game/platform';
import { bindAudioLifecycle } from './game/audio/sfx';

import { drawSleeveArt } from './game/art/glyphs';
import { drawHiBitDemon } from './game/art/roster';
import { buildAllSprites } from './game/art/sprites';
import { buildAllTextures } from './game/art/textures';
import { bindMusicAutoStart, syncMusicSwitch } from './game/audio/music';
import { fixGender } from './game/state';
import { bindForgeEvents, renderForgeHeader, syncGenderButtons, updateFitSummary } from './game/ui/forge';
import { byId } from './game/ui/hud';
import { bindInputEvents } from './game/ui/input';
import { animateMenu, bindMenuEvents, renderClassCards, selectDiff, updateNavSummary } from './game/ui/menu';
import { bindModalEvents } from './game/ui/modals';

function bootstrap(): void {
  initPlatform();
  bindAudioLifecycle();
  buildAllTextures();
  buildAllSprites();

  fixGender();
  syncGenderButtons();
  updateFitSummary();
  renderClassCards();
  selectDiff('normal', false);

  bindMenuEvents();
  bindForgeEvents();
  bindModalEvents(updateNavSummary);
  bindInputEvents();
  bindMusicAutoStart();
  syncMusicSwitch();

  drawSleeveArt();
  renderForgeHeader();
  drawHiBitDemon(byId<HTMLCanvasElement>('menuDemonCanvas'), 0);
  requestAnimationFrame(animateMenu);
}

bootstrap();
