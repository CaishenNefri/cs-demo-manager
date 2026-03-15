import { capturePlayerView } from 'csdm/node/counter-strike/launcher/capture-player-view';
import { handleError } from '../../handle-error';
import type { Game } from 'csdm/common/types/counter-strike';

export async function capturePlayerViewHandler(game: Game) {
  logger.log(`[Screenshot] capturePlayerViewHandler called for game: ${game}`);
  try {
    const result = await capturePlayerView(game);
    logger.log('[Screenshot] capturePlayerViewHandler succeeded, result:', result);
    return result;
  } catch (error) {
    logger.error('[Screenshot] capturePlayerViewHandler error:', error);
    return handleError(error, 'Error while capturing player view');
  }
}
