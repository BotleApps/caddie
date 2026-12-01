import { Composition } from 'remotion';
import { CaddieVideo } from './CaddieVideo';
import { Cut, FPS, secondsFor } from './timeline';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {(['promo','launch','walkthrough'] as Cut[]).flatMap(cut => [
        <Composition key={`${cut}-horizontal`} id={`Caddie-${cut}-horizontal`} component={CaddieVideo} durationInFrames={secondsFor[cut]*FPS} fps={FPS} width={1920} height={1080} defaultProps={{cut}}/>,
        <Composition key={`${cut}-vertical`} id={`Caddie-${cut}-vertical`} component={CaddieVideo} durationInFrames={secondsFor[cut]*FPS} fps={FPS} width={1080} height={1920} defaultProps={{cut}}/>
      ])}
      <Composition id="Caddie-launch-square" component={CaddieVideo} durationInFrames={30*FPS} fps={FPS} width={1080} height={1080} defaultProps={{cut:'launch'}}/>
      <Composition id="Caddie-extended-horizontal" component={CaddieVideo} durationInFrames={90*FPS} fps={FPS} width={1920} height={1080} defaultProps={{cut:'extended'}}/>
    </>
  );
};
