import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc/gifenc.esm.js';

self.onmessage = ({ data: { images, delayMs, pingPong } }) => {
  const { width, height } = images[0];
  const ctx = new OffscreenCanvas(width, height).getContext('2d', { alpha: false, willReadFrequently: true });
  const gif = GIFEncoder();
  const reverse = [];
  const write = ({ indexed, palette }) => gif.writeFrame(indexed, width, height, {
    palette, delay: delayMs, repeat: 0
  });
  for (let i = 0; i < images.length; i++) {
    ctx.drawImage(images[i], 0, 0);
    images[i].close();
    const rgba = ctx.getImageData(0, 0, width, height).data;
    // Bound the quantizer's histogram for noisy camera frames, then use the
    // higher-resolution RGB565 lookup when applying the local frame palette.
    const palette = quantize(rgba, 256, { format: 'rgb444' });
    const frame = { indexed: applyPalette(rgba, palette, 'rgb565'), palette };
    write(frame);
    if (pingPong && i > 0 && i < images.length - 1) reverse.push(frame);
  }
  // Do not double the first/last pose at the loop seams.
  while (reverse.length) write(reverse.pop());
  gif.finish();
  const result = gif.bytes().buffer;
  self.postMessage(result, [result]);
};
