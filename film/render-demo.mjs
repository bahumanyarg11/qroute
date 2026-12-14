// Render the QRouteDemo film (or any composition) with a local Chromium.
//   node render-demo.mjs stills 0,450,900          -> OUTDIR/s<frame>.jpg (half size)
//   node render-demo.mjs full out.mp4               -> h264, crf 18
// Env: COMP (default QRouteDemo), OUTDIR (stills), BROWSER (Chrome/Chromium binary), GL (angle|swangle|egl|vulkan|swiftshader),
//      CONCURRENCY (default 4), SCALE (stills, default 0.5), FRAMES (full: "a-b" range)
// The committed deliverable was then converted to standard-range yuv420p with faststart (SSIM 0.997 vs the raw render):
//   ffmpeg -i raw.mp4 -vf "scale=in_range=pc:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 18 \
//     -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -an out.mp4
import {bundle} from '@remotion/bundler';
import {renderStill, renderMedia, selectComposition, openBrowser} from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const [mode, arg] = process.argv.slice(2);
const id = process.env.COMP || 'QRouteDemo';
const browserExecutable = process.env.BROWSER || null;
const gl = process.env.GL || null;
const chromiumOptions = gl ? {gl} : {};
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts')});
const browser = await openBrowser('chrome', {browserExecutable, chromiumOptions});
const comp = await selectComposition({serveUrl, id, puppeteerInstance: browser, browserExecutable, chromiumOptions});

if (mode === 'stills') {
  const out = process.env.OUTDIR || 'stills';
  fs.mkdirSync(out, {recursive: true});
  for (const fr of arg.split(',').map(Number)) {
    const t0 = Date.now();
    await renderStill({serveUrl, composition: comp, frame: fr, output: path.resolve(out, `s${String(fr).padStart(4, '0')}.jpg`), imageFormat: 'jpeg', jpegQuality: 88,
      scale: Number(process.env.SCALE || 0.5), puppeteerInstance: browser, browserExecutable, chromiumOptions});
    console.log('still', fr, `${Date.now() - t0} ms`);
  }
} else {
  let last = 0;
  const t0 = Date.now();
  const range = process.env.FRAMES ? process.env.FRAMES.split('-').map(Number) : null;
  await renderMedia({serveUrl, composition: comp, codec: 'h264', crf: 18, pixelFormat: 'yuv420p', outputLocation: arg,
    concurrency: Number(process.env.CONCURRENCY || 4), frameRange: range, browserExecutable, chromiumOptions, timeoutInMilliseconds: 120000,
    onProgress: ({progress}) => { if (progress - last >= 0.02) { last = progress; console.log('progress', Math.round(progress * 100) + '%', Math.round((Date.now() - t0) / 1000) + 's'); } }});
  console.log('done', arg, Math.round((Date.now() - t0) / 1000) + 's');
}
await browser.close({silent: true});
