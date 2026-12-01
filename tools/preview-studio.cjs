// Reproducible UI review using the bundled illustration; never requests a real camera.
const { _electron: electron } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { graphicsArgs } = require('./test-graphics.cjs');
const root = path.resolve(__dirname, '..');
const config = require('../package.json');

(async () => {
  const data = await fs.mkdtemp(path.join(os.tmpdir(), 'snapjoy-studio-preview-'));
  const env = { ...process.env, LUMI_TEST: '1', LUMI_TEST_DATA: data };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ args: [root, '--use-fake-device-for-media-stream', ...graphicsArgs], env, timeout: 60000 });
  const out = path.join(root, 'docs', config.version);
  await fs.mkdir(out, { recursive: true });
  const reviews = [];
  try {
    const page = await app.firstWindow();
    await page.waitForSelector('.effect-card');
    const resize = async (width, height) => {
      await app.evaluate(({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0].setSize(...size), [width, height]);
      await page.waitForFunction(([width, height]) => innerWidth === width && innerHeight === height, [width, height]);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };
    const capture = async (name, selectors, checkLibrary = true) => {
      await page.locator('#toast').waitFor({ state: 'hidden', timeout: 10000 });
      const metrics = await page.evaluate(selectors => {
        const rect = node => {
          const r = node.getBoundingClientRect();
          return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
        };
        const controls = Object.fromEntries(selectors.map(selector => [selector, rect(document.querySelector(selector))]));
        return {
          viewport: { width: innerWidth, height: innerHeight },
          document: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight },
          preview: rect(document.querySelector('#viewfinder')),
          library: rect(document.querySelector('.effect-scroll')),
          panel: rect(document.querySelector('.effects-panel')),
          controls
        };
      }, selectors);
      assert.ok(metrics.document.width <= metrics.viewport.width, `${name}: horizontal overflow`);
      assert.ok(metrics.document.height <= metrics.viewport.height, `${name}: global vertical overflow`);
      for (const [selector, r] of Object.entries(metrics.controls)) {
        assert.ok(r.width > 0 && r.height > 0, `${name}: ${selector} is hidden`);
        assert.ok(r.x >= 0 && r.y >= 0 && r.right <= metrics.viewport.width && r.bottom <= metrics.viewport.height, `${name}: ${selector} clipped by viewport`);
      }
      if (checkLibrary) assert.ok(metrics.library.height >= 120, `${name}: library has no usable scroll area`);
      await page.screenshot({ path: path.join(out, `${name}.png`) });
      reviews.push({ name, ...metrics });
    };
    const common = ['#shutter', '#aspectSelect', '#sizeSelect', '#focusButton', '#favoriteFilter', '#surpriseEffect'];
    await resize(1440, 900);
    await capture('摄影棚-欢迎-1440', [...common, '#startCamera']);
    await page.evaluate(async () => {
      const { createSample } = await import('./effects.js');
      const source = createSample();
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 960;
        canvas.height = 720;
        canvas.getContext('2d').drawImage(source, 0, 0, 960, 720);
        return canvas.captureStream(0);
      };
    });
    await page.locator('#startCamera').click();
    await page.waitForFunction(() => document.querySelector('#cameraStatus').textContent === '正在取景');
    await page.locator('[data-category="interactive"]').click();
    await page.getByRole('button', { name: '花瓣分身', exact: true }).click();
    await page.locator('#intensity').fill('100');
    await page.locator('#motionSpeed').selectOption('1.5');
    await page.locator('#freezeEffect').click();
    await page.evaluate(() => { document.querySelector('#cameraStatus span').textContent = '内置插画 · 创意特效演示'; });
    const interactive = [...common, '#motionSpeed', '#freezeEffect', '#resetEffectFocus', '#favoriteEffect'];
    await capture('摄影棚-互动-1440', interactive);
    await resize(1040, 760);
    await capture('摄影棚-互动-1040', interactive);
    await page.locator('[data-mode="strip"]').click();
    await page.locator('#stripShuffle').check();
    await capture('摄影棚-惊喜四连拍-1040', [...interactive, '#stripShuffleControl', '#timerSelect', '#mirrorButton']);
    await page.locator('[data-mode="single"]').click();
    await page.getByRole('button', { name: '霓虹取景框', exact: true }).click();
    await resize(1440, 900);
    const preview = await page.locator('#decorationCanvas').boundingBox();
    await page.mouse.move(preview.x + preview.width * .5, preview.y + preview.height * .5);
    await page.mouse.down();
    await page.mouse.move(preview.x + preview.width * .6, preview.y + preview.height * .3, { steps: 5 });
    await page.mouse.up();
    await capture('摄影棚-霓虹取景-1440', [...common, '#resetEffectFocus', '#favoriteEffect']);
    await resize(1040, 760);
    await page.locator('#aspectSelect').selectOption('9:16');
    await capture('摄影棚-竖屏-1040', [...common, '#resetEffectFocus', '#favoriteEffect']);
    await page.locator('#focusButton').click();
    await capture('摄影棚-大取景-1040', ['#shutter', '#aspectSelect', '#sizeSelect', '#focusButton', '#timerSelect'], false);
    await page.locator('#focusButton').click();
    await page.locator('#aspectSelect').selectOption('16:9');
    await page.locator('[data-panel="stickers"]').click();
    await page.locator('[data-sticker-category="masks"]').click();
    await page.locator('[data-sticker="mask-cat"]').click();
    const maskControls = ['#anchorSelect', '#stickerOffsetX', '#stickerOffsetY', '#stickerSize', '#stickerRotation', '#followFace', '#duplicateSticker', '#frontSticker'];
    const maskReachability = [];
    for (const selector of maskControls) {
      await page.locator(selector).scrollIntoViewIfNeeded();
      const box = await page.locator(selector).boundingBox();
      const panel = await page.locator('.effects-panel').boundingBox();
      assert.ok(box && box.y >= panel.y && box.y + box.height <= panel.y + panel.height, `${selector} cannot be reached in mask editor`);
      maskReachability.push({ selector, accessible: true });
    }
    await capture('摄影棚-面具编辑-1040', ['#shutter', '#anchorSelect', '#stickerOffsetX', '#stickerOffsetY', '#stickerSize', '#stickerRotation', '#followFace']);
    reviews.push({ name: 'mask-editor-scroll', controls: maskReachability });
    await fs.writeFile(path.join(out, 'studio-layout-review.json'), JSON.stringify(reviews, null, 2));
    console.log(JSON.stringify({ output: out, reviewed: reviews.map(({ name, preview, library }) => ({ name, preview, library })) }, null, 2));
  } finally {
    await app.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
