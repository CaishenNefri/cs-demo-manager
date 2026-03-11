import { watchGrenadeScreenshots } from 'csdm/node/counter-strike/launcher/watch-grenade-screenshots';
import { handleWatchDemoError, onGameStart } from 'csdm/server/counter-strike';
import type { GenerateGrenadeScreenshotsPayload } from 'csdm/common/types/grenade-screenshot';

export type { GenerateGrenadeScreenshotsPayload };

export async function generateGrenadeScreenshotsHandler(payload: GenerateGrenadeScreenshotsPayload) {
  try {
    const outputPaths = await watchGrenadeScreenshots({
      ...payload,
      onGameStart,
    });

    return outputPaths;
  } catch (error) {
    return handleWatchDemoError(error, payload.demoPath, 'Error generating grenade screenshots');
  }
}
