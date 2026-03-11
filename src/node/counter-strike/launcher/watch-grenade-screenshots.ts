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
  const checksum = await getDemoChecksumFromDemoPath(demoPath);
  const players = await fetchMatchPlayersSlots(checksum);

  await deleteJsonActionsFile(demoPath);
  await createGrenadeScreenshotsJsonFile({
    demoPath,
    tickrate,
    grenades,
    players,
  });

  await startCounterStrike({
    demoPath,
    game: Game.CS2,
    onGameStart,
  });

  // Game has exited at this point — merge screenshots
  const outputPaths = await mergeGrenadeScreenshots({
    demoPath,
    grenadeCount: grenades.length,
  });

  return outputPaths;
}
