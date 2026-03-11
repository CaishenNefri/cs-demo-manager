import type { Coordinates } from 'csdm/common/types/grenade-throw';

export type GrenadeScreenshotRequest = {
  grenadeIndex: number;
  throwTick: number;
  throwerSteamId: string;
  throwerYaw: number;
  throwerPitch: number;
  throwPosition: Coordinates;
  landingPosition: Coordinates;
};

export type GenerateGrenadeScreenshotsPayload = {
  demoPath: string;
  tickrate: number;
  grenades: GrenadeScreenshotRequest[];
};
