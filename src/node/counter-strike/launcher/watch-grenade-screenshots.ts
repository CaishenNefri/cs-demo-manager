import { startCounterStrike } from './start-counter-strike';
import { deleteJsonActionsFile } from '../json-actions-file/delete-json-actions-file';
import { getDemoChecksumFromDemoPath } from 'csdm/node/demo/get-demo-checksum-from-demo-path';
import { fetchMatchPlayersSlots } from 'csdm/node/database/match/fetch-match-players-slots';
import { Game } from 'csdm/common/types/counter-strike';
import { createGrenadeScreenshotsJsonFile } from './generate-grenade-screenshots';
import { mergeGrenadeScreenshots } from './merge-grenade-screenshots';
import type { GenerateGrenadeScreenshotsPayload } from 'csdm/common/types/grenade-screenshot';

type Options = GenerateGrenadeScreenshotsPayload & {
  onGameStart: () => void;
};

export async function watchGrenadeScreenshots({ demoPath, tickrate, grenades, onGameStart }: Options) {
  logger.log('[GrenadeScreenshot] Starting watchGrenadeScreenshots');
  logger.log(`[GrenadeScreenshot] Demo path: ${demoPath}`);
  logger.log(`[GrenadeScreenshot] Tickrate: ${tickrate}`);
  logger.log(`[GrenadeScreenshot] Number of grenades: ${grenades.length}`);
  
  const checksum = await getDemoChecksumFromDemoPath(demoPath);
  logger.log(`[GrenadeScreenshot] Demo checksum: ${checksum}`);
  
  const players = await fetchMatchPlayersSlots(checksum);
  logger.log(`[GrenadeScreenshot] Found ${players.length} players`);

  await deleteJsonActionsFile(demoPath);
  logger.log('[GrenadeScreenshot] Deleted previous JSON actions file');
  
  await createGrenadeScreenshotsJsonFile({
    demoPath,
    tickrate,
    grenades,
    players,
  });
  logger.log('[GrenadeScreenshot] Created JSON actions file for grenade screenshots');

  logger.log('[GrenadeScreenshot] Starting Counter-Strike...');
  await startCounterStrike({
    demoPath,
    game: Game.CS2,
    onGameStart,
  });
  logger.log('[GrenadeScreenshot] Counter-Strike has exited');

  // Wait a moment for filesystem to sync
  logger.log('[GrenadeScreenshot] Waiting 2 seconds for filesystem to sync...');
  await new Promise((resolve) => setTimeout(resolve, 2000));

  // Game has exited at this point — merge screenshots
  logger.log('[GrenadeScreenshot] Starting screenshot merge...');
  const outputPaths = await mergeGrenadeScreenshots({
    demoPath,
    grenadeCount: grenades.length,
  });
  logger.log(`[GrenadeScreenshot] Merge complete, output paths:`, outputPaths);

  return outputPaths;
}
