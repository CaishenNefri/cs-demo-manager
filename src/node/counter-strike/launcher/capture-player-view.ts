import fs from 'fs-extra';
import { GameClientMessageName } from 'csdm/server/game-client-message-name';
import { GameServerMessageName } from 'csdm/server/game-server-message-name';
import { sendMessageToGame } from 'csdm/server/counter-strike';
import { assertCounterStrikeIsRunning } from '../assert-counter-strike-is-running';
import { getRecordingFolderPath } from '../get-recording-folder-path';
import { Game } from 'csdm/common/types/counter-strike';
import { glob } from 'csdm/node/filesystem/glob';
import { RawFilesNotFoundError } from 'csdm/node/video/errors/raw-files-not-found';
import { lastArrayItem } from 'csdm/common/array/last-array-item';

type CapturePlayerViewCS2 = {
  game: typeof Game.CS2;
  screenshotPath: string;
};

type CapturePlayerViewCSGO = {
  game: typeof Game.CSGO;
  screenshotPath: string;
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
};

export type CapturePlayerViewPayload = CapturePlayerViewCS2 | CapturePlayerViewCSGO;

function assertScreenshotFilesNotEmpty(paths: string[]) {
  if (paths.length === 0) {
    logger.error('[Screenshot] No screenshot files found in recording folder');
    throw new RawFilesNotFoundError();
  }
}
async function assertRecordingFolderExists(folderPath: string) {
  const exists = await fs.pathExists(folderPath);
  if (!exists) {
    logger.error(`[Screenshot] Recording folder does not exist: ${folderPath}`);
    throw new RawFilesNotFoundError();
  }
}

async function deleteScreenshotFiles(game: Game, recordingFolderPath: string) {
  logger.log(`[Screenshot] Deleting previous screenshot files for game: ${game}`);
  if (game === Game.CSGO) {
    const images = await glob(`**/csdmcamera*.jpg`, {
      cwd: recordingFolderPath,
      followSymbolicLinks: false,
      absolute: true,
      onlyFiles: true,
    });
    logger.log(`[Screenshot] Found ${images.length} old screenshot(s) to delete:`, images);
    await Promise.all(images.map((imagePath) => fs.remove(imagePath)));
  } else {
    logger.log(`[Screenshot] Removing CS2 recording folder: ${recordingFolderPath}`);
    await fs.remove(recordingFolderPath);
  }
}

// Retrieves the local player's current coordinates and captures a screenshot of the in‑game view.
// It requires the game to have been launched from CS:DM.
//
// Coordinate retrieval differs between CS2 and CS:GO:
// - CS2:
//   * The CS2 plugin executes the "getposcopy" command.
//   * The UI then reads the coordinates from the clipboard.
// - CS:GO:
//   * The CS:GO plugin uses game interfaces to retrieve the coordinates.
//   * The coordinates are sent back to the app.
//
// In both games, the screenshot is produced by running the "startmovie"/"endmovie" commands from the plugin,
// and the app then selects the last screenshot file generated in the recording folder.
// For CS:GO this could also be done via the "screenshot" command or an internal interface call, but to keep the
// behavior consistent between both games and maintain a single code path, we use the same method.
export async function capturePlayerView(game: Game): Promise<CapturePlayerViewPayload> {
  logger.log(`[Screenshot] Starting capturePlayerView for game: ${game}`);
  await assertCounterStrikeIsRunning();
  logger.log('[Screenshot] Counter-Strike is running');
  const recordingFolderPath = await getRecordingFolderPath(game);
  logger.log(`[Screenshot] Recording folder path: ${recordingFolderPath}`);
  await deleteScreenshotFiles(game, recordingFolderPath);
  logger.log('[Screenshot] Previous screenshot files deleted');

  return new Promise<CapturePlayerViewPayload>((resolve, reject) => {
    logger.log('[Screenshot] Sending CapturePlayerView message to game');
    sendMessageToGame({
      message: {
        name: GameServerMessageName.CapturePlayerView,
        payload: null,
      },
      responseMessageName: GameClientMessageName.CapturePlayerViewResult,
      onResponse: async (coordinates) => {
        logger.log('[Screenshot] Received response from game, coordinates:', coordinates);
        try {
          await assertRecordingFolderExists(recordingFolderPath);
          logger.log('[Screenshot] Recording folder exists');
          const screenshotImages = await glob('**/csdmcamera*.jpg', {
            cwd: recordingFolderPath,
            followSymbolicLinks: false,
            absolute: true,
            onlyFiles: true,
          });
          logger.log(`[Screenshot] Found ${screenshotImages.length} screenshot image(s):`, screenshotImages);
          assertScreenshotFilesNotEmpty(screenshotImages);
          const screenshotPath = lastArrayItem(screenshotImages);
          logger.log(`[Screenshot] Selected screenshot path: ${screenshotPath}`);
          if (game === Game.CSGO) {
            if (!coordinates) {
              logger.error('[Screenshot] No coordinates received from CSGO');
              return reject(new Error('No coordinates received from the game'));
            }
            logger.log('[Screenshot] CSGO capture successful with coordinates:', coordinates);
            return resolve({
              game: Game.CSGO,
              screenshotPath,
              ...coordinates,
            });
          }
          logger.log(`[Screenshot] CS2 capture successful, screenshot path: ${screenshotPath}`);
          return resolve({
            game: Game.CS2,
            screenshotPath,
          });
        } catch (error) {
          logger.error('[Screenshot] Error during capture:', error);
          reject(error);
        }
      },
    }).catch(reject);
  });
}
