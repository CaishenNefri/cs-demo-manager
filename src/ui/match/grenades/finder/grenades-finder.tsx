import React, { useRef } from 'react';
import type { Map } from 'csdm/common/types/map';
import { GrenadeNameSelect } from './grenade-name-select';
import type { GrenadeThrow } from 'csdm/common/types/grenade-throw';
import { useFilteredGrenadesThrow } from './use-filtered-grenades-throw';
import { FinderRoundsSelect } from './rounds-select';
import { FinderPlayerSelect } from './players-select';
import { useBuildGrenadeDrawings } from './drawing/build-grenade-drawings';
import { drawGrenadeDrawings } from './drawing/draw-grenade-drawings';
import { GrenadesFinderContextMenu } from './context-menu';
import { FinderSideSelect } from './side-select';
import { useCounterStrike } from 'csdm/ui/hooks/use-counter-strike';
import { CounterStrikeRunningDialog } from 'csdm/ui/components/dialogs/counter-strike-running-dialog';
import { useCurrentMatch } from 'csdm/ui/match/use-current-match';
import { useContextMenu } from 'csdm/ui/components/context-menu/use-context-menu';
import { useDialog } from 'csdm/ui/components/dialogs/use-dialog';
import type { TableInstance } from 'csdm/ui/components/table/table-types';
import { Table } from 'csdm/ui/components/table/table';
import { useTable } from 'csdm/ui/components/table/use-table';
import { useGrenadesFinderColumns } from './use-grenades-finder-columns';
import { useMapCanvas } from 'csdm/ui/hooks/use-map-canvas';
import { RendererClientMessageName } from 'csdm/server/renderer-client-message-name';
import { useWebSocketClient } from 'csdm/ui/hooks/use-web-socket-client';
import { lastArrayItem } from 'csdm/common/array/last-array-item';
import type { GrenadeScreenshotRequest } from 'csdm/common/types/grenade-screenshot';

function getRowId(grenadeThrow: GrenadeThrow): string {
  return grenadeThrow.id;
}

type Props = {
  map: Map;
  grenadesThrow: GrenadeThrow[];
};

export function GrenadesFinder({ map, grenadesThrow }: Props) {
  const match = useCurrentMatch();
  const client = useWebSocketClient();
  const { watchDemo, isKillCsRequired } = useCounterStrike();
  const { showDialog } = useDialog();
  const { showContextMenu } = useContextMenu();
  const hoveredIdRef = useRef<string | undefined>(undefined);
  const filteredGrenadesThrow = useFilteredGrenadesThrow(grenadesThrow);
  const buildGrenadeDrawings = useBuildGrenadeDrawings();
  const { setCanvas, interactiveCanvas } = useMapCanvas({
    map,
    game: match.game,
    draw: async (interactiveCanvas, context) => {
      const selectedRows = table.getSelectedRows();
      const selectedId = selectedRows.length === 1 ? selectedRows[0].id : undefined;
      const drawings = await buildGrenadeDrawings(filteredGrenadesThrow, selectedId, interactiveCanvas);
      drawGrenadeDrawings(drawings, context, interactiveCanvas, hoveredIdRef);
    },
    onClick: () => {
      if (hoveredIdRef.current) {
        table.selectRow(hoveredIdRef.current);
        table.scrollToRow(hoveredIdRef.current);
      } else {
        table.deselectAll();
      }
    },
    onContextMenu: (event) => {
      if (hoveredIdRef.current === undefined) {
        return;
      }

      table.selectRow(hoveredIdRef.current);
      table.scrollToRow(hoveredIdRef.current);
      const selectedRows = table.getSelectedRows();

      showContextMenu(
        event,
        <GrenadesFinderContextMenu
          grenadesThrow={selectedRows}
          onWatchClick={onWatchClick}
          onGenerateScreenshotsClick={onGenerateScreenshotsClick}
        />,
      );
    },
  });
  const { canvasSize, setWrapper } = interactiveCanvas;

  const watchGrenadeThrow = () => {
    const selectedRows = table.getSelectedRows();
    const selectedGrenadeThrow = selectedRows[0];
    if (selectedGrenadeThrow === undefined) {
      return;
    }

    watchDemo({
      demoPath: match.demoFilePath,
      startTick: selectedGrenadeThrow.tick - match.tickrate * 5,
      focusSteamId: selectedGrenadeThrow.throwerSteamId,
    });
  };

  const onWatchClick = async () => {
    const shouldKillCs = await isKillCsRequired();
    if (shouldKillCs) {
      showDialog(<CounterStrikeRunningDialog onConfirmClick={watchGrenadeThrow} />);
    } else {
      watchGrenadeThrow();
    }
  };

  const generateGrenadeScreenshots = () => {
    logger.log('[GrenadeScreenshot] generateGrenadeScreenshots called from UI');
    const selectedRows = table.getSelectedRows();
    logger.log(`[GrenadeScreenshot] Selected rows: ${selectedRows.length}`);
    if (selectedRows.length === 0) {
      logger.log('[GrenadeScreenshot] No rows selected, returning');
      return;
    }

    const grenades: GrenadeScreenshotRequest[] = selectedRows.map((grenadeThrow, index) => {
      const throwPosition = grenadeThrow.positions[0] ?? { x: 0, y: 0, z: 0 };
      const landingPosition = lastArrayItem(grenadeThrow.positions) ?? throwPosition;

      return {
        grenadeIndex: index,
        throwTick: grenadeThrow.tick,
        throwerSteamId: grenadeThrow.throwerSteamId,
        throwerYaw: grenadeThrow.throwerYaw,
        throwerPitch: grenadeThrow.throwerPitch,
        throwPosition,
        landingPosition,
      };
    });

    logger.log('[GrenadeScreenshot] Sending message to server with grenades:', grenades);
    logger.log(`[GrenadeScreenshot] Demo path: ${match.demoFilePath}`);
    logger.log(`[GrenadeScreenshot] Tickrate: ${match.tickrate}`);
    
    client.send({
      name: RendererClientMessageName.GenerateGrenadeScreenshots,
      payload: {
        demoPath: match.demoFilePath,
        tickrate: match.tickrate,
        grenades,
      },
    });
    logger.log('[GrenadeScreenshot] Message sent to server');
  };

  const onGenerateScreenshotsClick = async () => {
    const shouldKillCs = await isKillCsRequired();
    if (shouldKillCs) {
      showDialog(<CounterStrikeRunningDialog onConfirmClick={generateGrenadeScreenshots} />);
    } else {
      generateGrenadeScreenshots();
    }
  };

  const onContextMenu = (event: MouseEvent, table: TableInstance<GrenadeThrow>) => {
    const selectedRows = table.getSelectedRows();
    if (selectedRows.length > 0) {
      showContextMenu(
        event,
        <GrenadesFinderContextMenu
          grenadesThrow={selectedRows}
          onWatchClick={onWatchClick}
          onGenerateScreenshotsClick={onGenerateScreenshotsClick}
        />,
      );
    }
  };

  const columns = useGrenadesFinderColumns();
  const table = useTable<GrenadeThrow>({
    data: filteredGrenadesThrow,
    columns,
    getRowId,
    rowSelection: 'multiple',
    onContextMenu,
  });

  return (
    <div className="flex h-full">
      <div className="mr-12 flex max-w-[488px] flex-1 flex-col gap-y-12">
        <GrenadeNameSelect />
        <FinderRoundsSelect />
        <FinderPlayerSelect />
        <FinderSideSelect />
        <Table<GrenadeThrow> table={table} />
      </div>
      <div className="relative flex flex-1 bg-gray-50" ref={setWrapper}>
        <div className="absolute top-0 size-full overflow-hidden">
          <canvas ref={(el) => setCanvas(el)} width={canvasSize.width} height={canvasSize.height} />
        </div>
      </div>
    </div>
  );
}
