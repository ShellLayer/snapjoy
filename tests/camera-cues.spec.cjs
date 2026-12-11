const { test, expect, _electron: electron } = require('@playwright/test');
const fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path');
const { graphicsArgs } = require('../tools/test-graphics.cjs');

test('camera cues use only local Mandarin, drop stale speech, fall back to audible tones and stop on cancel', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'snapjoy-cues-'));
  const env = { ...process.env, LUMI_TEST: '1', LUMI_TEST_DATA: dir };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({
    args: [path.resolve(__dirname, '..'), '--use-fake-device-for-media-stream', '--mute-audio', ...graphicsArgs],
    env, timeout: 60000
  });
  try {
    const page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    const result = await page.evaluate(async () => {
      const { CameraCues } = await import('./camera-cues.js');
      // Render into an offline audio buffer to check actual samples without
      // relying on a specific CI machine's speakers or installed speech packs.
      const contexts = [];
      window.AudioContext = class {
        constructor() {
          const ctx = new OfflineAudioContext(1, 24000, 24000);
          Object.defineProperty(ctx, 'state', { value: 'running' });
          contexts.push(ctx);
          return ctx;
        }
      };
      const synth = new EventTarget(), spoken = [];
      const local = { lang: 'zh-CN', localService: true };
      let voices = [{ lang: 'zh-CN', localService: false }, { lang: 'en-US', localService: true }];
      let active;
      synth.getVoices = () => voices;
      synth.speak = u => { spoken.push(u); active = u; u.onstart(); };
      synth.cancel = () => { active = null; };
      Object.defineProperty(window, 'speechSynthesis', { value: synth });
      window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
      const statuses = [], cues = new CameraCues(status => statuses.push(status));
      cues.prepare(); cues.preview(); cues.prompt('挥手说再见'); cues.tick(3); cues.shutter();
      const silent = !contexts.length && !spoken.length;
      cues.setMode('voice'); cues.prepare(); cues.tick(3);
      const noWebSpeech = !spoken.length && cues.status === 'fallback';
      const samples = (await contexts[0].startRendering()).getChannelData(0);
      const peak = samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);

      voices.push(local);
      synth.dispatchEvent(new Event('voiceschanged'));
      cues.prompt('挥手说再见'); cues.tick(3);
      active.onend(); cues.tick(2);
      const stale = active;
      cues.tick(1);
      stale.onerror({ error: 'canceled' });
      const lastIsCurrent = active?.text === '一' && cues.status === 'voice';
      cues.stop();
      const canceled = !active;

      const failure = new CameraCues();
      failure.setMode('voice'); failure.prepare(); failure.prompt('双手比个心');
      active.onerror({ error: 'synthesis-failed' });
      const failedSamples = (await contexts[1].startRendering()).getChannelData(0);
      const recovered = failure.status === 'fallback' && failedSamples.some(s => Math.abs(s) > .01);

      const tones = new CameraCues();
      tones.setMode('tone'); tones.prepare(); tones.shutter();
      const bell = (await contexts[2].startRendering()).getChannelData(0);
      const twoNotes = bell.slice(0, 1200).some(s => Math.abs(s) > .01) &&
        bell.slice(1400, 3600).some(s => Math.abs(s) > .01) && bell.slice(8000).every(s => s === 0);
      const muted = new CameraCues();
      muted.setMode('tone'); muted.preview(); muted.setMode('off');
      const stopped = (await contexts[3].startRendering()).getChannelData(0).every(s => s === 0);
      return { silent, noWebSpeech, peak, statuses, lastIsCurrent, canceled, recovered, twoNotes, stopped,
        texts: spoken.map(u => u.text), localOnly: spoken.every(u => u.voice === local) };
    });
    expect(result.silent && result.noWebSpeech && result.localOnly).toBe(true);
    expect(result.statuses).toEqual(['fallback', 'voice']);
    expect(result.texts).toEqual(['挥手说再见', '二', '一', '双手比个心']);
    expect(result.lastIsCurrent && result.canceled && result.recovered).toBe(true);
    expect(result.peak).toBeGreaterThan(.01);
    expect(result.peak).toBeLessThan(.2);
    expect(result.twoNotes && result.stopped).toBe(true);
  } finally { await app.close(); }
});
