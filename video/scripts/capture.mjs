import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const base = process.argv[2] ?? 'http://localhost:4376';
const output = new URL('../public/prototype/', import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}, deviceScaleFactor: 1.5});
  const visit = async (path, selector) => {
    await page.goto(new URL(path, base).href);
    await page.locator(selector).first().waitFor();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.querySelectorAll('img')].filter((img) => img.loading !== 'lazy').map((img) => img.decode().catch(() => {})));
    });
    await page.waitForTimeout(450);
  };
  const capture = (name, selector) => (selector ? page.locator(selector).first() : page).screenshot({
    path: fileURLToPath(new URL(name + '.jpg', output)), type: 'jpeg', quality: 93, animations: 'disabled',
  });
  await visit('/projects/new', '.creation-mode-grid');
  await capture('entry', '.creation-mode-grid');
  await visit('/projects/produce-punnet/overview', '.preview-frame');
  await capture('produce');
  const scratch = await mkdtemp(join(tmpdir(), 'packasense-capture-'));
  try {
    const context = await browser.newContext({
      viewport: {width:1440,height:900},
      recordVideo: {dir:scratch,size:{width:1440,height:900}},
    });
    const recording = await context.newPage();
    await recording.goto(new URL('/projects/produce-punnet/overview',base).href);
    await recording.locator('.preview-frame').waitFor();
    await recording.locator('.preview-frame img').first().evaluate(img=>img.decode());
    await recording.waitForTimeout(2600);
    await recording.mouse.move(1008,640);
    await recording.mouse.wheel(0,340);
    await recording.waitForTimeout(1300);
    await recording.mouse.wheel(0,-340);
    await recording.waitForTimeout(4500);
    const video = recording.video();
    await context.close();
    await promisify(execFile)('ffmpeg',['-v','error','-y','-sseof','-6.5','-i',await video.path(),
      '-an','-vf','fps=30','-c:v','libx264','-pix_fmt','yuv420p','-crf','15',
      '-movflags','+faststart',fileURLToPath(new URL('prototype.mp4',output))]);
  } finally {
    await rm(scratch, {recursive:true,force:true});
  }
} finally {
  await browser.close();
}
