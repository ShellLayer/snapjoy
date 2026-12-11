// Run the real studio with its own illustrated source and an isolated library.
const { _electron: electron } = require('@playwright/test');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { graphicsArgs } = require('./test-graphics.cjs');
const config = require('../package.json');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'docs', config.version);

(async () => {
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'snapjoy-polish-'));
  const env = { ...process.env, LUMI_TEST: '1', LUMI_TEST_DATA: data };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({
    args: [root, '--use-fake-device-for-media-stream', ...graphicsArgs], env, timeout: 60000
  });
  try {
    const page = await app.firstWindow();
    const errors = [];
    const reports = [];
    page.on('pageerror', err => errors.push(err.message));
    await fs.mkdir(output, { recursive: true });
    await page.locator('.effect-card').first().waitFor();
    await page.evaluate(async () => {
      // Any accidental use of the camera during the demonstration is a failure.
      window.cameraRequests = 0;
      navigator.mediaDevices.getUserMedia = async () => {
        window.cameraRequests++;
        throw new DOMException('Permission denied in preview', 'NotAllowedError');
      };
      const art = new Image();
      art.src = './studio-art.svg';
      await art.decode();
      if (!getComputedStyle(document.querySelector('.welcome'), '::after').backgroundImage.includes('studio-art.svg')) {
        throw new Error('Welcome illustration is missing');
      }
    });
    async function size(width, height) {
      await app.evaluate(({ BrowserWindow }, dims) => BrowserWindow.getAllWindows()[0].setSize(...dims), [width, height]);
      await page.waitForFunction(([w,h]) => innerWidth === w && innerHeight === h, [width, height]);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    }
    async function capture(name, selectors) {
      await page.locator('#toast').waitFor({ state: 'hidden', timeout: 12000 });
      const report = await page.evaluate(selectors => {
        const bounds = el => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return { x, y, width, height };
        };
        const controls = selectors.map(selector => {
          const el = document.querySelector(selector);
          const rect = bounds(el);
          const hit = document.elementFromPoint(rect.x + rect.width/2, rect.y + rect.height/2);
          return {
            selector, ...rect,
            visible: rect.width > 0 && rect.height > 0 && rect.x >= 0 && rect.y >= 0 &&
              rect.x + rect.width <= innerWidth && rect.y + rect.height <= innerHeight && el.contains(hit)
          };
        });
        return {
          viewport: [innerWidth, innerHeight],
          overflows: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
          preview: bounds(document.querySelector('#viewfinder')),
          controls
        };
      }, selectors);
      await page.screenshot({ path: path.join(output, name + '.png') });
      assert.equal(report.overflows, false, name + ' overflows the window');
      for (const control of report.controls) assert.ok(control.visible, name + ' hidden control ' + control.selector);
      reports.push({ name, ...report });
    }
    const welcome = ['#startCamera', '#demoCamera', '#focusButton', '#cueMode', '#albumButton', '#surpriseEffect'];
    const demo = ['#demoPose', '#useCamera', '#shutter', '#mirrorButton', '#timerSelect'];
    await size(1440, 900);
    await capture('新版欢迎页', welcome);
    await size(1040, 760);
    await capture('紧凑欢迎页', welcome);
    await page.locator('#demoCamera').click();
    await page.locator('#demoPose').waitFor();
    await page.locator('#sizeSelect').selectOption('640');
    await page.locator('#aspectSelect').selectOption('4:3');
    await page.locator('#timerSelect').selectOption('0');
    await page.locator('[data-category="scene"]').click();
    await page.locator('[data-effect="121"]').click();
    await page.locator('#shutter').click();
    await page.waitForFunction(() => document.querySelectorAll('.recent-photo').length === 1);
    await page.locator('#demoPose').click();
    await page.locator('[data-effect="122"]').click();
    await page.locator('#shutter').click();
    await page.waitForFunction(() => document.querySelectorAll('.recent-photo').length === 2);
    await page.locator('#demoPose').click();
    await page.locator('[data-category="art"]').click();
    await page.locator('[data-effect="130"]').click();
    await page.locator('#shutter').click();
    await page.waitForFunction(() => document.querySelectorAll('.recent-photo').length === 3);
    await page.locator('[data-category="interactive"]').click();
    await page.locator('[data-effect="135"]').click();
    await capture('小熊试装', [...demo, '#freezeEffect', '#resetEffectFocus']);
    await page.locator('[data-mode="strip"].mode-button').click();
    await size(980, 720);
    await page.locator('#previewStories').click();
    assert.equal(await page.locator('#storyCards button canvas').count(), 3);
    await capture('四格故事样片', ['[data-close="storyDialog"]', ...['space', 'garden', 'comic'].map(id => '#storyCards [data-story="'+id+'"]')]);
    await page.locator('#storyCards [data-story="garden"]').click();
    assert.equal(await page.locator('#storySelect').inputValue(), 'garden');
    await page.locator('#stripShuffle').check();
    await capture('紧凑四格故事', [...demo, '#storySelect', '#previewStories', '#stripShuffle', '#cueMode']);
    await size(1440, 900);
    await page.locator('[data-category="scene"]').click();
    await page.locator('[data-effect="121"]').click();
    await page.locator('#stripShuffle').uncheck();
    await capture('花园摄影棚', [...demo, '#storySelect', '#stripShuffle', '#cueMode']);
    await page.locator('#shutter').click();
    await page.locator('#countdownOverlay').waitFor();
    await page.waitForFunction(() => document.querySelector('#countdownNumber').textContent === '2');
    const cue = await page.evaluate(() => {
      const num = document.querySelector('#countdownNumber'), label = document.querySelector('#countdownLabel');
      const r = num.getBoundingClientRect(), t = label.getBoundingClientRect();
      return {
        opacity: getComputedStyle(num).opacity,
        legible: parseFloat(getComputedStyle(num).fontSize) >= 28,
        separated: r.right <= t.x && t.bottom <= document.querySelector('#cancelCapture').getBoundingClientRect().y,
        text: label.textContent
      };
    });
    assert.ok(cue.opacity === '1' && cue.legible && cue.separated && cue.text.includes('双手托下巴'), JSON.stringify(cue));
    await capture('四格动作提示', ['#cancelCapture']);
    await page.waitForFunction(() => document.querySelectorAll('.recent-photo').length === 4, null, { timeout: 50000 });
    const story = await page.evaluate(async () => (await window.booth.listPhotos()).photos.find(p => p.story === 'garden'));
    assert.ok(story && story.mode === 'strip' && story.width > 1280 && story.height > 960);
    await fs.copyFile(path.join(data, 'photos', story.id + '.png'), path.join(output, '花园日记实拍.png'));
    await page.locator('#albumButton').click();
    await page.waitForFunction(() => document.querySelectorAll('.album-photo').length === 4);
    await page.evaluate(() => Promise.all([...document.querySelectorAll('.album-photo img')].map(img => img.decode())));
    await capture('本地相册', ['[data-close="albumDialog"]', '.album-photo', '#albumFolder']);
    await page.locator('.album-photo').first().click();
    await page.locator('#fullPhoto').evaluate(img => img.decode());
    await capture('四格成片回看', ['#exportPhoto', '#nextPhoto', '[data-close="photoDialog"]']);
    await page.locator('[data-close="photoDialog"]').click();
    await page.locator('[data-close="albumDialog"]').click();
    assert.equal(await page.evaluate(() => window.cameraRequests), 0);
    // Simulate a denial only after all demonstration steps, without using a device.
    await size(980, 720);
    await page.locator('#useCamera').click();
    await page.locator('#cameraSettings').waitFor();
    await capture('相机授权提示', ['#cameraSettings', '#startCamera', '#demoCamera']);
    assert.deepEqual(errors, []);
    await fs.writeFile(path.join(output, 'visual-review.json'), JSON.stringify({
      source: 'Built-in bear studio in an isolated library. Camera access stubbed to deny all requests.',
      reports, errors
    }, null, 2) + '\n');
    console.log(JSON.stringify({ pages: reports.map(r => r.name), errors }));
  } finally { await app.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
