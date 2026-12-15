import React from 'react';
import {Composition} from 'remotion';
import {Film} from './Film';
import {Pitch, PITCH_FRAMES} from './Pitch';
import {QRouteDemo, DEMO_FRAMES} from './Demo';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="QRouteFilm" component={Film} durationInFrames={600} fps={30} width={1920} height={1080} />
    <Composition id="QRoutePitch" component={Pitch} durationInFrames={PITCH_FRAMES} fps={30} width={1920} height={1080} />
    <Composition id="QRouteDemo" component={QRouteDemo} durationInFrames={DEMO_FRAMES} fps={30} width={1920} height={1080} />
  </>
);
