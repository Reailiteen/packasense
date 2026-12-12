import {AbsoluteFill, Composition, staticFile, registerRoot, useCurrentFrame} from 'remotion';
import type {Caption} from '@remotion/captions';
import captions from '../captions.json';
import {
  Opening,Tradeoff,Evidence,Reveal,Entry,Hardware,Telemetry,Thinking,TestPlan,
  Feedback,Adapt,Compare,Circularity,Impact,Team,RoundTwo,Close,
} from './scenes';
import {ease,seconds} from './graphics';
import './pitch.css';

const shots = [
  [0,Opening],[6.5,Tradeoff],[12,Evidence],[24,Reveal],[31,Entry],[39,Hardware],
  [46,Telemetry],[53,Thinking],[61.3,TestPlan],[67.1,Feedback],[73,Adapt],
  [80,Compare],[89,Circularity],[99,Impact],[103,Team],[108,RoundTwo],[116,Close],
] as const;

function Subtitles({time}:{time:number}) {
  const cue=(captions as Caption[]).find(({startMs,endMs})=>time>=startMs && time<endMs);
  return cue ? <div className="caption"><span>{cue.text}</span></div> : null;
}

function Pitch() {
  const time=seconds(useCurrentFrame());
  const index=shots.findLastIndex(([start])=>time>=start);
  const [start,Active]=shots[index];
  const elapsed=time-start;
  const fade= index===0 ? 1 : ease(elapsed,0,index===shots.length-1?.32:.42);
  const [previous,Outgoing]=shots[Math.max(index-1,0)];
  return <AbsoluteFill className="pitch">
    <style>{'@font-face{font-family:Inter;src:url("'+staticFile('inter-latin-wght-normal.woff2')+'") format("woff2");font-style:normal;font-weight:100 900;font-display:block}'}</style>
    {fade<1 && <AbsoluteFill><Outgoing t={start-previous-1/30}/></AbsoluteFill>}
    <AbsoluteFill style={{opacity:fade}}><Active t={elapsed}/></AbsoluteFill>
    <Subtitles time={time*1000}/>
  </AbsoluteFill>;
}

registerRoot(()=> <Composition id="PackaSense" component={Pitch} durationInFrames={3540} fps={30} width={1920} height={1080}/>);
