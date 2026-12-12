import {AbsoluteFill,OffthreadVideo,Sequence,staticFile} from 'remotion';
import {Art, Camera, Copy, ExplodedPlate, Logo, Model, PhotoCard, Plate, Slate, Waveform, ease} from './graphics';

export type ShotProps = {t:number};
export const Opening = ({t}:ShotProps) => <>
  <ExplodedPlate name="juice" t={t}/>
  <Copy t={t+.4} kicker="Track 02 · Circular Materials" title={<>Too much packaging<br/>wastes resources.</>} width={790} top={250}/>
  <div className="annotation" style={{right:92,top:172,opacity:ease(t,2.1,2.7)}}>Molded protection<span/></div>
  <div className="annotation" style={{right:89,top:782,opacity:ease(t,3.9,4.5)}}>Outer carton<span/></div>
</>;

export const Tradeoff = ({t}:ShotProps) => <>
  <div className="trade-photo"><Art name="berry" position="74% 53%" style={{transform:'scale('+(1+t*.012)+')'}}/></div>
  <div className="trade-photo second"><Art name="dates" style={{transform:'scale('+(1+t*.009)+')'}}/></div>
  <div className="edge-gradient"/>
  <Copy t={t} title={<>Too little<br/>risks damage.</>} top={270} width={745}/>
</>;

export const Evidence = ({t}:ShotProps) => <>
  <div className="waste-photo"><Art name="waste" style={{transform:'scale('+(1+t*.005)+')'}}/></div>
  <div className="edge-gradient"/>
  <div className="copy evidence" style={{opacity:ease(t,0,1)}}>
    <div className="kicker">Evidence from Qatar</div>
    <div className="number" style={{transform:'translateY('+18*(1-ease(t,0,.9))+'px)'}}>44<span>%</span></div>
    <p className="evidence-text">of consultation respondents cited a lack of suitable alternatives.</p>
    <p className="context">Among the top three barriers to phasing out plastics.</p>
    <p className="source">Earthna · <em>The Circular Economy in Qatar</em> · 2023</p>
  </div>
</>;

export const Reveal = ({t}:ShotProps) => {
  const scan=ease(t,1.15,4.65);
  return <>
    <Plate name="juice" t={t} tight shift={4*t}/>
    <div className="scan-model" style={{clipPath:'inset(0 0 0 '+(100-scan*100)+'%)'}}>
      <Model t={t} type="bottle" light/>
      <span>Digital twin concept</span>
    </div>
    <div className="brand-lead" style={{opacity:ease(t,0,.9)}}><Logo width={520}/><p>Packaging that learns.</p></div>
  </>;
};

export const Entry = ({t}:ShotProps) => <>
  <AbsoluteFill className="studio"/>
  <div className="camera" style={{left:673,top:153,width:1136,height:709,transform:'perspective(1700px) rotateY(-6deg)'}}>
    <Art name="prototype/produce.jpg" style={{objectFit:'contain'}}/>
    {t<6 && <Sequence from={930} durationInFrames={180} layout="none">
      <OffthreadVideo muted src={staticFile('prototype/prototype.mp4')} style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'contain'}}/>
    </Sequence>}
  </div>
  <div className="entry-shot" style={{opacity:ease(t,3.5,4.35),transform:'translateY('+42*(1-ease(t,3.5,4.5))+'px)'}}>
    {t>3.5 && <Camera name="entry" t={Math.max(0,t-4)} style={{width:'100%',height:'100%'}}/>}
  </div>
  <Copy t={t} kicker="Interactive prototype" title={<>Three ways<br/>to start.</>} width={630} top={158}>
    <ul className="entries">{['Create packaging','Improve existing packaging','Discover material applications'].map((x,i)=>
      <li key={x} style={{opacity:.48+.52*ease(t,.75+i*.83,1.25+i*.83),transform:'translateX('+15*(1-ease(t,.75+i*.83,1.25+i*.83))+'px)'}}><i/>{x}</li>)}</ul>
  </Copy>
</>;

const components=[['Enclosure',198],['Circuit board',345],['Battery',494],['Sensor module',639]] as const;
export const Hardware = ({t}:ShotProps) => <>
  <ExplodedPlate name="sensor" t={t} dark/>
  <Copy t={t} dark kicker="PackaSense" title="SENSE" body="Real-world measurements." width={680}/>
  {components.map(([label,top],i)=><div key={label} className="annotation dark-line" style={{right:110,top,opacity:ease(t,1+i*.52,1.55+i*.52)}}>{label}<span/></div>)}
  <Slate dark>Proposed modular hardware</Slate>
</>;

export const Telemetry = ({t}:ShotProps) => <>
  <Plate name="berry" t={t}/>
  <div className="telemetry" style={{opacity:ease(t,.2,1.15),transform:'translateY('+32*(1-ease(t,.2,1.15))+'px)'}}>
    <div className="kicker">Illustrative telemetry</div>
    <h2>{t<2.5?'Storage':t<4.8?'Transport':'Handling'}</h2>
    <Waveform t={t}/>
    <div className="channels">{['Shock','Vibration','Temperature','Humidity'].map(x=><span key={x}>{x}</span>)}</div>
  </div>
  <div className="telemetry-path"><svg width="650" height="280" viewBox="0 0 650 280" aria-hidden><path d="M640 42H455L242 218H28" fill="none" stroke="#405b40" strokeWidth="2" strokeDasharray="7 7" opacity=".72"/><circle cx={640-Math.min(608,t*106)} cy={t<1.75?42:Math.min(218,42+(t-1.75)*89)} r="5" fill="#405B40"/></svg></div>
  <Slate>Concept demonstration · Proposed external sensor</Slate>
</>;

const layerLabels=['Structure','Materials','Physics','Sensors','Risk','Circularity','Economics','Customer experience'];
export const Thinking = ({t}:ShotProps) => <>
  <AbsoluteFill className="engineering-bg"/>
  <div className="model-window"><header><span>Fresh produce punnet</span><span>Strawberry digital twin</span></header>
    <Model t={t} explode={Math.sin(ease(t,.2,4.2)*Math.PI/2)*53} heat={t>=4.7}/>
    {t>=4.7 && <div className="hotspot" style={{opacity:ease(t,4.7,5.1)}}>Potential corner stress</div>}
  </div>
  <Copy t={t} dark kicker="PackaSense" title="THINK" body="Physics. Risk. Materials. AI." top={132} width={660}/>
  <div className="layers">{layerLabels.map((label,i)=><span key={label} className={i===Math.min(7,Math.floor(t*1.2))?'active':''}>{label}</span>)}</div>
  <Slate dark>Concept demonstration · Illustrative stress visualization</Slate>
</>;

export const TestPlan = ({t}:ShotProps) => <>
  <AbsoluteFill className="engineering-bg"/>
  <Copy t={t} dark kicker="Risk-driven test planning" title={<>Test what<br/>could fail.</>} body="Rank the tests that fit the available budget." width={665} top={193}/>
  <section className="test-plan">
    <header>Strawberry punnet <span>Proposed test queue</span></header>
    {[
      ['Corner crush','Stack compression','Prioritize'],
      ['Lid release','Handling and drop','Prioritize'],
      ['Moisture softening','Humidity conditioning','Defer'],
    ].map(([risk,test,result],i)=><div className="test-row" key={risk} style={{opacity:ease(t,.3+i*.39,.76+i*.39),transform:'translateX('+24*(1-ease(t,.3+i*.39,.76+i*.39))+'px)'}}><div><strong>{risk}</strong><small>{test}</small></div><b className={i<2?'priority':''}>{result}</b></div>)}
  </section>
  <Slate dark>Concept demonstration · Illustrative priorities</Slate>
</>;

export const Feedback = ({t}:ShotProps) => <>
  <AbsoluteFill className="engineering-bg"/>
  <Copy t={t} dark kicker="AI-assisted engineering" title={<>Turn feedback into<br/>a design requirement.</>} top={116} width={1310}/>
  <div className="feedback-grid">
    <div style={{opacity:ease(t,.2,.8)}}><div className="kicker">Example feedback</div><strong>“The lid is hard to open.”</strong></div>
    <span style={{opacity:ease(t,1.1,1.7)}}>→</span>
    <div style={{opacity:ease(t,1.2,1.95)}}><div className="kicker">Proposed requirement</div><strong>Add a grip tab. Test opening force.</strong></div>
  </div>
  <div className="input-strip" style={{opacity:ease(t,2,2.65)}}>Sensor traces <i/> Material properties <i/> Customer feedback <i/> Engineer review</div>
  <Slate dark>Concept demonstration · Example feedback</Slate>
</>;

export const Adapt = ({t}:ShotProps) => {
  const changes=['Remove an extra layer','Refine protective geometry','Substitute materials','Rearrange the product','Design for repeated use'];
  return <>
    <Plate name="berry" t={t}/>
    <div className="adapt-twin" style={{opacity:.86*ease(t,1,2.3)}}><Model t={t} light explode={76*(1-ease(t,2.25,5.7))} revision={ease(t,1.7,5.7)}/></div>
    <Copy t={t} kicker="PackaSense" title="ADAPT" body="Better designs. Evidence-based decisions." top={139} width={715}/>
    <ul className="changes">{changes.map((change,i)=><li key={change} style={{opacity:ease(t,.4+i*.86,.9+i*.86)}}><i/>{change}</li>)}</ul>
    <Slate>Concept demonstration · Proposed modifications</Slate>
  </>;
};

const alternatives=[
  ['Clear shell','Baseline','Reference','Measure shell mass','Reference','Single use','Test opening'],
  ['Fibre tray + lid','Proposed for validation','Test corner support','Potential reduction','Quote needed','Review tray reuse','Test grip tab'],
  ['Returnable crate','Proposed','Test stacked load','Measure crate mass','Model return loop','Designed for reuse','Test handling'],
];
export const Compare = ({t}:ShotProps) => <>
  <AbsoluteFill className="studio"/>
  <div className="compare-head"><div><div className="kicker">Compare workspace · Concept demonstration</div><h2>One product. Three designs.</h2></div><div className="compare-product"><Art name="stills/produce-punnet.webp"/></div></div>
  <div className="compare-table" style={{opacity:ease(t,0,.66),transform:'translateY('+(-t*1.05)+'px)'}}>
    <div className="compare-column criteria"><strong>Criteria</strong><small>Strawberry punnet</small>{['Protection','Material','Cost','Reusability','Customer experience'].map(x=><span key={x}>{x}</span>)}</div>
    {alternatives.map(([name,role,...values],i)=><div className={'compare-column '+(i===1&&t>3.2?'selected':'')} key={name} style={{opacity:.15+.85*ease(t,.15+i*.29,.52+i*.29)}}>
      <strong>{name}</strong><small>{i===1&&t<=3.2?'Proposed':role}</small>{values.map(x=><span key={x}>{x}</span>)}
    </div>)}
  </div>
  <div className="compare-note" style={{opacity:ease(t,3.2,3.9)}}>Next step · Physical validation of fibre tray + lid</div>
</>;

const cycle = [
  ['Reduce','Remove unnecessary layers.','dates','Date pack · layer review'],
  ['Reuse','Design protection for repeated journeys.','stills/cold-chain.webp','Returnable transport protection'],
  ['Replace','Evaluate recycled fibre, molded pulp and agricultural fibre.','stills/material-date-palm-fiber.webp','Candidate materials'],
];
export const Circularity = ({t}:ShotProps) => {
  const index=t<3.55?0:t<6.6?1:2;
  const [verb,description,asset,label]=cycle[index];
  const phase=t-[0,3.55,6.6][index];
  return <>
    <AbsoluteFill className="studio"/>
    <div className="cycle-photo">
      {index===2 ? <>
        <div className="material-piece"><Art name="stills/blank-kraft.webp" style={{transform:'scale('+(1+phase*.014)+')'}}/><span>Recycled fibre</span></div>
        <div className="material-piece"><Art name="stills/pulp-insert.webp"/><span>Molded pulp</span></div>
        <div className="material-piece"><Art name={asset}/><span>Agricultural fibre</span></div>
      </> : <PhotoCard name={asset} label={label} t={phase} style={{width:'100%',height:'100%'}}/>}
    </div>
    <Copy t={phase+.2} kicker="Reduce · Reuse · Replace" title={verb} body={description} top={236} width={660}/>
    {index===1 && <div className="reuse-steps" style={{opacity:ease(phase,0,.9)}}>Ship <span>→</span> Recover <span>→</span> Reuse</div>}
    {index===0 && <div className="date-layers">
      <svg viewBox="0 0 565 280" role="img" aria-label="Exploded diagram of the removable sleeve, clear lid and fibre tray">
        <path d="m80 190 184 84 187-58v-25l-187 54-184-78z" fill="#cea97b" stroke="#9a754f" strokeWidth="2"/>
        <path d="m80 167 185-44 186 68-187 54z" fill="#dbbf9b" stroke="#9a754f" strokeWidth="2"/>
        <path d="M453 215h52" stroke="#405b40" strokeDasharray="4 4"/>
        <text x="457" y="237" fill="#405b40">Tray</text>
        <g transform={'translate(0 '+(-64*ease(phase,.2,2.3)) +')'}>
          <path d="m141 118 133-28 121 56-128 36z" fill="#405b40" fillOpacity=".91"/>
          <path d="M407 145h98" stroke="#405b40" strokeDasharray="4 4"/>
          <text x="429" y="134" fill="#405b40">Sleeve</text>
        </g>
        <g transform={'translate(0 '+(-32*ease(phase,.42,2.3)) +')'}>
          <path d="m81 147 187-45 184 81-189 58z" fill="#bfcdad" fillOpacity=".57" stroke="#7a9675" strokeWidth="2"/>
          <path d="M454 182h51" stroke="#405b40" strokeDasharray="4 4"/>
          <text x="460" y="171" fill="#405b40">Lid</text>
        </g>
      </svg>
    </div>}
    <Slate>Track 02 · Circular Materials</Slate>
  </>;
};

export const Impact = ({t}:ShotProps) => <>
  <AbsoluteFill className="studio"/>
  <Copy t={t} kicker="Potential impact" title={<>Less material.<br/>Longer packaging life.</>} body="Lower packaging costs." width={790} top={236}/>
  <PhotoCard name="baseline" label="Baseline design" t={t} style={{left:920,top:196,width:419,height:567}}/>
  <PhotoCard name="lighter" label="Proposed lighter design" t={t} style={{left:1360,top:196,width:419,height:567,opacity:.15+.85*ease(t,.35,1.15)}}/>
  <Slate>Proposed design · Physical validation planned</Slate>
</>;

const people=[
  ['ayham','Ayham Dwairy',<>CEO, Product &amp;<br/>Business Strategy</>],
  ['laith','Mohammed Laith',<>AI &amp; Computational<br/>Engineering</>],
  ['dwairy','Mohammed Dwairy',<>Hardware &amp;<br/>Embedded Systems</>],
] as const;
export const Team = ({t}:ShotProps) => <>
  <AbsoluteFill className="studio"/>
  <div className="team-head"><div className="kicker">PackaSense</div><h2>The team</h2></div>
  <div className="people">{people.map(([asset,name,role],i)=><div className="person" key={asset} style={{transform:'translateY('+19*(1-ease(t,0,.5+i*.13))+'px)',opacity:ease(t,0,.5+i*.13)}}>
    <div className="headshot"><Art name={asset} position="50% 34%" style={{transform:'scale('+(1+t*.005)+')'}}/></div>
    <strong>{name}</strong><div>{role}</div></div>)}</div>
</>;

export const RoundTwo = ({t}:ShotProps) => <>
  <Plate name="jar" t={t}/>
  <Copy t={t} kicker="Planned physical validation" title="ROUND 2" top={192} width={730} body="Two designs. One tomato sauce jar."/>
  <div className="validation-graphic" style={{opacity:ease(t,3.25,3.9)*(1-ease(t,6.5,7.05))}}>
    <svg viewBox="0 0 480 162" aria-hidden>
      <path d="M48 94H432m-384 10H432M115 106v17m250-17v17" fill="none" stroke="#dce9d6" strokeWidth="2"/>
      <path d="M152 25v43m-10-10 10 10 10-10M328 25v43m-10-10 10 10 10-10" transform={'translate(0 '+(Math.sin(t*3)*6)+')'} stroke="#d4e2bc" strokeWidth="2.5" fill="none"/>
      <rect x="92" y="76" width="120" height="18" rx="3" fill="none" stroke="#c7a981" strokeWidth="2"/>
      <rect x="268" y="76" width="120" height="18" rx="3" fill="none" stroke="#c7a981" strokeWidth="2"/>
    </svg>
    <div>Planned test setup · Drop and compression</div>
  </div>
  <div className="roadmap">
    {['Build','Instrument','Test','Compare'].map((name,i)=><div key={name} className={t>=i*1.62?'done':''}><span/>{name}</div>)}
  </div>
  <Slate>Proposed pilot · Controlled drop and compression tests</Slate>
</>;

export const Close = ({t}:ShotProps) => <>
  <AbsoluteFill className="studio"/>
  <div className="end-image"><Art name="juice" position="74% 51%" style={{transform:'scale(1.06)'}}/></div>
  <div className="end-mesh" style={{clipPath:'inset(0 0 0 '+(100-55*ease(t,.1,1.25))+'%)'}}><Model type="bottle" t={t} light/></div>
  <div className="end-brand"><Logo width={630}/><div>Sense. Think. Adapt.</div></div>
</>;
