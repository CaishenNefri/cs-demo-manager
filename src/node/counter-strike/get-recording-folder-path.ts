import path from 'node:path';
import { Game } from 'csdm/common/types/counter-strike';
import { getCsgoFolderPathOrThrow } from './get-csgo-folder-path';

export async function getRecordingFolderPath(game: Game) {
  const isCsgo = game === Game.CSGO;
  const csgoFolderPath = await getCsgoFolderPathOrThrow(game);
  logger.log(`[Screenshot] CSGO/CS2 folder path: ${csgoFolderPath}`);
  let recordingFolderPath: string;
  if (isCsgo) {
    recordingFolderPath = path.join(csgoFolderPath, 'csgo');
  } else {
    // The "movie" folder is inside our plugin folder
    recordingFolderPath = path.join(csgoFolderPath, 'game', 'csgo', 'csdm', 'movie');
  }
  logger.log(`[Screenshot] Recording folder path resolved to: ${recordingFolderPath}`);

  return recordingFolderPath;
}
