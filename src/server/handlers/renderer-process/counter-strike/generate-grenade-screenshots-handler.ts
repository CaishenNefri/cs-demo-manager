import { watchGrenadeScreenshots } from 'csdm/node/counter-strike/launcher/watch-grenade-screenshots';
import { handleWatchDemoError, onGameStart } from 'csdm/server/counter-strike';
import type { GenerateGrenadeScreenshotsPayload } from 'csdm/common/types/grenade-screenshot';

export type { GenerateGrenadeScreenshotsPayload };

export async function generateGrenadeScreenshotsHandler(payload: GenerateGrenadeScreenshotsPayload) {
  logger.log('[GrenadeScreenshot] generateGrenadeScreenshotsHandler called');
  logger.log('[GrenadeScreenshot] Payload:', payload);
  try {
    const outputPaths = await watchGrenadeScreenshots({
      ...payload,
      onGameStart,
    });
    logger.log('[GrenadeScreenshot] Generation complete, output paths:', outputPaths);

    return outputPaths;
  } catch (error) {
    logger.error('[GrenadeScreenshot] Error in generateGrenadeScreenshotsHandler:', error);
    return handleWatchDemoError(error, payload.demoPath, 'Error generating grenade screenshots');
  }
}
