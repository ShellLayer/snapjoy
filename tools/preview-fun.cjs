// Capture actual output from the built-in bear studio. No real media devices,
// existing user data, screenshots of a personal album, or external assets.
const { _electron: electron, expect } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { graphicsArgs } = require('./test-graphics.cjs');
const { version } = require('../package.json');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'docs', version);

(async () => {
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'snapjoy-fun-preview-'));
  const env = { ...process.env, LUMI_TEST: '1', LUMI_TEST_DATA: data };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({
    args: [root, '--use-fake-device-for-media-stream', '--mute-audio', ...graphicsArgs],
    env, timeout: 60000
  });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(30000);
    const errors = [], reports = [];
    page.on('pageerror', err => errors.push(err.message));
    await fs.mkdir(output, { recursive: true });
    await page.locator('.effect-card').first().waitFor();
    const click = selector => page.locator(selector).click();
    const select = (selector, value) => page.locator(selector).selectOption(value);
    const settled = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.evaluate(() => {
      window.deviceRequests = 0;
      navigator.mediaDevices.getUserMedia = async () => {
        window.deviceRequests++;
        throw new Error('The illustrated studio must not access a media device');
      };
    });
    async function size(width, height) {
      await app.evaluate(({ BrowserWindow }, dims) => BrowserWindow.getAllWindows()[0].setContentSize(...dims), [width, height]);
      await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height], { timeout: 10000 });
      await settled();
    }
    async function capture(name, selectors, save = true, inMotion = false) {
      if (!inMotion) {
        await page.locator('#toast').waitFor({ state: 'hidden', timeout: 12000 });
        await settled();
      }
      const result = await page.evaluate(selectors => {
        const controls = selectors.map(selector => {
          const el = document.querySelector(selector);
          const { x, y, width, height, right, bottom } = el.getBoundingClientRect();
          const hit = document.elementFromPoint(x + width / 2, y + height / 2);
          return { selector, x, y, width, height, right, bottom, reachable: el.contains(hit) &&
            width > 0 && height > 0 && x >= 0 && y >= 0 && right <= innerWidth && bottom <= innerHeight };
        });
        const problems = [];
        for (const [i, a] of controls.entries()) {
          if (!a.reachable) problems.push('unreachable: ' + a.selector);
          for (const b of controls.slice(i + 1)) {
            if (Math.min(a.right, b.right) - Math.max(a.x, b.x) > 1 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 1) problems.push(a.selector + ' overlaps ' + b.selector);
          }
        }
        if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight)
          problems.push('window overflow');
        return { viewport: [innerWidth, innerHeight], controls: controls.length, problems };
      }, selectors);
      if (save || result.problems.length) await page.screenshot({ path: path.join(output, name + '.png') });
      assert.deepEqual(result.problems, [], name + ' ' + result.problems.join(', '));
      reports.push({ name, ...result });
      console.log(name, result.viewport.join('×'), result.controls, 'controls checked');
    }
    async function choose(id) {
      if (!await page.locator('#playDialog').isVisible()) await click('#changePlay');
      await click('#playChoices [data-play="' + id + '"]');
      await page.locator('#playOptions[data-play="' + id + '"]').waitFor();
      await page.locator('#playIcon').evaluate(i => i.decode());
    }
    async function saved(play, filename) {
      let item;
      await expect.poll(async () => {
        item = await page.evaluate(async id => (await window.booth.listPhotos()).photos.find(p => p.play === id), play);
        return !!item;
      }, { timeout: 60000, message: play + ' was not added to the temporary album' }).toBe(true);
      if (filename) await fs.copyFile(path.join(data, 'photos', item.id + (item.kind === 'gif' ? '.gif' : '.png')), path.join(output, filename));
      return item;
    }
    const choices = ['[data-close="playDialog"]', ...['bounce', 'stopmotion', 'scan', 'clone'].map(id => '#playChoices [data-play="' + id + '"]')];
    const common = ['#changePlay', '#playButton', '#shutter', '#demoPose', '#useCamera', '#focusButton', '#mirrorButton'];
    const stop = [...common, '#previewFrames', '#frameDelay', '#saveAnimation', '#onionSkin', '#undoFrame', '#clearFrames'];
    await size(1440, 900);
    await click('#demoCamera');
    await select('#sizeSelect', '640');
    await select('#aspectSelect', '16:9');
    await select('#timerSelect', '0');
    await click('#playButton');
    await page.locator('#playDialog').waitFor();
    const illustrations = await page.locator('#playChoices img').evaluateAll(imgs => Promise.all(imgs.map(async i => {
      await i.decode(); return [i.naturalWidth, i.naturalHeight];
    })));
    assert.deepEqual(illustrations, Array(4).fill([320, 190]));
    await capture('趣玩选择', choices);
    await size(980, 720);
    await capture('紧凑趣玩选择', choices);

    await choose('scan');
    await select('#scanDirection', 'down');
    await select('#scanTime', '7');
    await capture('紧凑扫描控件', [...common, '#scanDirection', '#scanTime', '#timerSelect'], false);
    await size(1440, 900);
    await click('#shutter');
    await page.waitForFunction(() => !document.querySelector('#scanLine').hidden && document.querySelector('#progressBar').value >= 24, null, { polling: 30 });
    await capture('时空扫描', ['#cancelCapture'], true, true);
    await saved('scan');

    await choose('clone');
    await click('[data-panel="stickers"]');
    await click('[data-sticker="stars"]');
    await click('[data-panel="effects"]');
    await click('#shutter');
    await page.locator('#undoPlay').waitFor();
    await click('#demoPose');
    await click('[data-panel="stickers"]');
    await click('#clearStickers');
    await click('[data-sticker="bow"]');
    await click('[data-panel="effects"]');
    await capture('分身合影第二步', [...common, '#undoPlay', '#timerSelect']);
    await size(980, 720);
    await capture('紧凑分身控件', [...common, '#undoPlay', '#timerSelect'], false);
    await click('#shutter');
    const clone = await saved('clone', '分身合影实拍.png');
    assert.deepEqual([clone.width, clone.height], [640, 360]);

    await choose('bounce');
    await click('[data-panel="stickers"]');
    await click('#clearStickers');
    await click('[data-panel="effects"]');
    await click('[data-category="scene"]');
    await click('[data-effect="120"]');
    await select('#bounceSpeed', '100');
    await capture('回旋动图取景', [...common, '#bounceSpeed', '#timerSelect']);
    await click('#shutter');
    const bounce = await saved('bounce', '回旋动图实拍.gif');
    assert.equal(bounce.kind, 'gif');
    const bytes = await fs.readFile(path.join(output, '回旋动图实拍.gif'));
    const motion = await page.evaluate(async base64 => {
      const decoder = new ImageDecoder({ data: Uint8Array.from(atob(base64), ch => ch.charCodeAt(0)), type: 'image/gif' });
      await decoder.tracks.ready;
      const count = decoder.tracks.selectedTrack.frameCount;
      const canvas = document.createElement('canvas');
      canvas.width = 160; canvas.height = 90;
      const c = canvas.getContext('2d', { willReadFrequently: true });
      const hashes = [];
      for (let frameIndex = 0; frameIndex < count; frameIndex++) {
        const { image } = await decoder.decode({ frameIndex });
        c.drawImage(image, 0, 0, 160, 90); image.close();
        let hash = 2166136261;
        for (const v of c.getImageData(0, 0, 160, 90).data) hash = Math.imul(hash ^ v, 16777619);
        hashes.push(hash >>> 0);
      }
      decoder.close();
      return { frames: count, distinct: new Set(hashes).size, reverse: hashes.slice(1, count / 2).every((h, i) => h === hashes[count - 1 - i]) };
    }, bytes.toString('base64'));
    assert.ok(motion.frames === 30 && motion.distinct >= 4 && motion.reverse, JSON.stringify(motion));

    await choose('stopmotion');
    for (let i = 1; i <= 5; i++) {
      await click('#demoPose');
      await click('#shutter');
      await expect(page.locator('#frameList canvas')).toHaveCount(i);
    }
    await capture('紧凑定格动画', stop);
    const thumbs = () => page.locator('#frameList canvas').evaluateAll(frames => frames.map(c => c.toDataURL()));
    const before = await thumbs();
    await click('#frameList canvas:nth-child(3)');
    await expect(page.locator('#saveAnimation')).toBeDisabled();
    await expect(page.locator('#playGuide')).toContainText('重拍第 3 帧');
    await click('#demoPose');
    await capture('逐帧重拍', [...stop, '#frameList canvas:nth-child(3)']);
    await click('#shutter');
    await expect(page.locator('#saveAnimation')).toBeEnabled();
    const after = await thumbs();
    assert.deepEqual(after.map((img, i) => img !== before[i]), [false, false, true, false, false]);
    await size(1440, 900);
    await capture('定格动画', stop);
    await click('#previewFrames');
    await page.locator('#frameList .playing').first().waitFor();
    await click('#previewFrames');
    await click('#saveAnimation');
    const animation = await saved('stopmotion');
    assert.equal(animation.frames, 5);
    await click('#albumButton');
    await page.waitForFunction(() => document.querySelectorAll('.album-photo').length === 4);
    await page.evaluate(() => Promise.all([...document.querySelectorAll('.album-photo img')].map(i => i.decode())));
    await capture('趣玩相册', ['#albumFolder', '[data-close="albumDialog"]', '[data-media="gif"]', '.album-photo']);
    await click('[data-media="gif"]');
    assert.equal(await page.locator('.album-photo').count(), 2);
    await size(980, 720);
    await capture('紧凑动图相册', ['#albumFolder', '[data-close="albumDialog"]', '[data-media="gif"]', '.album-photo']);
    await click('.album-photo:nth-child(2)');
    await page.locator('#fullPhoto').evaluate(i => i.decode());
    assert.match(await page.locator('#fullPhoto').getAttribute('src'), /\.gif$/);
    await capture('动图回看', ['#exportPhoto', '#previousPhoto', '[data-close="photoDialog"]'], false);
    const requests = await page.evaluate(() => window.deviceRequests);
    assert.equal(requests, 0);
    assert.deepEqual(errors, []);
    const report = { source: 'Built-in bear, isolated library', deviceRequests: requests, errors, motion, reports };
    await fs.writeFile(path.join(output, 'fun-layout-review.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report));
  } finally {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(w => w.destroy())).catch(() => {});
    await app.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
