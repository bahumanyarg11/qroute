// node render.mjs stills 700,1200 | node render.mjs full <out.mp4>
import {bundle} from '@remotion/bundler';
import {renderStill, renderMedia, selectComposition} from '@remotion/renderer';
import path from 'node:path';
const [mode, arg] = process.argv.slice(2);
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const comp = await selectComposition({serveUrl, id: 'QRoutePitch'});
if (mode === 'stills') {
  for (const fr of arg.split(',').map(Number)) {
    await renderStill({serveUrl, composition: comp, frame: fr, output: path.resolve(process.env.OUTDIR, `s${fr}.jpg`), imageFormat: 'jpeg', scale: 0.5});
    console.log('still', fr);
  }
} else {
  let last = 0;
  await renderMedia({serveUrl, composition: comp, codec: 'h264', crf: 18, outputLocation: arg, concurrency: 8,
    onProgress: ({progress}) => { if (progress - last >= 0.05) { last = progress; console.log('progress', Math.round(progress * 100) + '%'); } }});
  console.log('done', arg);
}
