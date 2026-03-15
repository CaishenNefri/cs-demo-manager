import fs from 'fs-extra';
import { getFfmpegExecutablePath } from './ffmpeg-location';

export async function isFfmpegInstalled(): Promise<boolean> {
  const ffmpegExecutablePath = await getFfmpegExecutablePath();
  logger.log(`[FFmpeg] Checking if FFmpeg exists at: ${ffmpegExecutablePath}`);
  const ffmpegExecutableExists = await fs.pathExists(ffmpegExecutablePath);
  logger.log(`[FFmpeg] FFmpeg exists: ${ffmpegExecutableExists}`);

  return ffmpegExecutableExists;
}
