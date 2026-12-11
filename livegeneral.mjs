import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import { setTimeout as sleep } from 'node:timers/promises';

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 950, deviceScaleFactor: 1 });
await p.goto('https://sid13sst.github.io/ai-infra-learning-platform/#/', { waitUntil: 'networkidle0' });
await sleep(900);
await p.click('.drawer-toggle');
await sleep(400);

async function ask(q, file) {
  const before = await p.evaluate(() => document.querySelectorAll('.msg.assistant').length);
  await p.type('.drawer-foot input', q, { delay: 5 });
  await sleep(150);
  await p.click('.drawer-foot button');
  for (let i = 0; i < 75; i += 1) {
    const n = await p.evaluate(() => document.querySelectorAll('.msg.assistant').length);
    if (n > before) break;
    await sleep(1000);
  }
  await sleep(1500);
  const last = await p.evaluate(() => {
    const all = [...document.querySelectorAll('.msg.assistant')];
    return all.length ? all[all.length - 1].textContent : null;
  });
  await p.screenshot({ path: file });
  console.log('Q: ' + q);
  console.log('A: ' + (last ? last.slice(0, 400) : 'NONE'));
  console.log('---');
  return last;
}

await ask('I have rice, eggs and half an onion. What can I cook in 15 minutes?', '/tmp/design/gen-cook.png');
await ask('Will it rain in Bengaluru tomorrow evening?', '/tmp/design/gen-weather.png');
await b.close();
