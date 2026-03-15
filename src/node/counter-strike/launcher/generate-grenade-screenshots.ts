import path from 'node:path';
import { JSONActionsFileGenerator } from 'csdm/node/counter-strike/json-actions-file/json-actions-file-generator';
import { Game } from 'csdm/common/types/counter-strike';
import type { GrenadeScreenshotRequest } from 'csdm/common/types/grenade-screenshot';
import type { PlayerWatchInfo } from 'csdm/common/types/player-watch-info';

const CAMERA_DISTANCE_BEHIND = 200;
const CAMERA_HEIGHT_OFFSET_BEHIND = 80;
const OVERHEAD_CAMERA_HEIGHT = 500;
const OVERHEAD_CAMERA_PITCH = -90;

function computeOppositeCamera(grenade: GrenadeScreenshotRequest) {
  const yawRadians = (grenade.throwerYaw * Math.PI) / 180;
  // Position camera in front of where the player is looking (so it sees the player's face)
  const x = grenade.throwPosition.x + Math.cos(yawRadians) * CAMERA_DISTANCE_BEHIND;
  const y = grenade.throwPosition.y + Math.sin(yawRadians) * CAMERA_DISTANCE_BEHIND;
  const z = grenade.throwPosition.z + CAMERA_HEIGHT_OFFSET_BEHIND;
  // Yaw rotated 180° to face back at the player
  const yaw = grenade.throwerYaw + 180;
  const pitch = 0;

  return { x, y, z, yaw, pitch };
}

function computeOverheadCamera(grenade: GrenadeScreenshotRequest) {
  return {
    x: grenade.landingPosition.x,
    y: grenade.landingPosition.y,
    z: grenade.landingPosition.z + OVERHEAD_CAMERA_HEIGHT,
    yaw: 0,
    pitch: OVERHEAD_CAMERA_PITCH,
  };
}

export function getGrenadeScreenshotName(grenadeIndex: number, viewType: 'pov' | 'third' | 'overhead') {
  return `grenade_${grenadeIndex}_${viewType}`;
}

type Options = {
  demoPath: string;
  tickrate: number;
  grenades: GrenadeScreenshotRequest[];
  players: PlayerWatchInfo[];
};

export async function createGrenadeScreenshotsJsonFile({ demoPath, tickrate, grenades, players }: Options) {
  logger.log('[GrenadeScreenshot] Creating JSON actions file');
  logger.log(`[GrenadeScreenshot] Demo path: ${demoPath}`);
  logger.log(`[GrenadeScreenshot] Tickrate: ${tickrate}, rounded: ${Math.round(tickrate)}`);
  logger.log(`[GrenadeScreenshot] Grenades:`, grenades);
  
  const json = new JSONActionsFileGenerator(demoPath, Game.CS2);
  const roundedTickrate = Math.round(tickrate);

  // Set movie output folder to the demo folder so screenshots are saved there
  const demoFolderPath = path.dirname(demoPath);
  json.addExecCommand(1, 'sv_cheats 1');
  json.addExecCommand(1, `movie_folder "${demoFolderPath}"`);

  for (let i = 0; i < grenades.length; i++) {
    const grenade = grenades[i];

    // --- Sequence 1: POV screenshot (first person view of the thrower) ---
    {
      const setupTick = Math.max(1, grenade.throwTick - roundedTickrate);
      json.addGoToTick(1, Math.max(1, setupTick - 1));
      json.addPausePlayback(Math.max(1, grenade.throwTick - 4));

      // Set first-person spectator mode on the thrower
      json.addExecCommand(setupTick, 'spec_mode 1');
      const player = players.find((p) => p.steamId === grenade.throwerSteamId);
      if (player) {
        json.addSpecPlayer(setupTick, player.slot);
      }

      // Take screenshot
      const screenshotName = getGrenadeScreenshotName(grenade.grenadeIndex, 'pov');
      logger.log(`[GrenadeScreenshot] Adding POV screenshot command: startmovie ${screenshotName} jpg at tick ${grenade.throwTick}`);
      json.addExecCommand(grenade.throwTick, `startmovie ${screenshotName} jpg`);
      json.addExecCommand(grenade.throwTick + 1, 'endmovie');
      json.addGoToNextSequence(grenade.throwTick + 2);
    }

    // --- Sequence 2: Third-person opposite view ---
    {
      const setupTick = Math.max(1, grenade.throwTick - roundedTickrate);
      json.addGoToTick(1, Math.max(1, setupTick - 1));
      json.addPausePlayback(Math.max(1, grenade.throwTick - 4));

      const camera = computeOppositeCamera(grenade);
      json.addFocusCamera(setupTick, camera);

      const screenshotName = getGrenadeScreenshotName(grenade.grenadeIndex, 'third');
      logger.log(`[GrenadeScreenshot] Adding THIRD screenshot command: startmovie ${screenshotName} jpg at tick ${grenade.throwTick}`);
      json.addExecCommand(grenade.throwTick, `startmovie ${screenshotName} jpg`);
      json.addExecCommand(grenade.throwTick + 1, 'endmovie');
      json.addGoToNextSequence(grenade.throwTick + 2);
    }

    // --- Sequence 3: Overhead view at the landing position ---
    {
      const setupTick = Math.max(1, grenade.throwTick - roundedTickrate);
      json.addGoToTick(1, Math.max(1, setupTick - 1));
      json.addPausePlayback(Math.max(1, grenade.throwTick - 4));

      const camera = computeOverheadCamera(grenade);
      json.addFocusCamera(setupTick, camera);

      const screenshotName = getGrenadeScreenshotName(grenade.grenadeIndex, 'overhead');
      logger.log(`[GrenadeScreenshot] Adding OVERHEAD screenshot command: startmovie ${screenshotName} jpg at tick ${grenade.throwTick}`);
      json.addExecCommand(grenade.throwTick, `startmovie ${screenshotName} jpg`);
      json.addExecCommand(grenade.throwTick + 1, 'endmovie');

      const isLastGrenade = i === grenades.length - 1;
      if (isLastGrenade) {
        json.addExecCommand(grenade.throwTick + roundedTickrate, 'quit');
      } else {
        json.addGoToNextSequence(grenade.throwTick + 2);
      }
    }
  }

  logger.log(`[GrenadeScreenshot] Writing JSON actions file...`);
  await json.write();
  logger.log(`[GrenadeScreenshot] JSON actions file written to: ${demoPath}.json`);
}
