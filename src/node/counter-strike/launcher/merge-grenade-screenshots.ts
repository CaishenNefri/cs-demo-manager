import path from 'node:path';
import { execFile } from 'node:child_process';
import fs from 'fs-extra';
import { glob } from 'csdm/node/filesystem/glob';
import { Game } from 'csdm/common/types/counter-strike';
import { getRecordingFolderPath } from 'csdm/node/counter-strike/get-recording-folder-path';
import { getFfmpegExecutablePath } from 'csdm/node/video/ffmpeg/ffmpeg-location';
import { isFfmpegInstalled } from 'csdm/node/video/ffmpeg/is-ffmpeg-installed';
import { getGrenadeScreenshotName } from './generate-grenade-screenshots';

async function findScreenshotFile(recordingFolderPath: string, name: string): Promise<string | undefined> {
  const files = await glob(`**/${name}*.jpg`, {
    cwd: recordingFolderPath,
    followSymbolicLinks: false,
    absolute: true,
    onlyFiles: true,
  });

  return files[0];
}

function mergeImagesWithFfmpeg(
  ffmpegPath: string,
  povPath: string,
  thirdPath: string,
  overheadPath: string,
  outputPath: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    // Stack images horizontally: [POV | Third Person | Overhead]
    const args = [
      '-y',
      '-i',
      povPath,
      '-i',
      thirdPath,
      '-i',
      overheadPath,
      '-filter_complex',
      '[0][1][2]hstack=inputs=3',
      outputPath,
    ];

    execFile(ffmpegPath, args, (error: Error | null) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

type Options = {
  demoPath: string;
  grenadeCount: number;
};

export async function mergeGrenadeScreenshots({ demoPath, grenadeCount }: Options): Promise<string[]> {
  const ffmpegInstalled = await isFfmpegInstalled();
  if (!ffmpegInstalled) {
    logger.warn('FFmpeg is not installed, skipping grenade screenshot merge');
    return [];
  }

  const ffmpegPath = await getFfmpegExecutablePath();
  const recordingFolderPath = await getRecordingFolderPath(Game.CS2);
  const demoFolderPath = path.dirname(demoPath);
  const demoBaseName = path.basename(demoPath, path.extname(demoPath));
  const outputPaths: string[] = [];

  for (let i = 0; i < grenadeCount; i++) {
    const povName = getGrenadeScreenshotName(i, 'pov');
    const thirdName = getGrenadeScreenshotName(i, 'third');
    const overheadName = getGrenadeScreenshotName(i, 'overhead');

    const povPath = await findScreenshotFile(recordingFolderPath, povName);
    const thirdPath = await findScreenshotFile(recordingFolderPath, thirdName);
    const overheadPath = await findScreenshotFile(recordingFolderPath, overheadName);

    if (!povPath || !thirdPath || !overheadPath) {
      logger.warn(`Missing screenshot files for grenade ${i}, skipping merge`);
      continue;
    }

    const outputPath = path.join(demoFolderPath, `${demoBaseName}_grenade_${i}.jpg`);

    try {
      await mergeImagesWithFfmpeg(ffmpegPath, povPath, thirdPath, overheadPath, outputPath);
      outputPaths.push(outputPath);
    } catch (error) {
      logger.error(`Failed to merge screenshots for grenade ${i}`);
      logger.error(error);
    }

    // Clean up individual screenshot files
    await Promise.all([fs.remove(povPath), fs.remove(thirdPath), fs.remove(overheadPath)]);
  }

  return outputPaths;
}
