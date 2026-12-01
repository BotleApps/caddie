import { useEffect, useState } from 'react';
import { AbsoluteFill, Img, Interactive, Sequence, continueRender, delayRender, Easing, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Audio, Video } from '@remotion/media';
import { loadFont } from '@remotion/fonts';
import { Cut, Scene, scenesFor, point, PROMPT } from './timeline';

const C = { ink:'#100d1b', white:'#fff9f4', muted:'#c2b2ce', violet:'#a978ff', pink:'#f25caa', peach:'#ffbd84' };
const ease = Easing.bezier(.2,.8,.2,1);
const clamp = { extrapolateLeft:'clamp' as const, extrapolateRight:'clamp' as const };
const fontPromise = Promise.all([
  loadFont({family:'Caddie Display',url:staticFile('fonts/display.woff2'),weight:'100 900'}),
  loadFont({family:'Caddie Body',url:staticFile('fonts/body.woff2'),weight:'100 900'})
]);

function Backdrop() {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  return <AbsoluteFill style={{background:C.ink,overflow:'hidden'}}>
    <AbsoluteFill style={{background:'radial-gradient(ellipse at 90% 6%, #392247 0%, #1b1229 42%, #100d1b 75%)'}}/>
    <div style={{position:'absolute',width:width*.9,height:width*.9,borderRadius:'50%',right:-width*.5,top:-width*.3,border:'1px solid #c49be326',scale:interpolate(frame,[0,1800],[1,1.18],clamp)}}/>
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{position:'absolute',opacity:.16}}>
      <path d={`M${-width*.1} ${height*.88} Q${width*.3} ${height*.74} ${width*.58} ${height*.94} T${width*1.2} ${height*.87}`} fill="none" stroke={C.violet} strokeWidth={2}/>
      <path d={`M${-width*.1} ${height*.93} Q${width*.3} ${height*.79} ${width*.58} ${height*.99} T${width*1.2} ${height*.92}`} fill="none" stroke={C.pink} strokeWidth={1}/>
    </svg>
  </AbsoluteFill>;
}

function Wordmark({size=42}:{size?:number}) {
  return <div style={{display:'flex',alignItems:'center',gap:12}}>
    <Img src={staticFile('brand/dark-mark.png')} style={{width:size*1.6,height:size*1.6}}/>
    <span style={{fontFamily:'Caddie Display',fontWeight:700,fontSize:size,letterSpacing:'-.045em'}}>Caddie</span>
  </div>;
}

function Header({label}:{label:string}) {
  const {width,height} = useVideoConfig();
  const portrait = height > width;
  return <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:25}}>
    <Wordmark size={portrait?42:38}/>
    <span style={{fontSize:portrait?19:20,letterSpacing:'.13em',color:'#d6b9ed',fontWeight:600,maxWidth:portrait?430:800,textAlign:'right'}}>{label}</span>
  </div>;
}

function Hook() {
  const frame = useCurrentFrame();
  const {width,height} = useVideoConfig();
  const portrait = height > width, square = height===width;
  return <AbsoluteFill style={{padding:portrait?'105px 80px 150px':square?'62px':'60px 80px'}}>
    <Header label="MEET YOUR TRIP WORKBENCH"/>
    <div style={{display:'flex',flex:1,flexDirection:portrait||square?'column':'row',alignItems:portrait?'stretch':'center',justifyContent:'center',gap:portrait?45:30}}>
      <div style={{flex:portrait?undefined:1,display:'flex',flexDirection:'column',gap:portrait?30:34}}>
        <Interactive.Div name="Opening hook" style={{fontFamily:'Caddie Display',fontSize:portrait?119:square?88:130,fontWeight:700,letterSpacing:'-.065em',lineHeight:.98,whiteSpace:'pre-line',opacity:interpolate(frame,[0,9],[0,1],clamp),translate:`0 ${interpolate(frame,[0,18],[32,0],{...clamp,easing:ease})}px`}}>
          A trip is more<br/><span style={{color:C.peach}}>than a chat.</span>
        </Interactive.Div>
        <p style={{margin:0,fontSize:portrait?43:square?32:42,lineHeight:1.3,color:C.muted}}>Turn the idea into a plan.</p>
      </div>
      <Img src={staticFile('brand/travel-art.svg')} style={{width:portrait?'112%':square?'72%':'49%',marginLeft:portrait?'-6%':0,scale:interpolate(frame,[0,24],[.92,1],{...clamp,easing:ease}),opacity:interpolate(frame,[4,17],[0,1],clamp)}}/>
    </div>
    <div style={{fontSize:portrait?30:25,letterSpacing:'.13em',color:'#d7c6e4'}}>OPEN-SOURCE DESKTOP PLANNING</div>
  </AbsoluteFill>;
}

function VideoPanel({scene,portrait,square}:{scene:Scene;portrait:boolean;square:boolean}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const w = portrait?920:square?952:1260;
  const h = portrait?(scene.id==='typing'?570:860):square?480:788;
  let sourceW = 1260, x = 420, y = 105;
  if (portrait) {
    sourceW = scene.id==='typing'?780:scene.id==='build'||scene.id==='assemble'?690:960;
    x = scene.id==='typing'?445:scene.id==='build'||scene.id==='assemble'?0:scene.id==='compare'?640:525;
    y = scene.id==='typing'?300:scene.id==='build'||scene.id==='assemble'?180:130;
  } else if (square) {
    sourceW = scene.id==='typing'?1050:1260;
    x = scene.id==='typing'?330:scene.id==='build'?0:420;
    y = scene.id==='typing'?170:130;
  } else if (scene.id==='typing') { x=340;y=100; }
  if (scene.id==='build' && !portrait) x = interpolate(frame,[0,scene.seconds*fps*.55,scene.seconds*fps],[0,0,420],{...clamp,easing:ease});
  const scale = w/sourceW;
  const playbackRate = ((scene.end??0)-(scene.start??0))/scene.seconds;
  return <div style={{width:w,height:h,position:'relative',overflow:'hidden',borderRadius:portrait?28:22,background:'#f6f5f2',border:'1px solid #dbc2f755',boxShadow:'0 30px 70px #0005',flexShrink:0}}>
    <Video name={`Recorded app: ${scene.id}`} src={staticFile('capture/guided-demo.mp4')} muted trimBefore={Math.round((scene.start??0)*fps)} playbackRate={playbackRate} style={{position:'absolute',width:1680*scale,height:1050*scale,left:-x*scale,top:-y*scale,maxWidth:'none'}}/>
    <div style={{position:'absolute',bottom:0,left:0,right:0,height:38,background:'#f6f5f2ed',display:'flex',alignItems:'center',justifyContent:'center',fontSize:portrait?18:16,color:'#64536b'}}>Guided demo · illustrative data · timings edited</div>
  </div>;
}

function Progress({scene}:{scene:Scene}) {
  const frame = useCurrentFrame();
  const {fps,width,height} = useVideoConfig();
  const source = (scene.start??0)+(frame/fps)*((scene.end??0)-(scene.start??0))/scene.seconds;
  const small = height===width;
  if (scene.id!=='build') return <div style={{display:'flex',alignItems:'center',gap:14,fontSize:small?25:31,color:'#eadbf4'}}>
    <span style={{width:10,height:10,borderRadius:'50%',background:C.peach}}/>
    {scene.id==='typing'?'Your trip starts in your own words.':scene.id==='compare'?'Price · Location · Flexibility':scene.id==='assemble'?'Choices → Budget → Itinerary':scene.id==='prepare'?'Your before-you-go list.':'Keep the plan editable.'}
  </div>;
  return <div style={{display:'flex',flexWrap:'wrap',gap:height>width?16:12}}>
    {[['Route','route'],['Stays','stays'],['Flights','flights'],['Activities','activities']].map(([name,marker])=>{
      const done=source>point(marker)+1.3;
      return <div key={name} style={{fontSize:small?23:28,color:done?C.white:'#b7a7c7',background:done?'#a978ff24':'#ffffff06',border:`1px solid ${done?'#bc8ded88':'#ffffff15'}`,borderRadius:100,padding:'12px 18px'}}>{done?'✓':'·'} {name}</div>;
    })}
  </div>;
}

function Clip({scene}:{scene:Scene}) {
  const frame = useCurrentFrame();
  const {width,height,fps} = useVideoConfig();
  const portrait = height>width, square = height===width;
  const title = <Interactive.Div name={`Headline: ${scene.id}`} style={{fontFamily:'Caddie Display',fontWeight:700,letterSpacing:'-.055em',fontSize:portrait?91:square?62:89,lineHeight:1.01,whiteSpace:'pre-line',opacity:interpolate(frame,[0,7],[0,1],clamp),translate:`0 ${interpolate(frame,[0,15],[22,0],{...clamp,easing:ease})}px`}}>{scene.title}</Interactive.Div>;
  const support = <p style={{margin:0,color:C.muted,fontSize:portrait?37:square?28:32,lineHeight:1.3}}>{scene.support}</p>;
  return <AbsoluteFill style={{padding:portrait?'82px 80px 160px':square?'54px 64px':'48px 70px 60px'}}>
    <Header label={scene.label}/>
    {portrait||square ? <div style={{display:'flex',flex:1,flexDirection:'column',gap:portrait?30:20,paddingTop:portrait?47:26}}>
      {title}{support}
      <div style={{marginTop:portrait?12:0,alignSelf:'center',opacity:interpolate(frame,[0,9],[0,1],clamp)}}><VideoPanel scene={scene} portrait={portrait} square={square}/></div>
      <Progress scene={scene}/>
      {portrait && scene.id==='typing' ? <div style={{fontSize:38,lineHeight:1.3,color:'#ffdbbb',maxWidth:880}}>
        {PROMPT.slice(0,Math.round(interpolate((scene.start??0)+(frame/fps)*((scene.end??0)-(scene.start??0))/scene.seconds,[point('typing'),point('prompt-complete')],[0,PROMPT.length],clamp)))}<span style={{color:C.violet}}>▎</span>
      </div> : null}
    </div> : <div style={{display:'grid',gridTemplateColumns:'440px 1260px',gap:60,flex:1,alignItems:'center',paddingTop:32}}>
      <div style={{display:'flex',flexDirection:'column',gap:34}}>{title}{support}<Progress scene={scene}/></div>
      <VideoPanel scene={scene} portrait={false} square={false}/>
    </div>}
    <div style={{position:'absolute',bottom:portrait?117:square?35:31,left:portrait?80:square?64:70,right:portrait?80:square?64:70,height:3,background:'#ffffff15'}}>
      <div style={{height:'100%',background:`linear-gradient(90deg,${C.violet},${C.pink},${C.peach})`,width:`${interpolate(frame,[0,scene.seconds*fps],[0,100],clamp)}%`}}/>
    </div>
  </AbsoluteFill>;
}

function Outro({seconds}:{seconds:number}) {
  const frame = useCurrentFrame();
  const {width,height,fps} = useVideoConfig();
  const portrait=height>width,square=height===width;
  return <AbsoluteFill style={{padding:portrait?'140px 80px 190px':square?'60px':'70px',display:'flex',alignItems:'center',justifyContent:'center',gap:portrait?32:22}}>
    <Audio src={staticFile('audio/cove-chime.m4a')} volume={.5}/>
    <Img src={staticFile('brand/dark.png')} style={{width:portrait?360:square?225:250,height:portrait?360:square?225:250,scale:interpolate(frame,[0,22],[.83,1],{...clamp,easing:ease}),opacity:interpolate(frame,[0,12],[0,1],clamp)}}/>
    <div style={{fontFamily:'Caddie Display',fontSize:portrait?66:square?52:58,fontWeight:650,letterSpacing:'-.055em'}}>Caddie</div>
    <Interactive.Div name="Magic Cove ending" style={{textAlign:'center',fontFamily:'Caddie Display',fontWeight:700,letterSpacing:'-.05em',lineHeight:1.02,fontSize:portrait?93:square?65:87}}>A little magic.<br/><span style={{color:C.peach}}>A clearer plan.</span></Interactive.Div>
    <div style={{fontSize:portrait?35:square?27:30,color:C.muted}}>Open source. Optional AI.</div>
    <div style={{marginTop:portrait?26:14,padding:'17px 27px',border:'1px solid #a978ff66',borderRadius:100,fontSize:portrait?35:square?26:32,color:'#ffe2c6',background:'#ffffff06'}}>github.com/BotleApps/caddie</div>
    <div style={{fontSize:portrait?24:20,color:'#b9a6c8'}}>Explore the source · Watch the demo</div>
    <AbsoluteFill style={{pointerEvents:'none',background:'#100d1b',opacity:interpolate(frame,[seconds*fps-8,seconds*fps],[0,.08],clamp)}}/>
  </AbsoluteFill>;
}

export function CaddieVideo({cut}:{cut:Cut}) {
  const [handle] = useState(()=>delayRender('Load Caddie typography'));
  useEffect(()=>{fontPromise.then(()=>continueRender(handle));},[handle]);
  const frame=useCurrentFrame();
  const {fps,durationInFrames}=useVideoConfig();
  let cursor=0;
  return <AbsoluteFill style={{color:C.white,fontFamily:'Caddie Body, sans-serif'}}>
    <Backdrop/>
    <Audio src={staticFile('audio/cove-ambient.m4a')} volume={interpolate(frame,[0,fps,durationInFrames-2*fps,durationInFrames],[0,.42,.42,0],clamp)}/>
    {scenesFor(cut).map(scene=>{
      const from=cursor;const duration=Math.round(scene.seconds*fps);cursor+=duration;
      return <Sequence key={scene.id} name={scene.label} from={from} durationInFrames={duration}>
        {scene.kind==='hook'?<Hook/>:scene.kind==='outro'?<Outro seconds={scene.seconds}/>:<Clip scene={scene}/>}
      </Sequence>;
    })}
  </AbsoluteFill>;
}
