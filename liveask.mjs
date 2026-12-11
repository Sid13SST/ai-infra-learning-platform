import puppeteer from './node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
import { setTimeout as sleep } from 'node:timers/promises';

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await b.newPage();
const calls = [];
p.on('request', (r) => { if (r.url().includes('workers.dev')) calls.push(r.method() + ' ' + r.url()); });
p.on('console', (m) => { if (m.type() === 'error') console.log('console error:', m.text().slice(0, 200)); });
await p.setViewport({ width: 1440, height: 950, deviceScaleFactor: 1 });
await p.goto('https://sid13sst.github.io/ai-infra-learning-platform/#/topic/a4-iterators', { waitUntil: 'networkidle0' });
await sleep(800);
await p.click('.drawer-toggle');
await sleep(400);
await p.type('.drawer-foot input', 'Why does a generator keep its state between calls, and what happens when it is exhausted?', { delay: 8 });
await sleep(200);
await p.click('.drawer-foot button');
for (let i = 0; i < 60; i += 1) {
  const done = await p.evaluate(() => Boolean(document.querySelector('.msg.assistant')) || !document.querySelector('.msg.note:last-child'));
  const answer = await p.evaluate(() => { const a = document.querySelector('.msg.assistant'); return a ? a.textContent.length : 0; });
  if (answer > 40) break;
  await sleep(1000);
}
await sleep(1200);
const text = await p.evaluate(() => {
  const a = document.querySelector('.msg.assistant');
  const note = [...document.querySelectorAll('.msg.note')].map((n) => n.textContent).slice(-1)[0] || '';
  return { answer: a ? a.textContent : null, note };
});
await p.screenshot({ path: '/tmp/design/live-answer.png' });
console.log(JSON.stringify({ workerCalls: calls, answerHead: text.answer ? text.answer.slice(0, 500) : null, note: text.note.slice(0, 300) }, null, 1));
await b.close();
