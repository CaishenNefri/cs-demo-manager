import path from 'node:path';
import { execFile } from 'node:child_process';
import fs from 'fs-extra';
import { glob } from 'csdm/node/filesystem/glob';
import { Game } from 'csdm/common/types/counter-strike';
import { getRecordingFolderPath } from 'csdm/node/counter-strike/get-recording-folder-path';
import { getFfmpegExecutablePath } from 'csdm/node/video/ffmpeg/ffmpeg-location';
import { isFfmpegInstalled } from 'csdm/node/video/ffmpeg/is-ffmpeg-installed';
import { getGrenadeScreenshotName } from './generate-grenade-screenshots';

async function findScreenshotFile(recordingFolderPaths: string[], name: string): Promise<string | undefined> {
  for (const folderPath of recordingFolderPaths) {
    const files = await glob(`**/${name}*.jpg`, {
      cwd: folderPath,
      followSymbolicLinks: false,
      absolute: true,
      onlyFiles: true,
    });
    if (files.length > 0) {
      return files[0];
    }
  }
  return undefined;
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
  logger.log('[GrenadeScreenshot] Starting mergeGrenadeScreenshots');
  logger.log(`[GrenadeScreenshot] Demo path: ${demoPath}`);
  logger.log(`[GrenadeScreenshot] Grenade count: ${grenadeCount}`);
  
  const ffmpegInstalled = await isFfmpegInstalled();
  logger.log(`[GrenadeScreenshot] FFmpeg installed: ${ffmpegInstalled}`);
  if (!ffmpegInstalled) {
    logger.warn('[GrenadeScreenshot] FFmpeg is not installed, skipping grenade screenshot merge');
    return [];
  }

  const ffmpegPath = await getFfmpegExecutablePath();
  logger.log(`[GrenadeScreenshot] FFmpeg path: ${ffmpegPath}`);
  
  const demoFolderPath = path.dirname(demoPath);
  const demoBaseName = path.basename(demoPath, path.extname(demoPath));
  logger.log(`[GrenadeScreenshot] Demo folder: ${demoFolderPath}`);
  logger.log(`[GrenadeScreenshot] Demo base name: ${demoBaseName}`);
  
  const recordingFolderPath = await getRecordingFolderPath(Game.CS2);
  const alternativeRecordingFolderPath = recordingFolderPath.replace(/csdm\/movie$/, 'movie');
  
  // Search in multiple possible locations:
  // 1. Demo folder (where the demo file is)
  // 2. csdm/movie folder (original expected location)
  // 3. csgo/movie folder (since Armory update)
  const searchFolders = [demoFolderPath, recordingFolderPath, alternativeRecordingFolderPath];
  logger.log(`[GrenadeScreenshot] Search folders:`, searchFolders);
  
  // List all JPG and TGA files in each folder for debugging
  for (const folder of searchFolders) {
    const jpgFiles = await glob('**/*.jpg', {
      cwd: folder,
      followSymbolicLinks: false,
      absolute: true,
      onlyFiles: true,
    });
    const tgaFiles = await glob('**/*.tga', {
      cwd: folder,
      followSymbolicLinks: false,
      absolute: true,
      onlyFiles: true,
    });
    logger.log(`[GrenadeScreenshot] JPG files in ${folder}:`, jpgFiles);
    logger.log(`[GrenadeScreenshot] TGA files in ${folder}:`, tgaFiles);
  }
  
  const outputPaths: string[] = [];

  for (let i = 0; i < grenadeCount; i++) {
    logger.log(`[GrenadeScreenshot] Processing grenade ${i}/${grenadeCount - 1}`);
    
    const povName = getGrenadeScreenshotName(i, 'pov');
    const thirdName = getGrenadeScreenshotName(i, 'third');
    const overheadName = getGrenadeScreenshotName(i, 'overhead');
    logger.log(`[GrenadeScreenshot] Looking for files: ${povName}, ${thirdName}, ${overheadName}`);

    const povPath = await findScreenshotFile(searchFolders, povName);
    const thirdPath = await findScreenshotFile(searchFolders, thirdName);
    const overheadPath = await findScreenshotFile(searchFolders, overheadName);
    logger.log(`[GrenadeScreenshot] Found POV: ${povPath || 'NOT FOUND'}`);
    logger.log(`[GrenadeScreenshot] Found Third: ${thirdPath || 'NOT FOUND'}`);
    logger.log(`[GrenadeScreenshot] Found Overhead: ${overheadPath || 'NOT FOUND'}`);

    if (!povPath || !thirdPath || !overheadPath) {
      logger.warn(`[GrenadeScreenshot] Missing screenshot files for grenade ${i}, skipping merge`);
      continue;
    }

    const outputPath = path.join(demoFolderPath, `${demoBaseName}_grenade_${i}.jpg`);
    logger.log(`[GrenadeScreenshot] Output path for grenade ${i}: ${outputPath}`);

    try {
      await mergeImagesWithFfmpeg(ffmpegPath, povPath, thirdPath, overheadPath, outputPath);
      logger.log(`[GrenadeScreenshot] Successfully merged screenshots for grenade ${i}`);
      outputPaths.push(outputPath);
    } catch (error) {
      logger.error(`[GrenadeScreenshot] Failed to merge screenshots for grenade ${i}`);
      logger.error(error);
    }

    // Clean up individual screenshot files
    await Promise.all([fs.remove(povPath), fs.remove(thirdPath), fs.remove(overheadPath)]);
  }

  return outputPaths;
}
