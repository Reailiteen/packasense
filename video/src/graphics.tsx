import {useId, type CSSProperties, type ReactNode} from 'react';
import exploded from '../exploded.json';
import {AbsoluteFill, Easing, Img, interpolate, staticFile} from 'remotion';

export const colors = {cream:'#F5F0E7', ink:'#202321', forest:'#405B40', sage:'#92AD89', sand:'#D8BB91', dark:'#24382e'};
export const clamp = (t:number) => Math.min(1, Math.max(0,t));
export const ease = (t:number, a:number, b:number) => interpolate(t,[a,b],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:Easing.bezier(.22,.65,.30,1)});
export const seconds = (frame:number) => frame / 30;

export function Art({name, style, position='center'}:{name:string; style?:CSSProperties; position?:string}) {
  return <Img src={staticFile(name.includes('/') ? name : 'stills/'+name+'.jpg')} style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:position,...style}} />;
}
export function Plate({name, t, dark=false, position='center', shift=0, tight=false}:{name:string;t:number;dark?:boolean;position?:string;shift?:number;tight?:boolean}) {
  const transform='translateX('+shift+'px) scale('+(1+Math.min(t,13)*.005)+')';
  return <AbsoluteFill style={{overflow:'hidden'}}>
    <Art name={name} position={position} style={{transformOrigin:'72% 51%', transform}} />
    <AbsoluteFill style={{background:dark
      ? 'linear-gradient(90deg,#1c2b24 0%,#1c2b24ee 21%,#1c2b2455 48%,transparent 67%)'
      : 'linear-gradient(90deg,#f5f0e7 0%,#f5f0e7f5 '+(tight?'14%':'25%')+',#f5f0e7a8 40%,transparent 66%)'}} />
  </AbsoluteFill>;
}

export function ExplodedPlate({name,t,dark=false}:{name:'juice'|'sensor';t:number;dark?:boolean}) {
  const transform='scale('+(1+Math.min(t,10)*.004)+')';
  const rise=ease(t,.15,name==='juice'?4.3:3.6);
  const shifts=name==='juice'?[125,67,29]:[82,46,23];
  return <AbsoluteFill style={{overflow:'hidden'}}>
    <AbsoluteFill style={{transform, transformOrigin:'72% 51%'}}>
      <Art name={name+'-plate'}/>
      {exploded[name].map((_,i,all)=>{
        const index=all.length-1-i;
        const {x,y,w,h}=all[index];
        return <Img key={index} src={staticFile('stills/'+name+'-layer-'+index+'.webp')} style={{
          position:'absolute',left:x*1920,top:y*1080,width:w*1920,height:h*1080,
          transform:'translateY('+shifts[index]*(1-rise)+'px)',
        }}/>;
      })}
    </AbsoluteFill>
    <AbsoluteFill style={{background:dark?'linear-gradient(90deg,#1c2b24 0%,#1c2b24ed 20%,transparent 64%)':'linear-gradient(90deg,#f5f0e7 0%,#f5f0e7e9 24%,transparent 52%)'}}/>
  </AbsoluteFill>;
}

export function Copy({t, kicker, title, body, dark=false, width=760, top=217, children}:{t:number;kicker?:string;title:ReactNode;body?:ReactNode;dark?:boolean;width?:number;top?:number;children?:ReactNode}) {
  const reveal = ease(t,0,.67);
  return <div className={'copy '+(dark?'on-dark':'')} style={{top,width,transform:'translateY('+18*(1-reveal)+'px)',opacity:reveal}}>
    {kicker && <div className="kicker">{kicker}</div>}
    <h1>{title}</h1>
    {body && <p className="subhead">{body}</p>}
    {children}
  </div>;
}

export function Slate({children,dark=false}:{children:ReactNode;dark?:boolean}) {
  return <div className={'slate '+(dark?'on-dark':'')}><i/>{children}</div>;
}
export function Logo({width=385}:{width?:number}) {
  return <Img src={staticFile('stills/logo.png')} style={{width,display:'block'}} />;
}

export function Camera({name,t,style={},focus='50% 42%'}:{name:string;t:number;style?:CSSProperties;focus?:string}) {
  return <div className="camera" style={style}><Art name={'prototype/'+name+'.jpg'} style={{objectFit:'contain',objectPosition:'50% 0%',transformOrigin:focus,transform:'scale('+(1+Math.min(t,8)*.008)+')'}} /></div>;
}

type Point = [number,number,number];
type Shape = {a:Point;b:Point;color?:string};
const line = (a:Point,b:Point,color?:string):Shape => ({a,b,color});

function crate(width:number, depth:number, low:number, high:number, divisions=8):Shape[] {
  const near = -depth/2;
  const far = depth/2;
  const shapes:Shape[] = [];
  const corners: [number,number][] = [[-width/2,near],[width/2,near],[width/2,far],[-width/2,far]];
  for(let edge=0; edge<4;edge++){
    const [ax,az]=corners[edge], [bx,bz]=corners[(edge+1)%4];
    for(let n=0;n<=divisions;n++){
      const i=n/divisions;
      shapes.push(line([ax+(bx-ax)*i,low,az+(bz-az)*i],[ax+(bx-ax)*i,high,az+(bz-az)*i]));
      if(n>0 && n<divisions) {
        const j=(n+1)/divisions;
        for(const [ya,yb] of [[low,high],[high,low]]) shapes.push(line(
          [ax+(bx-ax)*i,ya,az+(bz-az)*i],[ax+(bx-ax)*j,yb,az+(bz-az)*j]));
      }
    }
    for (const y of [low,(low+high)/2,high]) shapes.push(line([ax,y,az],[bx,y,bz]));
  }
  return shapes;
}
function circles(cx:number,cz:number,bands:[number,number][],count=16):Shape[]{
  return bands.flatMap(([y,r], row)=>Array.from({length:count},(_,n)=>{
    const theta=n*Math.PI*2/count;
    const next=(n+1)*Math.PI*2/count;
    const a:Point=[cx+r*Math.cos(theta),y,cz+r*Math.sin(theta)];
    const b:Point=[cx+r*Math.cos(next),y,cz+r*Math.sin(next)];
    const prev=bands[row-1];
    return prev ? [line(a,b),line(a,[cx+prev[1]*Math.cos(theta),prev[0],cz+prev[1]*Math.sin(theta)])] : [line(a,b)];
  }).flat());
}

export function Model({type='berry',t,explode=0,heat=false,light=false,revision=0}:{type?:'berry'|'bottle';t:number;explode?:number;heat?:boolean;light?:boolean;revision?:number}) {
  const meshId=useId();
  const stressId=useId();
  const turn = -.52 + t*.044;
  const c=Math.cos(turn), s=Math.sin(turn);
  const project=([x,y,z]:Point) => [470+2.02*(x*c+z*s), 342-1.95*y+.72*(-x*s+z*c)];
  const shapes = type==='bottle'
    ? [...crate(275,128,-102,15), ...[-84,0,84].flatMap(x=>circles(x,0,[[-98,33],[59,33],[81,18],[123,15],[127,16]]))]
    : [...crate(338-revision*20,188-revision*8,-84,-13-revision*9), ...crate(347-revision*23,198-revision*8,8+explode-revision*9,38+explode-revision*26),
      ...[-105,0,105].flatMap(x=>[-46,44].flatMap(z=>circles(x*(1-revision*.06),z+revision*(x/105)*10,[[-60+explode*.38,18],[-40+explode*.38,37],[-13+explode*.38,38],[13+explode*.38,13]],10)))];
  const hx=project([165,-62,92]);
  return <svg viewBox="0 0 940 685" width="100%" height="100%" role="img" aria-label="Illustrative packaging model">
    <defs>
      <pattern id={meshId} width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke={light?'#d4ded0':'#557864'} strokeOpacity=".35"/></pattern>
      <radialGradient id={stressId}><stop stopColor="#ffb271" stopOpacity=".92"/><stop offset=".37" stopColor="#df784a" stopOpacity=".62"/><stop offset="1" stopColor="#cb6244" stopOpacity="0"/></radialGradient>
    </defs>
    <rect width="940" height="685" fill={'url(#'+meshId+')'}/>
    <path d="M115 556H828M115 528v50m713-50v50" stroke={light?'#809581':'#8eb796'} opacity=".65" strokeDasharray="4 7"/>
    {heat && <><ellipse cx={hx[0]-13} cy={hx[1]-4} rx="108" ry="77" fill={'url(#'+stressId+')'}/><path d={'M'+hx.join(' ')+' l48 -47 h88'} stroke="#f1bb86" strokeWidth="2" fill="none"/><circle cx={hx[0]} cy={hx[1]} r={8+Math.sin(t*4)*2} stroke="#ffe0aa" strokeWidth="2" fill="none"/></>}
    <g fill="none" stroke={light?'#496b50':'#abe2b1'} strokeWidth={1.55} strokeOpacity={heat?.76:.71}>
      {shapes.map(({a,b}, index)=>{const [x1,y1]=project(a), [x2,y2]=project(b);return <line key={index} {...{x1,y1,x2,y2}}/>;})}
    </g>
  </svg>;
}

export function Waveform({t}:{t:number}) {
  const points=Array.from({length:100},(_,i)=>{
    const bump=1+5*Math.exp(-(((i-53)/5)**2));
    return (i*5.8)+','+(69 + Math.sin(i*.62+t*5)*5*bump + Math.sin(i*.19+t*3.2)*9);
  }).join(' ');
  return <svg viewBox="0 0 580 125" aria-hidden>
    <path d="M0 30H580M0 70H580M0 110H580" stroke="#a9c6ae" strokeOpacity=".32"/>
    <polyline points={points} stroke="#c6e0b5" strokeWidth="3" fill="none"/>
    <path d={'M'+(127+(t*63)%450)+' 12v102'} stroke="#eff2cf" opacity=".64" strokeDasharray="4 4"/>
  </svg>;
}

export function PhotoCard({name,label,t,style}:{name:string;label:string;t:number;style?:CSSProperties}) {
  return <div className="photo-card" style={style}><Art name={name} style={{transform:'scale('+(1+t*.006)+')'}}/><div>{label}</div></div>;
}
