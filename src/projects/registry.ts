import type React from 'react';
import {ImperialSolTeaser} from '../ImperialSolTeaser';
import {IMPERIAL_SOL_DURATION_FRAMES} from '../generated/imperial-sol-timing';
import {TunasDewa} from '../TunasDewa';
import {TunasPohon} from '../TunasPohon';
import {TunasKecil} from '../TunasKecil';
import {TrigonometriPraktik} from '../TrigonometriPraktik';
import {TRIGONOMETRI_DURATION_FRAMES} from '../generated/trigonometri-timing';
import {KyandraRoast} from '../KyandraRoast';
import {KYANDRA_DURATION_FRAMES} from '../generated/kyandra-timing';
import {GalaxyEducation} from '../GalaxyEducation';
import {GALAXY_DURATION_FRAMES} from '../generated/galaxy-timing';
import {SaifulSagita} from '../SaifulSagita';
import {GravityBasics} from '../GravityBasics';
import {SAIFUL_SAGITA_DURATION_FRAMES} from '../generated/saiful-sagita-timing';

export type VideoProjectDefinition = {
  id: string;
  component: React.ComponentType;
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
};

/**
 * Central registry for independently authored video projects.
 * Add each composition here; project-specific visuals and assets stay isolated.
 */
export const VIDEO_PROJECTS: VideoProjectDefinition[] = [
  {
    id: 'GravityBasics',
    component: GravityBasics,
    durationInFrames: 2700,
    fps: 30,
    width: 1920,
    height: 1080,
  },
  {
    id: 'TunasKecil',
    component: TunasKecil,
    durationInFrames: 2700,
    fps: 30,
    width: 1080,
    height: 1920,
  },
  {
    id: 'TunasDewa',
    component: TunasDewa,
    durationInFrames: 2700,
    fps: 30,
    width: 1080,
    height: 1920,
  },
  {
    id: 'TunasPohon',
    component: TunasPohon,
    durationInFrames: 2700,
    fps: 30,
    width: 1080,
    height: 1920,
  },
  {
    id: 'TrigonometriPraktik',
    component: TrigonometriPraktik,
    durationInFrames: TRIGONOMETRI_DURATION_FRAMES,
    fps: 30,
    width: 1920,
    height: 1080,
  },
  {
    id: 'KyandraRoast',
    component: KyandraRoast,
    durationInFrames: KYANDRA_DURATION_FRAMES,
    fps: 30,
    width: 1080,
    height: 1920,
  },
  {
    id: 'GalaxyEducation',
    component: GalaxyEducation,
    durationInFrames: GALAXY_DURATION_FRAMES,
    fps: 30,
    width: 1080,
    height: 1920,
  },
  {
    id: 'SaifulSagita',
    component: SaifulSagita,
    durationInFrames: SAIFUL_SAGITA_DURATION_FRAMES,
    fps: 30,
    width: 1920,
    height: 1080,
  },
  {
    id: 'ImperialSolTeaser',
    component: ImperialSolTeaser,
    durationInFrames: IMPERIAL_SOL_DURATION_FRAMES,
    fps: 30,
    width: 1080,
    height: 1920,
  },
];
