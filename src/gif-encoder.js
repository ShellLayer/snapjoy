// Snapshot canvases before dispatching. The worker owns its copies, so a failed
// or cancelled encode cannot destroy the stop-motion frames in the editor.
export async function encodeGif(frames, { delayMs = 100, pingPong = false, signal } = {}) {
  if (!Array.isArray(frames) || frames.length < 2 || frames.length > 24) {
    throw new Error('请选择 2 到 24 张画面制作动图。');
  }
  const { width, height } = frames[0] || {};
  if (!(width > 0 && width <= 640 && height > 0 && height <= 640) ||
      !frames.every(f => f instanceof HTMLCanvasElement && f.width === width && f.height === height)) {
    throw new Error('动图画面尺寸须一致，最长边为 640 像素。');
  }
  if (!Number.isFinite(delayMs) || delayMs < 20 || delayMs > 2000) {
    throw new Error('动图每帧间隔应为 20 至 2000 毫秒。');
  }
  const images = [];
  let worker, abort;
  try {
    signal?.throwIfAborted();
    for (const frame of frames) {
      images.push(await createImageBitmap(frame));
      signal?.throwIfAborted();
    }
    worker = new Worker(new URL('./gif-worker.js', import.meta.url), { type: 'module' });
    return await new Promise((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal?.addEventListener('abort', abort, { once: true });
      worker.onmessage = ({ data }) => {
        if (data instanceof ArrayBuffer) resolve(data);
        else reject(new Error('生成动图失败，请重试。'));
      };
      worker.onerror = worker.onmessageerror = () => reject(new Error('动图编码器未能启动，请重试。'));
      worker.postMessage({ images, delayMs, pingPong }, images);
    });
  } finally {
    if (abort) signal?.removeEventListener('abort', abort);
    worker?.terminate();
    for (const image of images) image.close();
  }
}
