import {promisify} from 'node:util';
import {execFile} from 'node:child_process';
import {mkdir, mkdtemp, rm} from 'node:fs/promises';
import {availableParallelism, tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {selectComposition, renderMedia, renderStill} from '@remotion/renderer';

const root = fileURLToPath(new URL('../',import.meta.url));
const output = path.join(root,'output');
const temporary = await mkdtemp(path.join(tmpdir(),'packasense-render-'));
const run = promisify(execFile);
const browserExecutable = process.env.REMOTION_CHROME;
const stills = process.argv.slice(2).map(Number);
if (stills.some(frame => !Number.isInteger(frame) || frame < 0 || frame >= 3540)) {
  throw new Error('Still previews require frame numbers between 0 and 3539.');
}
await mkdir(output,{recursive:true});
try {
  const serveUrl=await bundle({entryPoint:path.join(root,'src/index.tsx'),publicDir:path.join(root,'public')});
  const composition=await selectComposition({serveUrl,id:'PackaSense',browserExecutable});
  if(stills.length) {
    for (const frame of stills) {
      await renderStill({serveUrl,composition,browserExecutable,frame,output:path.join(output,'preview-'+frame+'.png')});
      console.log('Preview',frame);
    }
  } else {
    const silent=path.join(temporary,'picture.mp4');
    let last=-5;
    await renderMedia({
      serveUrl,composition,browserExecutable,codec:'h264',outputLocation:silent,muted:true,
      imageFormat:'jpeg',jpegQuality:95,colorSpace:'bt709',pixelFormat:'yuv420p',crf:17,x264Preset:'fast',
      concurrency:Math.max(2,Math.min(7,availableParallelism()-2)),
      onProgress:({progress})=>{
        const pct=Math.floor(progress*100);
        if(pct>=last+5){ console.log('Render '+pct+'%');last=pct; }
      },
    });
    const final=path.join(output,'PackaSense_2_Minute_Pitch.mp4');
    await run('ffmpeg',['-v','error','-y','-i',silent,'-i',path.join(root,'public/mix.m4a'),'-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart','-t','118',final]);
    console.log(final);
  }
} finally {
  await rm(temporary,{recursive:true,force:true});
}
