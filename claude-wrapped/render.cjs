// Render index.html frame-by-frame to claude-wrapped.mp4 (1080x1920, 30 fps) with music.wav.
// Usage: node render.cjs [fps]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');

(async () => {
  const fps = Number(process.argv[2] || 30);
  const dir = __dirname;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('pageerror', e => { console.error('page error:', e.message); process.exit(1); });
  await page.goto('file://' + path.join(dir, 'index.html') + '?render');
  const duration = await page.evaluate(() => window.DURATION);
  const frames = Math.round(duration * fps);

  const ff = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-framerate', String(fps), '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-',
    '-i', path.join(dir, 'music.wav'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    '-c:a', 'aac', '-b:a', '192k', '-shortest',
    path.join(dir, 'claude-wrapped.mp4'),
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  const t0 = Date.now();
  for (let i = 0; i < frames; i++) {
    const url = await page.evaluate(t => { render(t); return document.getElementById('c').toDataURL('image/jpeg', 0.96); }, i / fps);
    const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 150 === 0) console.log(`frame ${i}/${frames}  (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
  console.log('done: claude-wrapped.mp4');
})();
