import React from 'react';
import { Trans } from '@lingui/react/macro';
import { ContextMenuItem } from 'csdm/ui/components/context-menu/context-menu-item';
import { ContextMenu } from 'csdm/ui/components/context-menu/context-menu';
import type { GrenadeThrow } from 'csdm/common/types/grenade-throw';
import { useCurrentMatch } from '../../use-current-match';
import { isCounterStrikeStartable } from 'csdm/ui/hooks/use-counter-strike';
import { Game } from 'csdm/common/types/counter-strike';

type Props = {
  grenadesThrow: GrenadeThrow[];
  onWatchClick: () => Promise<void>;
  onGenerateScreenshotsClick: () => Promise<void>;
};

export function GrenadesFinderContextMenu({ grenadesThrow, onWatchClick, onGenerateScreenshotsClick }: Props) {
  const match = useCurrentMatch();
  const onCopyPositionClick = () => {
    if (grenadesThrow.length === 0 || grenadesThrow[0].positions.length === 0) {
      return;
    }

    const grenadeThrow = grenadesThrow[0];
    const [firstPosition] = grenadeThrow.positions;
    const command = `setpos ${firstPosition.x} ${firstPosition.y} ${firstPosition.z}; setang ${grenadeThrow.throwerPitch} ${grenadeThrow.throwerYaw}`;
    navigator.clipboard.writeText(command);
  };

  return (
    <ContextMenu>
      {grenadesThrow.length === 1 && (
        <ContextMenuItem onClick={onCopyPositionClick}>
          {<Trans context="Context menu">Copy position</Trans>}
        </ContextMenuItem>
      )}
      {grenadesThrow.length === 1 && isCounterStrikeStartable(match.game) && (
        <ContextMenuItem onClick={onWatchClick}>{<Trans context="Context menu">Watch</Trans>}</ContextMenuItem>
      )}
      {grenadesThrow.length > 0 && match.game === Game.CS2 && (
        <ContextMenuItem onClick={onGenerateScreenshotsClick}>
          {<Trans context="Context menu">Generate screenshots</Trans>}
        </ContextMenuItem>
      )}
    </ContextMenu>
  );
}
