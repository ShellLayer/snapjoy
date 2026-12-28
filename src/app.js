import { EFFECTS, EffectRenderer, BasicRenderer } from './effects.js';
import { hydrateIcons, icon } from './icons.js';
import { STICKERS, STICKER_CATEGORIES, FRAMES, ANCHORS, DecorationScene, stickerById, stickerImage, drawFrame } from './stickers.js';
import { FaceTracker } from './face-tracker.js';
import { ASPECTS, outputSize } from './capture-settings.js';
import { BoothRecorder } from './recorder.js';
import { EffectClock } from './effect-clock.js';
import { createBearStudio } from './bear-studio.js';
import { CameraCues } from './camera-cues.js';
import { STORIES, makeStoryCard, storyLayout } from './story-cards.js';
import { PlayStudio, findPlay } from './play-studio.js';

const $ = (id) => document.getElementById(id);
hydrateIcons();
const api = window.booth;
const isMac = api.platform === 'darwin';
document.documentElement.classList.toggle('platform-mac', isMac);
if (isMac) {
  $('cameraSettings').textContent = '打开 Mac 摄像头设置';
  $('helpCameraSettings').firstChild.textContent = '摄像头打不开？查看 Mac 隐私设置';
  $('deleteRecoveryHint').textContent = '需要时可以从 Mac 废纸篓恢复原图。';
  $('deleteConfirmation').querySelector('p').textContent = '将这张照片移到废纸篓？';
  $('confirmDelete').textContent = '移到废纸篓';
}
const video = $('cameraVideo');
let preview = $('preview');
function makeSample() {
  const bear=createBearStudio();
  bear.draw(0,4/3,false);
  const image=document.createElement('canvas');
  image.width=480; image.height=360;
  image.getContext('2d').drawImage(bear.canvas,0,0,480,360);
  return image;
}
const sample = makeSample();
const thumbCanvas = document.createElement('canvas');
let renderer, thumbRenderer, basicMode = false;
let activeStream = null, cameraRequest = 0, connecting = false, running = false;
let demo = null, albumFilter = 'all';
let animation = 0, lastFrame = 0, lastThumbnails = 0;
let thumbnailRequest = 0;
let category = 'all', photos = [], selectedPhotoId = null, captureTask = null;
let panel = 'effects', stickerCategory = 'all', drag = null;
let effectDrag = null;
let favoritesOnly = false;
const favorites = new Set();
try {
  const saved = JSON.parse(localStorage.getItem('lumi:favorite-effects:v1') || '[]');
  if (Array.isArray(saved)) saved.filter(id => EFFECTS.some(e => e.id === id)).forEach(id => favorites.add(id));
} catch {}
let pendingPhoto = null, toastTimeout, galleryAvailable = true;
const thumbnails = new Map();
const decorationCanvas = $('decorationCanvas');
const decorationContext = decorationCanvas.getContext('2d');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene = new DecorationScene(() => {
  try { localStorage.setItem('lumi:scene:v1', JSON.stringify(scene.snapshot())); } catch {}
  updateDecorControls(); drawDecorations();
});
try { scene.restore(JSON.parse(localStorage.getItem('lumi:scene:v1') || '{}')); } catch {}
const tracker = new FaceTracker((face) => { scene.face = face; updateFaceStatus(); drawDecorations(); }, updateFaceStatus);
const settings = { effect: 0, intensity: 75, mirror: true, timer: 3, mode: 'single', stripShuffle:false, story:'', cues:'off', grid: false, aspect:'16:9', size:0, speed:1, freeze:reduceMotion, focus:{x:.5,y:.5} };
settings.play='bounce';
try {
  const saved = JSON.parse(localStorage.getItem('lumi:settings') || '{}');
  if (EFFECTS.some((e) => e.id === saved.effect)) settings.effect = saved.effect;
  if (Number.isFinite(saved.intensity)) settings.intensity = Math.min(100, Math.max(0, saved.intensity));
  if (typeof saved.mirror === 'boolean') settings.mirror = saved.mirror;
  if ([0,3,5,10].includes(saved.timer)) settings.timer = saved.timer;
  if (['single','strip','video'].includes(saved.mode)) settings.mode = saved.mode;
  if (saved.mode==='play' && findPlay(saved.play)) {
    settings.mode='play';
    settings.play=saved.play;
  }
  if (typeof saved.stripShuffle === 'boolean') settings.stripShuffle = saved.stripShuffle;
  if (STORIES.some(story => story.id === saved.story)) settings.story = saved.story;
  if (['off','tone','voice'].includes(saved.cues)) settings.cues = saved.cues;
  if (ASPECTS[saved.aspect]) settings.aspect=saved.aspect;
  if ([0,640,1280,1920,3840].includes(saved.size)) settings.size=saved.size;
  if (typeof saved.grid === 'boolean') settings.grid = saved.grid;
  if ([.5,1,1.5,2].includes(saved.speed)) settings.speed = saved.speed;
  if (typeof saved.freeze === 'boolean') settings.freeze = saved.freeze || reduceMotion;
  if (Number.isFinite(saved.focus?.x) && Number.isFinite(saved.focus?.y)) settings.focus = {x:Math.min(1,Math.max(0,saved.focus.x)),y:Math.min(1,Math.max(0,saved.focus.y))};
} catch { /* A corrupt preference must never prevent opening the camera. */ }
const effectClock = new EffectClock(settings.speed, settings.freeze);
const cues = new CameraCues(status => {
  const hint = {off:'静音拍摄', tone:'倒计时和快门提示音', voice:'本机中文语音，朗读动作和倒计时',
    fallback:'本机中文语音暂不可用，改用提示音', unavailable:'声音暂不可用，仍可看画面提示'}[status];
  $('cueMode').title = hint;
  $('cueMode').querySelector('[value="voice"]').textContent = status==='fallback' ? '语音转提示音' : '中文语音';
  $('tryCue').title = status==='unavailable' ? hint : '试听 · '+hint;
  $('cueControls').dataset.status = status;
  $('cueStatus').textContent=status==='unavailable' || status==='fallback' ? hint : '';
});
cues.setMode(settings.cues);
$('cueMode').value = settings.cues;
for (const story of STORIES) $('storySelect').add(new Option('四格 · '+story.name, story.id));
$('storySelect').value = settings.story;
const currentStory = () => settings.mode==='strip' && STORIES.find(s=>s.id===settings.story);
const recorder = new BoothRecorder(api, tick => {if(tick)$('recordingTime').textContent=formatTime(recorder.elapsed);else updateControls();}, result => { photos.unshift(result);renderGallery();toast('视频已保存到本地相册。'); }, (error,retry=false)=>toast(error.message,true,retry));
const formatTime=seconds=>Math.floor(seconds/60).toString().padStart(2,'0')+':'+Math.floor(seconds%60).toString().padStart(2,'0');
const persist = () => { try { localStorage.setItem('lumi:settings', JSON.stringify(settings)); } catch {} };
const playMode=()=>settings.mode==='play'?settings.play:null;
const studio=new PlayStudio({
  refresh:()=>{updateControls();if(running)renderMain();},
  changeMode,finish:()=>capture(true)
});

function initializeRenderers() {
  try {
    renderer = new EffectRenderer(preview);
    thumbRenderer = new EffectRenderer(thumbCanvas);
  } catch {
    basicMode = true;
    const replacement = preview.cloneNode();
    preview.replaceWith(replacement); preview = replacement;
    renderer = new BasicRenderer(preview);
    thumbRenderer = new BasicRenderer(document.createElement('canvas'));
    if (!EFFECTS[settings.effect].css) settings.effect = 0;
    $('effectsPreviewNote').textContent = '兼容模式 · 部分特效需要显卡支持';
    toast('已启用兼容模式，可用 ' + EFFECTS.filter(e=>e.css).length + ' 种效果，贴纸和相框照常使用。', true);
  }
  preview.addEventListener('webglcontextlost', (event) => {
    event.preventDefault(); stopCamera();
    showCameraMessage('特效暂时中断', '显卡连接已重置。请关闭并重新打开拾光相机。', false);
    $('startCamera').disabled = true;
  });
}

function toast(message, error = false, retry = false) {
  // A temporary confirmation must never hide the only way to retry a failed save.
  if (!retry && (pendingPhoto || recorder.pending) && !$('toastRetry').hidden) return;
  clearTimeout(toastTimeout);
  $('toastText').textContent = message;
  $('toast').classList.toggle('error', error);
  $('toast').hidden = false;
  $('toastRetry').hidden = !retry;
  if (!retry) toastTimeout = setTimeout(() => { $('toast').hidden = true; }, error ? 8000 : 3800);
}
function showCameraMessage(title, description, settingsLink = false) {
  $('welcome').hidden = false;
  $('welcomeTitle').textContent = title;
  $('welcomeDescription').textContent = description;
  $('startCamera').querySelectorAll('span')[1].textContent = '重试摄像头';
  $('cameraSettings').hidden = !settingsLink;
  $('welcomeFootnote').textContent = '照片与画面始终留在本机';
}
function setCameraStatus(label, active) {
  $('cameraStatus').querySelector('span').textContent = label;
  $('cameraStatus').classList.toggle('on', active);
}
function updateControls() {
  const busy = !!captureTask || recorder.busy;
  const activeEffect = captureTask?.effect ?? settings.effect;
  const story = currentStory();
  for(const button of document.querySelectorAll('#albumButton, #helpButton, #folderButton, .recent-photo'))button.disabled=busy;
  const recording = ['recording','paused'].includes(recorder.state);
  $('shutter').disabled = recording ? false : !running || busy || !galleryAvailable || !!pendingPhoto || !!recorder.pending;
  $('shutter').classList.toggle('recording',recording);
  $('shutter').setAttribute('aria-label',recording?'停止录像并保存':settings.mode==='video'?'开始录像':'拍照');
  $('shutter').title=recording?'停止录像并保存（空格键）':settings.mode==='video'?'开始录像（空格键）':'拍照（空格键）';
  $('shutter').querySelector('span').innerHTML=icon(settings.mode==='video'?'video':'camera');
  $('audioControl').hidden=settings.mode!=='video'||!!demo;
  $('cueControls').hidden=settings.mode==='video';
  $('cueMode').disabled=busy;
  $('tryCue').hidden=settings.cues==='off';
  $('tryCue').disabled=busy;
  $('stripOptions').hidden=settings.mode!=='strip';
  $('storySelect').disabled=busy;
  $('previewStories').disabled=busy;
  $('storyGuide').textContent = story ? '跟着做 4 个动作 · 每格 '+Math.max(3,settings.timer)+' 秒' : '选个故事，拍成四格卡片';
  $('stripOptions').dataset.story = story?.id || 'classic';
  $('timerSelect').options[0].disabled=!!story;
  $('timerSelect').value=String(story ? Math.max(settings.timer,3) : settings.timer);
  $('stripShuffle').checked=settings.stripShuffle;
  $('stripShuffle').disabled=busy;
  $('recordAudio').disabled=busy;
  $('timerSelect').closest('label').hidden=settings.mode==='video';
  $('recordingHud').hidden=!recorder.busy;
  $('recordingHud').classList.toggle('paused',recorder.state==='paused');
  $('recordingTime').textContent=formatTime(recorder.elapsed);
  $('recordingState').textContent=({starting:'准备录制…',recording:'录制中',paused:'已暂停',saving:'正在保存…'})[recorder.state]||'';
  $('pauseRecording').disabled=!recording;
  $('pauseRecording').textContent=recorder.state==='paused'?'继续':'暂停';
  for(const id of ['aspectSelect','sizeSelect','lookSelect'])$(id).disabled=busy;
  $('sizeSelect').querySelector('[value="3840"]').disabled=settings.mode!=='single';
  $('sizeSelect').options[0].text=settings.mode==='single'?'相机原生':'相机原生 · 最高 1920';
  $('sizeSelect').value=String(settings.mode==='single' ? settings.size : Math.min(settings.size,1920));
  $('sizeSelect').title='';
  updateResolutionLabel();
  $('startCamera').disabled = connecting || busy;
  $('demoCamera').disabled = connecting || busy;
  $('demoTools').hidden = !demo;
  $('cameraSelect').closest('label').hidden = !!demo;
  $('demoPose').disabled = !!captureTask;
  $('useCamera').disabled = busy;
  document.body.classList.toggle('demo-on',!!demo);
  $('sourceBadge').textContent = demo ? '小熊试装 · 摄像头已关' : 'LIVE';
  $('powerButton').title = demo ? '结束试装' : '关闭摄像头';
  $('powerButton').setAttribute('aria-label',$('powerButton').title);
  $('powerButton').disabled = recorder.busy || (!running && !connecting);
  $('cameraSelect').disabled = busy || connecting;
  $('timerSelect').disabled = busy;
  $('mirrorButton').disabled = busy;
  $('intensity').disabled = busy || settings.effect === 0;
  $('intensityValue').textContent = activeEffect === 0 ? '原片' : (captureTask?.intensity ?? settings.intensity) + '%';
  $('intensity').value = captureTask?.intensity ?? settings.intensity;
  $('mirrorButton').setAttribute('aria-pressed', String(settings.mirror));
  $('mirrorButton').classList.toggle('selected', settings.mirror);
  $('gridButton').setAttribute('aria-pressed', String(settings.grid));
  $('gridOverlay').hidden = !settings.grid || !running;
  $('previewHud').hidden = !running;
  decorationCanvas.hidden = !running;
  $('activeEffectBadge').textContent = EFFECTS[activeEffect].name;
  $('effectName').textContent = EFFECTS[activeEffect].name;
  $('effectDescription').textContent = EFFECTS[activeEffect].description;
  const effect = EFFECTS[activeEffect];
  $('favoriteEffect').disabled=busy;
  $('favoriteEffect').textContent=favorites.has(activeEffect)?'★ 已收藏':'☆ 收藏当前';
  $('favoriteEffect').setAttribute('aria-pressed',String(favorites.has(activeEffect)));
  $('favoriteFilter').textContent='★ 收藏 '+favorites.size;
  $('favoriteFilter').setAttribute('aria-pressed',String(favoritesOnly));
  $('surpriseEffect').disabled=busy || !filteredEffects().some(e=>e.id!==settings.effect && (!basicMode || e.css));
  const motionBusy = !!captureTask || ['starting','saving'].includes(recorder.state);
  $('motionControls').hidden = !effect.animated || basicMode;
  $('motionSpeed').value = String(settings.speed);
  $('motionSpeed').disabled = motionBusy;
  $('freezeEffect').disabled = motionBusy;
  $('freezeEffect').textContent = settings.freeze ? '继续特效' : '暂停特效';
  $('freezeEffect').setAttribute('aria-pressed', String(settings.freeze));
  $('focusControls').hidden = !effect.interactive || basicMode;
  $('resetEffectFocus').disabled = motionBusy;
  decorationCanvas.classList.toggle('interactive-effect', !!effect.interactive && panel === 'effects');
  $('shutterHint').textContent = recorder.busy ? '空格结束 · 最长 10 分钟' : settings.mode==='video' ? '录下你的造型 · 最长 10 分钟' : busy ? '正在留住这一刻…' : settings.mode === 'strip' ? settings.stripShuffle?'四张不同特效 · 惊喜照片条':'连拍四张 · 合成照片条' : '按空格键拍照';
  if (story && !busy) $('shutterHint').textContent = story.name+' · 四格故事';
  if (!busy && settings.mode==='strip' && settings.stripShuffle && !settings.intensity)
    $('shutterHint').textContent='惊喜拍摄临时使用 75% 强度';
  document.querySelectorAll('.mode-button').forEach((button) => {
    button.disabled = busy;
    const active = button.dataset.mode === settings.mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('.effect-card').forEach((button) => {
    button.disabled = busy || (basicMode && !EFFECTS[Number(button.dataset.effect)].css);
    button.classList.toggle('active', Number(button.dataset.effect) === activeEffect);
    button.setAttribute('aria-pressed', String(Number(button.dataset.effect) === activeEffect));
  });
  updateDecorControls();
  studio.update({mode:playMode(),busy,running,pending:!!pendingPhoto || !galleryAvailable});
}

function filteredEffects() {
  const query = $('catalogSearch').value.trim().toLowerCase();
  return EFFECTS.filter(effect => (!favoritesOnly || favorites.has(effect.id)) &&
    (category === 'all' || effect.category === category || (category === 'new' && effect.fresh) || (category === 'animated' && effect.animated)) &&
    (effect.name + ' ' + effect.en + ' ' + effect.description + ' ' + (effect.keywords || '')).toLowerCase().includes(query));
}
function chooseEffects(pool, count) {
  const shuffled = pool.slice();
  for (let i=shuffled.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  return shuffled.slice(0,count);
}
function selectEffect(id) {
  if(captureTask || recorder.busy)return;
  $('lookSelect').value='';
  settings.effect=id;persist();updateControls();queueThumbnails();
  if(running)renderMain();
}
function buildEffects() {
  document.querySelector('.effect-scroll').scrollTop=0;
  const grid = $('effectGrid'); grid.replaceChildren(); thumbnails.clear();
  filteredEffects().forEach((effect) => {
    const button = document.createElement('button');
    button.className = 'effect-card';
    button.dataset.effect = effect.id;
    button.title = effect.description;
    button.setAttribute('aria-label', effect.name);
    const thumb = document.createElement('div'); thumb.className = 'effect-thumb';
    const canvas = document.createElement('canvas'); canvas.width = 240; canvas.height = 180;
    canvas.setAttribute('aria-hidden', 'true'); thumb.append(canvas);
    const check = document.createElement('span'); check.className = 'effect-check'; check.innerHTML = icon('check'); thumb.append(check);
    if (effect.interactive || effect.animated || effect.fresh) {
      const badge = document.createElement('span'); badge.className = 'effect-kind';
      badge.textContent = effect.interactive ? '可互动' : effect.animated ? '会动' : '新';
      thumb.append(badge);
    }
    const label = document.createElement('span'); label.className = 'effect-card-label'; label.textContent = effect.name;
    const en = document.createElement('small'); en.textContent = effect.en; label.append(en);
    button.append(thumb, label); grid.append(button);
    thumbnails.set(effect.id, canvas);
    button.addEventListener('click', () => selectEffect(effect.id));
  });
  updateControls(); renderThumbnails(); updateCatalogEmpty();
}
function renderThumbnails() {
  if (panel !== 'effects' || document.hidden || document.querySelector('dialog[open]')) return;
  const scrollRect = document.querySelector('.effect-scroll').getBoundingClientRect();
  if (!scrollRect.height) return;
  const source = demo?.canvas || (running && video.readyState >= 2 ? video : sample);
  thumbRenderer.upload(source);
  const effectTime = effectClock.sample();
  for (const [id, target] of thumbnails) {
    const rect = target.getBoundingClientRect();
    if (!rect.height || rect.bottom < scrollRect.top || rect.top > scrollRect.bottom) continue;
    thumbRenderer.draw(id, settings.intensity / 100, running && settings.mirror, 240, 180, effectTime);
    target.getContext('2d').drawImage(thumbRenderer.canvas, 0, 0, 240, 180);
  }
}
function queueThumbnails() {
  if (thumbnailRequest) return;
  thumbnailRequest = requestAnimationFrame(() => {thumbnailRequest=0;if(thumbRenderer)renderThumbnails();});
}
document.querySelector('.effect-scroll').addEventListener('scroll',queueThumbnails,{passive:true});
function resolution() {
  if(studio.first)return [studio.first.width,studio.first.height];
  const max=['bounce','stopmotion'].includes(playMode())?640:settings.mode==='single'?3840:1920;
  // H.264 Level 4 supports 1080p, but not a 1920 x 1920 square. Keep every
  // aspect within the same pixel budget, including a camera left in 4K mode.
  return outputSize(demo?.canvas.width||video.videoWidth||1920,demo?.canvas.height||video.videoHeight||1080,ASPECTS[settings.aspect],Math.min(settings.size||max,max),settings.mode==='video'?1920*1080:Infinity);
}
function updateResolutionLabel(){
  if(!running)return;
  const [w,h]=resolution();
  const layout=currentStory() && storyLayout(w,h);
  $('resolutionLabel').textContent=layout ? layout.width+' × '+layout.height+' · 四格' :
    w+' × '+h+' · '+(['bounce','stopmotion'].includes(playMode())?'GIF':settings.mode==='video'?'录像':settings.mode==='strip'?'单格':'照片');
  $('resolutionLabel').title='实际保存尺寸；根据摄像头原生画面居中裁切，不拉伸、不放大。录像按画幅自动适配，最长边 1920，方形最高 1440 × 1440；四连拍单格最长边 1920。';
}

function renderMain() {
  if (!running || (!demo && video.readyState < 2)) return;
  const time=effectClock.sample();
  if (demo) scene.face=demo.draw(time, ASPECTS[settings.aspect],settings.mirror,captureTask?.shot,studio.half,
    reduceMotion ? 0 : captureTask?.sway);
  renderer.upload(demo?.canvas || video);
  const [width, height] = resolution();
  renderer.draw(captureTask?.effect ?? settings.effect, (captureTask?.intensity ?? settings.intensity)/100, settings.mirror, width, height, time, settings.focus);
  scene.aspect=width/height;
  drawDecorations();
  recorder.paint(preview,scene);
}
function loop(time) {
  if (!running) return;
  if (!studio.playing && !captureTask?.sampling && time - lastFrame >= 32) { renderMain(); lastFrame = time; }
  if (!recorder.busy && !captureTask && !studio.playing && time - lastThumbnails >= 240) { renderThumbnails(); lastThumbnails = time; }
  if (!demo && scene.nodes.some(n=>n.follow)) tracker.step(video, settings.mirror, time, ASPECTS[settings.aspect]);
  animation = requestAnimationFrame(loop);
}
async function refreshDevices() {
  try {
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    const current = activeStream?.getVideoTracks()[0]?.getSettings().deviceId || $('cameraSelect').value;
    $('cameraSelect').replaceChildren();
    if (!devices.length) $('cameraSelect').add(new Option('系统默认摄像头', ''));
    devices.forEach((d, i) => $('cameraSelect').add(new Option(d.label || '摄像头 ' + (i + 1), d.deviceId)));
    if (devices.some((d) => d.deviceId === current)) $('cameraSelect').value = current;
  } catch { /* Enumeration is optional; default camera still works. */ }
}
function releaseStream() {
  studio.stopPreview();
  cues.stop();
  demo = null;
  running = false;
  cancelAnimationFrame(animation);
  const previous = activeStream; activeStream = null;
  previous?.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
  tracker.reset();
}
function startDemo() {
  if (captureTask || recorder.busy || connecting) return;
  cameraRequest++;
  releaseStream();
  demo=createBearStudio();
  running=true;
  $('welcome').hidden=true;
  $('recordAudio').checked=false;
  setCameraStatus('小熊试装 · 无需摄像头',true);
  if (!basicMode) $('effectsPreviewNote').textContent='给小熊戴上面具，或点「换个表情」';
  resizeViewfinder();
  updateControls();
  renderMain();
  renderThumbnails();
  animation=requestAnimationFrame(loop);
}
function stopCamera() {
  const wasDemo=!!demo;
  recorder.stop();
  cameraRequest++;
  connecting = false;
  cancelCapture();
  releaseStream();
  $('welcome').hidden = false;
  $('welcomeTitle').textContent = '歇一会儿，也很好。';
  $('welcomeDescription').textContent = wasDemo ? '试装结束。可以继续和小熊玩，或打开摄像头。' : '摄像头已关闭，准备好后再记录下一刻。';
  $('startCamera').querySelectorAll('span')[1].textContent = '开启摄像头';
  $('cameraSettings').hidden = true;
  $('resolutionLabel').textContent = '照片自动保存';
  setCameraStatus(wasDemo?'试装已结束':'相机已关闭', false); updateControls(); renderThumbnails();
  if (!basicMode) $('effectsPreviewNote').textContent = '开启相机后，实时预览每一种特效';
}
async function startCamera(deviceId = '') {
  if (captureTask || recorder.busy) return;
  const request = ++cameraRequest;
  releaseStream(); connecting = true; updateControls();
  $('welcome').hidden=false;
  setCameraStatus('正在连接…', false);
  $('startCamera').querySelectorAll('span')[1].textContent = '正在开启…';
  let stream;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('摄像头服务不可用，请重新打开软件。');
    const authorized = await api.requestCameraAccess();
    if (request !== cameraRequest) return;
    if (!authorized) throw new DOMException('Camera permission denied', 'NotAllowedError');
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: settings.size===3840?3840:1920 }, height: { ideal: settings.size===3840?2160:1080 }, frameRate: { ideal: 30, max: 30 }, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) },
      audio: false
    });
    if (request !== cameraRequest) { stream.getTracks().forEach((t) => t.stop()); return; }
    activeStream = stream; video.srcObject = stream;
    await video.play();
    if (request !== cameraRequest) { stream.getTracks().forEach((t) => t.stop()); return; }
    if (!video.videoWidth || !video.videoHeight) throw new Error('摄像头还没有传来画面，请重试。');
    running = true;
    stream.getVideoTracks()[0].addEventListener('ended', () => {
      if (activeStream !== stream) return;
      stopCamera(); showCameraMessage('摄像头断开了', '重新连接摄像头，然后点击重试。');
      setCameraStatus('相机已断开', false);
    }, { once: true });
    $('welcome').hidden = true;
    $('cameraSettings').hidden = true;
    updateResolutionLabel();resizeViewfinder();
    setCameraStatus('正在取景', true);
    if (!basicMode) $('effectsPreviewNote').textContent = '实时预览 · 点击试试不同的自己';
    renderMain(); renderThumbnails(); animation = requestAnimationFrame(loop);
    await refreshDevices();
  } catch (error) {
    stream?.getTracks().forEach((t) => t.stop());
    if (request !== cameraRequest) return;
    releaseStream();
    const messages = {
      NotAllowedError: ['需要开启摄像头权限', isMac
        ? '在系统设置 → 隐私与安全性 → 摄像头中允许拾光相机，然后退出并重新打开软件。'
        : '在 Windows 设置里允许桌面应用访问摄像头，然后回来重试。', true],
      NotFoundError: ['还没找到摄像头', '请连接内置或 USB 摄像头，并确认设备已启用。', false],
      NotReadableError: ['摄像头暂时打不开', '请关闭正在占用摄像头的会议或拍照软件，再试一次。', true],
      OverconstrainedError: ['这台摄像头暂不可用', '请重新选择摄像头，或拔插 USB 摄像头后再试。', false],
      AbortError: ['连接暂时中断了', '请检查摄像头连接，然后点击重试。', false]
    };
    showCameraMessage(...(messages[error.name] || ['摄像头未能开启', error.message || '请检查连接后重试。', false]));
    setCameraStatus('等待连接', false);
  } finally {
    if (request === cameraRequest) { connecting = false; updateControls(); }
  }
}

function wait(ms, task) {
  return new Promise((resolve, reject) => {
    const deadline = performance.now()+ms;
    const tick = () => {
      if (task.cancelled || !running) return reject(new Error('cancelled'));
      const remaining=deadline-performance.now();
      if (remaining<=0) return resolve();
      setTimeout(tick, Math.min(50, remaining));
    };
    tick();
  });
}
async function countdown(seconds, label, task) {
  $('countdownLabel').textContent = label;
  for (let n = seconds; n > 0; n--) {
    $('countdownOverlay').hidden = false;
    $('countdownNumber').textContent = n;
    $('countdownNumber').classList.remove('pulse');
    void $('countdownNumber').offsetWidth;
    $('countdownNumber').classList.add('pulse');
    cues.tick(n);
    await wait(1000, task);
  }
  $('countdownOverlay').hidden = true;
}
function captureFrame(feedback=true) {
  if (!running || (!demo && video.readyState < 2)) throw new Error('摄像头画面已中断，请重试。');
  renderMain();
  const canvas = document.createElement('canvas');
  canvas.width = preview.width; canvas.height = preview.height;
  const context = canvas.getContext('2d');
  context.drawImage(preview, 0, 0);
  // Use the same already-composited layer shown in the viewfinder. Capture mode
  // hides editing guides before this frame is rendered.
  context.drawImage(decorationCanvas, 0, 0);
  if (feedback) shutterFeedback();
  return canvas;
}
function shutterFeedback() {
  cues.shutter();
  $('flashOverlay').classList.remove('flash');
  void $('flashOverlay').offsetWidth;
  $('flashOverlay').classList.add('flash');
}
function makeStrip(frames) {
  const width = frames[0].width, height = frames[0].height;
  const border = Math.max(20, Math.round(width * .035));
  const footer = Math.round(width * .17);
  const strip = document.createElement('canvas');
  strip.width = width + 2 * border;
  strip.height = height * 4 + border * 5 + footer;
  const c = strip.getContext('2d');
  c.fillStyle = '#f6f1e5'; c.fillRect(0, 0, strip.width, strip.height);
  frames.forEach((frame, i) => c.drawImage(frame, border, border + i * (height + border)));
  const y = strip.height - footer * .63;
  c.textAlign = 'center'; c.fillStyle = '#526047';
  c.font = Math.round(width * .05) + 'px Georgia'; c.fillText('SNAPJOY', strip.width/2, y);
  c.fillStyle = '#92977f'; c.font = Math.round(width * .022) + 'px Segoe UI';
  c.fillText(new Intl.DateTimeFormat('zh-CN', { year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date()) + '  ·  LITTLE MOMENTS, BIG MEMORIES', strip.width/2, y + width*.046);
  return strip;
}
async function savePending() {
  if ($('toastRetry').disabled || (!pendingPhoto && !recorder.pending)) return;
  $('toastRetry').disabled = true;
  try {
    if (recorder.pending) { await recorder.retry(); return; }
    const gif=pendingPhoto.kind==='gif';
    const result = await (gif ? api.saveGif(pendingPhoto) : api.savePhoto(pendingPhoto));
    photos.unshift(result); pendingPhoto = null; galleryAvailable = true;
    renderGallery(); toast(gif?'动图已保存，点下方缩略图即可播放。':'已保存到本地相册，留住一个好时光。');
  } catch (error) {
    toast('保存未成功，作品暂留在窗口中。请检查磁盘空间后重试。', true, true);
  } finally { $('toastRetry').disabled = false; updateControls(); }
}
function cancelCapture() {
  if (!captureTask || captureTask.saving) return;
  captureTask.cancelled=true;
  captureTask.controller?.abort();
  cues.stop();
}
function currentLook() {
  return {effect:EFFECTS[settings.effect].name,stickers:scene.nodes.map(n=>stickerById(n.stickerId).name),
    frame:scene.frame==='none'?'':FRAMES.find(f=>f.id===scene.frame).name};
}
async function capturePlay(finish) {
  if (finish && (playMode()!=='stopmotion'||studio.frames.length<2))return;
  if (!finish && (studio.playing || (studio.frames.length>=24 && studio.retake<0)))return;
  studio.stopPreview();
  const task={cancelled:false,controller:new AbortController()};
  captureTask=task;
  const check=()=>{
    if (task.cancelled || (!finish && !running))throw new Error('cancelled');
    if (!finish && !demo && video.readyState<2) throw new Error('摄像头画面已中断，请重试。');
  };
  try {
    updateControls();
    $('cancelCapture').hidden=finish && !running;
    const result=await studio.take({
      task,finish,check,metadata:currentLook,snapshot:captureFrame,flash:shutterFeedback,
      sources:[preview,decorationCanvas],render:renderMain,wait:ms=>wait(ms,task),
      countdown:async label=>{
        await countdown(settings.timer,label,task);
        task.sampling=playMode()==='scan' || playMode()==='bounce';
      }
    });
    if (!result)return;
    check();
    task.saving=true;
    pendingPhoto=result;
    $('cancelCapture').hidden=true;
    if(studio.hasDraft)studio.clear();
    studio.progress('正在保存…');
    await savePending();
  } catch(error) {
    cues.stop();
    const cancelled=task.cancelled || error.message==='cancelled';
    toast(cancelled?'已取消拍摄。':error.message,!cancelled);
  } finally {
    $('countdownOverlay').hidden=true;
    $('cancelCapture').hidden=true;
    studio.endTask();
    captureTask=null;
    updateControls();
    if(running)renderMain();
  }
}
async function capture(finish=false) {
  if(['recording','paused'].includes(recorder.state)){recorder.stop();return;}
  if(recorder.busy||recorder.pending)return;
  if ((!running && !finish) || captureTask || pendingPhoto || !galleryAvailable || document.querySelector('dialog[open]')) return;
  cues.stop();
  if(settings.mode==='video'){
    const [width,height]=resolution();
    await recorder.start({width,height,microphone:!demo && $('recordAudio').checked,
      metadata:currentLook(),
      paint:(context,w,h)=>{context.drawImage(preview,0,0,w,h);scene.draw(context,w,h,false);}});
    return;
  }
  cues.prepare();
  if (playMode())return capturePlay(finish);
  const story=currentStory();
  const count = settings.mode === 'strip' ? 4 : 1;
  const shuffle = count===4 && settings.stripShuffle;
  const task = { cancelled: false, intensity:shuffle && !settings.intensity ? 75 : settings.intensity };
  captureTask = task;
  updateControls(); $('cancelCapture').hidden = false;
  // Temporary shot effects belong to this capture, never to persisted preferences.
  const shotEffects = shuffle
    ? chooseEffects(EFFECTS.filter(e=>e.id!==0 && (!basicMode || e.css)),4).map(e=>e.id)
    : Array(count).fill(settings.effect);
  $('burstProgress').hidden = count === 1;
  $('burstProgress').innerHTML = '<i></i>'.repeat(count);
  const frames = [];
  try {
    for (let i = 0; i < count; i++) {
      task.effect=shotEffects[i];task.shot=i;updateControls();renderMain();
      const seconds = story ? Math.max(3, settings.timer) : i === 0 && !shuffle ? settings.timer : Math.max(1, settings.timer);
      const instruction=story ? story.prompts[i] : shuffle ? EFFECTS[task.effect].name : '换个表情吧';
      if (story) cues.prompt(instruction);
      await countdown(seconds, count > 1 ? '第 ' + (i+1) + ' / 4 张 · ' + instruction : '准备好，留住这一刻', task);
      if (task.cancelled || !running) throw new Error('cancelled');
      frames.push(captureFrame());
      $('burstProgress').children[i].classList.add('done');
      if (i < count - 1) await wait(320, task);
    }
    const output = story ? makeStoryCard(frames,story.id) : count > 1 ? makeStrip(frames) : frames[0];
    pendingPhoto = {
      data: output.toDataURL('image/png'), effect: [...new Set(shotEffects)].map(id=>EFFECTS[id].name).join('·'), mode: settings.mode,
      story: story?.id,
      stickers: scene.nodes.map(n=>stickerById(n.stickerId).name),
      frame: scene.frame==='none' ? '' : FRAMES.find(f=>f.id===scene.frame).name
    };
    $('cancelCapture').hidden = true;
    await savePending();
  } catch (error) {
    cues.stop();
    toast(error.message === 'cancelled' ? '已取消拍摄。' : error.message, error.message !== 'cancelled');
  } finally {
    $('countdownOverlay').hidden = true; $('cancelCapture').hidden = true; $('burstProgress').hidden = true;
    captureTask = null; updateControls(); if(running)renderMain();
  }
}

function photoDate(photo, withTime = false) {
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', ...(withTime ? {hour:'2-digit', minute:'2-digit'} : {}) }).format(new Date(photo.createdAt));
}
function createPhotoButton(photo, album = false) {
  const theme = findPlay(photo.play) || STORIES.find(s=>s.id===photo.story);
  const titleText = theme ? theme.name+' · '+photo.effect : photo.effect;
  const button = document.createElement('button'); button.className = album ? 'album-photo' : 'recent-photo';
  button.disabled=!!captureTask || recorder.busy;
  button.dataset.mode = photo.mode; button.dataset.photoId = photo.id;
  button.setAttribute('aria-label', '查看' + titleText + (photo.kind==='gif'?'动图，':photo.kind==='video'?'视频，':'照片，') + photoDate(photo, true));
  const img = document.createElement('img'); img.src = photo.thumbnail; img.alt = photo.effect; img.loading = 'lazy';
  img.addEventListener('error', () => { if (photo.kind!=='video' && img.src !== photo.url) img.src = photo.url; }, { once: true });
  button.append(img);
  if (album) {
    const title = document.createElement('p'); title.textContent = titleText + (photo.kind==='video'?' · 视频 '+formatTime(photo.duration):photo.mode === 'strip' ? ' · 四连拍' : '') + (photo.stickers?.length ? ' · 贴纸' : '');
    const date = document.createElement('small'); date.textContent = photoDate(photo, true) + '  /  ' + photo.width + ' × ' + photo.height;
    button.append(title, date);
  } else {
    const date = document.createElement('span'); date.textContent = photoDate(photo) + ' · ' + (theme?.name||photo.effect); button.append(date);
  }
  button.addEventListener('click', () => showPhoto(photo.id));
  return button;
}
function galleryItems() {
  if (!$('albumDialog').open || albumFilter==='all') return photos;
  return photos.filter(photo => (photo.kind==='gif' ? 'gif' : photo.kind==='video' ? 'video' : photo.mode==='strip' ? 'strip' : 'single')===albumFilter);
}
function renderGallery() {
  const items=galleryItems();
  $('recentCount').textContent = photos.length;
  $('albumCount').textContent = photos.length;
  $('dialogPhotoCount').textContent = items.length;
  $('emptyGallery').hidden = photos.length > 0;
  $('albumEmpty').hidden = items.length > 0;
  $('albumEmpty').textContent = photos.length ? '这个分类还没有作品，试试其他分类。' : '还没有作品。拍一张照片，或录一段开心的小视频。';
  $('recentPhotos').replaceChildren(...photos.slice(0, 10).map((p) => createPhotoButton(p)));
  if ($('albumDialog').open) {
    for (const b of $('albumFilters').children) b.setAttribute('aria-pressed',String(b.dataset.media===albumFilter));
    $('albumGrid').replaceChildren(...items.map((p) => createPhotoButton(p, true)));
  }
}
async function loadGallery() {
  try {
    const result = await api.listPhotos(); photos = result.photos; galleryAvailable = true;
    $('folderButton').title = result.folder;
    renderGallery();
  } catch (error) {
    galleryAvailable = false;
    toast(error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true);
  }
  updateControls();
}
function showPhoto(id) {
  const photo = photos.find((p) => p.id === id); if (!photo) return;
  selectedPhotoId = id;
  $('fullVideo').pause();$('fullVideo').removeAttribute('src');$('fullVideo').load();
  $('fullVideo').hidden=photo.kind!=='video';$('fullPhoto').hidden=photo.kind==='video';
  if(photo.kind==='video'){$('fullVideo').src=photo.url;$('fullVideo').poster=photo.thumbnail;}
  else $('fullPhoto').src=photo.url;
  $('deleteConfirmation').querySelector('p').textContent='将这'+(photo.kind==='gif'?'张动图':photo.kind==='video'?'段视频':'张照片')+'移到'+(isMac?'废纸篓':'回收站')+'？';
  $('photoInfo').textContent = photo.effect + (photo.stickers?.length ? ' · '+photo.stickers.length+' 张贴纸' : '') + (photo.frame ? ' · '+photo.frame : '') + '  ·  ' + photoDate(photo, true) + '  ·  ' + photo.width + ' × ' + photo.height + (photo.kind==='video'?' · '+formatTime(photo.duration)+(photo.audio?' · 有声':' · 无声'):'');
  $('deleteConfirmation').hidden = true;
  const items=galleryItems();
  const theme=findPlay(photo.play) || STORIES.find(s=>s.id===photo.story);
  if (theme) $('photoInfo').textContent=theme.name+' · '+$('photoInfo').textContent;
  if (photo.kind==='gif') $('photoInfo').textContent+=' · GIF · '+photo.frames+' 帧 · 循环播放';
  $('previousPhoto').disabled = items.indexOf(photo) === 0;
  $('nextPhoto').disabled = items.indexOf(photo) === items.length - 1;
  if (!$('photoDialog').open) $('photoDialog').showModal();
}
function movePhoto(direction) {
  const items=galleryItems();
  const index = items.findIndex((p) => p.id === selectedPhotoId);
  if (items[index + direction]) showPhoto(items[index + direction].id);
}
async function safeAction(action) {
  try { return await action(); } catch (error) { toast('操作未完成：' + error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true); }
}

$('startCamera').addEventListener('click', () => startCamera($('cameraSelect').value));
$('demoCamera').addEventListener('click', startDemo);
$('demoPose').addEventListener('click', () => {
  if (!demo || captureTask) return;
  demo.next(); renderMain(); queueThumbnails();
});
$('useCamera').addEventListener('click',()=>startCamera($('cameraSelect').value));
$('cueMode').addEventListener('change',()=>{
  settings.cues=$('cueMode').value;
  cues.setMode(settings.cues);
  persist();updateControls();
});
$('tryCue').addEventListener('click',()=>{
  cues.preview();
  if(cues.status==='unavailable')toast('音频暂不可用，请看画面提示。');
});
$('storySelect').addEventListener('change',()=>{
  settings.story=$('storySelect').value;
  persist();updateControls();
});
$('previewStories').addEventListener('click',()=>{
  const cards=$('storyCards');
  if (!cards.childElementCount) {
    const bear=createBearStudio();
    const frames=Array.from({length:4},(_,i)=>{
      bear.draw(i,4/3,false,i);
      const photo=document.createElement('canvas');
      photo.width=320; photo.height=240;
      photo.getContext('2d').drawImage(bear.canvas,0,0,320,240);
      return photo;
    });
    for (const story of STORIES) {
      const b=document.createElement('button');
      b.dataset.story=story.id;
      const name=document.createElement('strong');
      name.textContent=story.name;
      const prompts=document.createElement('span');
      prompts.textContent=story.prompts.join(' · ');
      b.append(makeStoryCard(frames,story.id),name,prompts);
      b.addEventListener('click',()=>{
        $('storySelect').value=story.id;
        $('storySelect').dispatchEvent(new Event('change'));
        $('storyDialog').close();
      });
      cards.append(b);
    }
  }
  for(const b of cards.children)b.setAttribute('aria-pressed',String(b.dataset.story===settings.story));
  $('storyDialog').showModal();
});
$('powerButton').addEventListener('click', stopCamera);
$('cameraSelect').addEventListener('change', () => { if (running) startCamera($('cameraSelect').value); });
$('shutter').addEventListener('click', ()=>capture());
$('pauseRecording').addEventListener('click',()=>recorder.pause());
$('aspectSelect').value=settings.aspect;$('sizeSelect').value=String(settings.size);
$('aspectSelect').addEventListener('change',()=>{settings.aspect=$('aspectSelect').value;tracker.reset();persist();resizeViewfinder();updateControls();if(running)renderMain();});
$('sizeSelect').addEventListener('change',()=>{const previous=settings.size;settings.size=Number($('sizeSelect').value);persist();updateControls();if(running){if(!demo && (previous===3840)!==(settings.size===3840))startCamera($('cameraSelect').value);else renderMain();}});
function toggleFocus(force){const on=typeof force==='boolean'?force:!document.body.classList.contains('focus-mode');document.body.classList.toggle('focus-mode',on);$('focusButton').setAttribute('aria-pressed',String(on));$('focusButton').textContent=on?'⛶ 返回素材':'⛶ 大取景';}
$('focusButton').addEventListener('click',()=>toggleFocus());
$('cancelCapture').addEventListener('click',cancelCapture);
$('toastRetry').addEventListener('click', savePending);
$('intensity').value = settings.intensity;
$('intensity').addEventListener('input', (e) => {
  const zeroChanged = (settings.intensity===0) !== (e.target.value==='0');
  settings.intensity = Number(e.target.value);
  $('intensityValue').textContent=settings.intensity+'%';
  if (zeroChanged && settings.mode==='strip' && settings.stripShuffle)updateControls();
  queueThumbnails();
  if (running) renderMain();
  persist();
});
$('timerSelect').value = settings.timer;
function updateEffectPlayback() {
  effectClock.configure(settings.speed, settings.freeze);
  persist(); updateControls(); renderThumbnails(); if (running) renderMain();
}
$('motionSpeed').addEventListener('change', () => {
  settings.speed = Number($('motionSpeed').value); updateEffectPlayback();
});
$('freezeEffect').addEventListener('click', () => {
  settings.freeze = !settings.freeze; updateEffectPlayback();
  toast(settings.freeze ? '动画已定格，摄像头仍实时取景。' : '动画继续播放。');
});
$('resetEffectFocus').addEventListener('click', () => {
  settings.focus = {x:.5,y:.5}; persist(); if (running) renderMain();
});
$('timerSelect').addEventListener('change', (e) => { settings.timer = Number(e.target.value); persist(); updateControls(); });
$('stripShuffle').addEventListener('change', () => {if(captureTask||recorder.busy)return;settings.stripShuffle=$('stripShuffle').checked;persist();updateControls();});
$('favoriteEffect').addEventListener('click', () => {
  if(captureTask||recorder.busy)return;
  if(favorites.has(settings.effect))favorites.delete(settings.effect);else favorites.add(settings.effect);
  try {localStorage.setItem('lumi:favorite-effects:v1',JSON.stringify([...favorites]));} catch {}
  if(favoritesOnly)buildEffects();else updateControls();
});
$('favoriteFilter').addEventListener('click', () => {favoritesOnly=!favoritesOnly;buildEffects();});
$('surpriseEffect').addEventListener('click', () => {
  if(captureTask||recorder.busy)return;
  const [next]=chooseEffects(filteredEffects().filter(e=>e.id!==settings.effect && (!basicMode || e.css)),1);
  if(!next)return;selectEffect(next.id);
  document.querySelector('[data-effect="'+next.id+'"]')?.scrollIntoView({block:'nearest'});
  toast('试试「'+next.name+'」');
});
$('mirrorButton').addEventListener('click', () => { settings.mirror = !settings.mirror; tracker.reset(); persist(); updateControls(); renderThumbnails(); if (running) renderMain(); });
$('gridButton').addEventListener('click', () => { settings.grid = !settings.grid; persist(); updateControls(); });
function changeMode(mode,play) {
  cues.stop();
  settings.mode=mode;
  if (play)settings.play=play;
  persist();updateControls();
  if (running)renderMain();
}
document.querySelectorAll('.mode-button').forEach((button) => button.addEventListener('click', () => {
  if (button.dataset.mode==='play')studio.open();
  else studio.confirmLeave(()=>changeMode(button.dataset.mode));
}));
document.querySelectorAll('[data-category]').forEach((button) => button.addEventListener('click', () => {
  category = button.dataset.category;
  document.querySelectorAll('[data-category]').forEach((b) => { b.classList.toggle('active', b === button); b.setAttribute('aria-pressed', String(b === button)); });
  buildEffects();
  updateCatalogEmpty();
}));
$('albumButton').addEventListener('click', async () => {
  studio.stopPreview();
  await loadGallery();
  if (captureTask || recorder.busy || document.querySelector('dialog[open]')) return;
  albumFilter='all';
  if (!$('albumDialog').open) $('albumDialog').showModal();
  renderGallery();
});
for(const button of $('albumFilters').children)button.addEventListener('click',()=>{
  albumFilter=button.dataset.media;renderGallery();$('albumGrid').scrollTop=0;
});
$('helpButton').addEventListener('click', () => $('helpDialog').showModal());
// Live edits must not be hidden by the stop-motion playback canvas.
function resumeEditing() {
  if (!studio.playing) return;
  studio.stopPreview();
  updateControls();
  renderMain();
}
for (const target of [document.querySelector('.effects-panel'),$('demoPose'),$('decorationCanvas')]) {
  for (const event of ['pointerdown','keydown','input','click'])target.addEventListener(event,resumeEditing,true);
}
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => $(button.dataset.close).close()));
document.querySelectorAll('dialog').forEach((dialog) => dialog.addEventListener('click', (event) => {
  const r = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) dialog.close();
}));
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('close',queueThumbnails));
document.querySelectorAll('[data-window]').forEach((button) => button.addEventListener('click', () => api.windowAction(button.dataset.window)));
['folderButton','albumFolder'].forEach((id) => $(id).addEventListener('click', () => safeAction(() => api.openFolder())));
['cameraSettings','helpCameraSettings'].forEach((id) => $(id).addEventListener('click', () => safeAction(() => api.openCameraSettings())));
$('previousPhoto').addEventListener('click', () => movePhoto(-1));
$('nextPhoto').addEventListener('click', () => movePhoto(1));
$('showPhoto').addEventListener('click', () => safeAction(() => api.showPhoto(selectedPhotoId)));
$('exportPhoto').addEventListener('click', async () => {
  $('exportPhoto').disabled = true;
  const exported = await safeAction(() => api.exportPhoto(selectedPhotoId));
  if (exported) toast('作品已另存。');
  $('exportPhoto').disabled = false;
});
$('deletePhoto').addEventListener('click', () => { $('deleteConfirmation').hidden = false; $('cancelDelete').focus(); });
$('cancelDelete').addEventListener('click', () => { $('deleteConfirmation').hidden = true; $('deletePhoto').focus(); });
$('confirmDelete').addEventListener('click', async () => {
  $('confirmDelete').disabled = true;
  const deletingId = selectedPhotoId;
  const deleted = await safeAction(() => api.deletePhoto(deletingId));
  if (deleted) {
    const index = galleryItems().findIndex((p) => p.id === deletingId);
    photos = photos.filter((p) => p.id !== deletingId); renderGallery();
    if (selectedPhotoId === deletingId) {
      const items=galleryItems();
      if (items.length) showPhoto(items[Math.min(index, items.length - 1)].id);
      else $('photoDialog').close();
    }
    toast(isMac ? '已移到废纸篓。' : '已移到回收站。');
  }
  $('confirmDelete').disabled = false;
});
$('photoDialog').addEventListener('close',()=>{
  $('fullPhoto').removeAttribute('src');
  $('fullVideo').pause();$('fullVideo').removeAttribute('src');$('fullVideo').load();
});
$('helpMicrophoneSettings').addEventListener('click',()=>safeAction(()=>api.openMicrophoneSettings()));
$('photoDialog').addEventListener('cancel', (event) => {
  if (!$('deleteConfirmation').hidden) { event.preventDefault(); $('deleteConfirmation').hidden = true; }
});
document.addEventListener('keydown', (event) => {
  if (document.querySelector('dialog[open]')) {
    if ($('photoDialog').open && $('deleteConfirmation').hidden && event.target.tagName!=='VIDEO') {
      if (event.key==='ArrowLeft') movePhoto(-1);
      if (event.key==='ArrowRight') movePhoto(1);
    }
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) {
    if (event.key.toLowerCase()==='z' && (event.ctrlKey||event.metaKey) && !captureTask && !recorder.busy &&
        panel==='stickers' && !/INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) {
      event.preventDefault(); scene.undo();
    }
    return;
  }
  if(event.key==='Escape' && ['recording','paused'].includes(recorder.state)){recorder.stop();event.preventDefault();return;}
  if (event.key === 'Escape' && captureTask) { cancelCapture();event.preventDefault();return; }
  if (event.key==='Escape' && studio.playing) { studio.stopPreview();updateControls();return; }
  if (event.key==='Escape' && studio.retake>=0) { studio.selectFrame(-1);return; }
  if(event.key==='Escape')toggleFocus(false);
  if (event.repeat || /INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
  if (event.code==='Space' && event.target.closest('#playOptions button, #playButton'))return;
  if (!captureTask && !recorder.busy && panel === 'stickers') {
    if (event.key === 'Delete' && scene.current) { event.preventDefault(); scene.remove(); return; }
  }
  if(event.key.toLowerCase()==='f'){event.preventDefault();toggleFocus();}
  if (event.code === 'Space' && running) { event.preventDefault(); capture(); }
});
window.addEventListener('beforeunload', (event) => {
  if (pendingPhoto || captureTask || recorder.busy || recorder.pending || studio.hasDraft) { event.preventDefault(); event.returnValue = false; }
});
window.addEventListener('unload', () => { releaseStream(); tracker.close(); recorder.cleanup(); });
function interruptCapture() {
  cues.stop();
  $('fullVideo').pause();
  cancelCapture();
  if(studio.playing){studio.stopPreview();updateControls();}
  if (recorder.state==='starting') recorder.stop('窗口已隐藏，未开始录像。');
  if (recorder.state==='recording') {
    recorder.pause();
    toast('窗口隐藏，录像已暂停。回来后可继续。');
  }
}
api.onBackground(interruptCapture);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) interruptCapture();
  else queueThumbnails();
});
navigator.mediaDevices?.addEventListener('devicechange', refreshDevices);
document.querySelector('.brand').addEventListener('click', (event) => event.preventDefault());
// Keep the composition guides over the image, excluding any letterboxing.
function resizeViewfinder() {
  const width = $('viewfinder').clientWidth, height = $('viewfinder').clientHeight;
  const displayedWidth = Math.min(width, height * ASPECTS[settings.aspect]), displayedHeight = displayedWidth / ASPECTS[settings.aspect];
  $('gridOverlay').style.left = (width-displayedWidth)/2 + 'px';
  $('gridOverlay').style.right = (width-displayedWidth)/2 + 'px';
  $('gridOverlay').style.top = (height-displayedHeight)/2 + 'px';
  $('gridOverlay').style.bottom = (height-displayedHeight)/2 + 'px';
  decorationCanvas.style.width = displayedWidth + 'px';
  decorationCanvas.style.height = displayedHeight + 'px';
  decorationCanvas.style.left = (width-displayedWidth)/2 + 'px';
  decorationCanvas.style.top = (height-displayedHeight)/2 + 'px';
  $('playLayer').style.cssText=decorationCanvas.style.cssText;
}
new ResizeObserver(()=>{resizeViewfinder();queueThumbnails();}).observe($('viewfinder'));

function drawDecorations() {
  if (!running) return;
  if (decorationCanvas.width !== preview.width || decorationCanvas.height !== preview.height) {
    decorationCanvas.width = preview.width; decorationCanvas.height = preview.height;
  }
  decorationContext.clearRect(0,0,decorationCanvas.width,decorationCanvas.height);
  scene.draw(decorationContext,decorationCanvas.width,decorationCanvas.height,panel === 'stickers' && !captureTask && !recorder.busy);
}
function updateFaceStatus() {
  $('faceStatus').title = tracker.lastError || '';
  if (!scene.nodes.some(n=>n.follow)) { $('faceStatus').textContent=''; return; }
  $('faceStatus').textContent = demo ? '配饰跟着小熊移动，拖动可手动摆放。' : !running ? '开启摄像头后，头饰可跟着你动。' :
    tracker.status==='loading' || tracker.status==='idle' ? '正在准备本地人脸跟随…' :
    tracker.status==='error' ? '跟随暂不可用，仍可拖动贴纸手动摆放。' :
    scene.face ? '● 正在跟随主要人脸 · 全程本地处理' :
    '正在寻找人脸 · 贴纸暂固定，可拖动改为手动';
}
function updateDecorControls() {
  const busy=!!captureTask||recorder.busy,n=scene.current;
  for(const id of ['anchorSelect','stickerOffsetX','stickerOffsetY','lookSelect','randomLook','resetLook','undoSticker','clearStickers','removeSticker','stickerSize','stickerRotation','followFace','duplicateSticker','frontSticker'])$(id).disabled=busy;
  $('undoSticker').disabled=busy||!scene.history.length;
  $('clearStickers').disabled=busy||!scene.nodes.length;
  $('placedCount').textContent=scene.nodes.length;
  $('stickerEditor').hidden=!n;
  $('stickerHint').hidden=!!n;
  if(n){
    $('selectedStickerName').textContent=stickerById(n.stickerId).name;
    $('stickerSize').min=n.follow?'35':'7';$('stickerSize').max=n.follow?'250':'95';
    $('stickerSize').value=Math.round((n.follow?n.scale:n.width)*100);
    $('stickerSizeValue').textContent=$('stickerSize').value+'%';
    $('stickerRotation').value=Math.round(n.rotation*180/Math.PI);
    $('stickerRotationValue').textContent=$('stickerRotation').value+'°';
    $('followFace').checked=n.follow;
    $('anchorSelect').value=n.anchor||'default';$('anchorSelect').disabled=busy||!n.follow;
    for(const axis of ['X','Y']){const el=$('stickerOffset'+axis);el.disabled=busy||!n.follow;el.value=Math.round((n['offset'+axis]||0)*100);$('stickerOffset'+axis+'Value').textContent=el.value;}
  }
  $('selectedFrameName').textContent='当前：'+FRAMES.find(f=>f.id===scene.frame).name;
  document.querySelectorAll('.sticker-card').forEach(button=>{
    button.disabled=busy;
    const count=scene.nodes.filter(n=>n.stickerId===button.dataset.sticker).length;
    button.classList.toggle('placed',count>0);
    button.querySelector('.sticker-count').textContent=count||'';
  });
  document.querySelectorAll('.frame-card').forEach(button=>{
    button.disabled=busy;button.classList.toggle('active',button.dataset.frame===scene.frame);
    button.setAttribute('aria-pressed',String(button.dataset.frame===scene.frame));
  });
  updateFaceStatus();
}
function updateCatalogEmpty() {
  const id=panel==='effects'?'effectGrid':panel==='stickers'?'stickerGrid':'frameGrid';
  $('noCatalogResults').hidden=$(id).children.length>0;
  $('noCatalogResults').textContent=panel==='effects'&&favoritesOnly?'这里还没有匹配的收藏。试试其他分类，或关闭收藏筛选。':'没找到，换个关键词试试。';
}
function buildStickers() {
  const query=$('catalogSearch').value.trim().toLowerCase();
  $('stickerGrid').replaceChildren();
  for(const def of STICKERS.filter(s=>(stickerCategory==='all'||s.category===stickerCategory)&&(s.name+' '+s.id+' '+(s.keywords||'')).toLowerCase().includes(query))){
    const button=document.createElement('button');button.className='sticker-card';button.dataset.sticker=def.id;
    button.title=def.name+(def.mask?' · 眼部镂空，自动贴脸；换款会替换原面具':def.anchor?' · 默认跟随人脸':' · 可拖动摆放');button.setAttribute('aria-label','添加'+def.name);
    const canvas=document.createElement('canvas');canvas.width=150;canvas.height=120;
    const asset=stickerImage(def),c=canvas.getContext('2d');
    const size=Math.min(125,104*def.aspect),height=size/def.aspect;c.drawImage(asset,(150-size)/2,(120-height)/2,size,height);
    const label=document.createElement('span');label.textContent=def.name;
    const count=document.createElement('b');count.className='sticker-count';
    button.append(canvas,label,count);
    if(def.anchor){const badge=document.createElement('i');badge.textContent=def.mask?'面具':'跟随';button.append(badge);}
    button.addEventListener('click',()=>{if(captureTask||recorder.busy)return;if(!scene.add(def.id))toast('最多同时叠加 20 张贴纸，先移除一张再试。');});
    $('stickerGrid').append(button);
  }
  updateDecorControls();updateCatalogEmpty();
}
function buildFrames() {
  const query=$('catalogSearch').value.trim();
  $('frameGrid').replaceChildren();
  for(const frame of FRAMES.filter(f=>f.name.includes(query))){
    const button=document.createElement('button');button.className='frame-card';button.dataset.frame=frame.id;
    button.setAttribute('aria-label',frame.name+'相框');
    const canvas=document.createElement('canvas');canvas.width=240;canvas.height=180;
    const c=canvas.getContext('2d');c.drawImage(sample,0,0,240,180);drawFrame(c,frame.id,240,180);
    const label=document.createElement('span');label.textContent=frame.name;button.append(canvas,label);
    button.addEventListener('click',()=>{if(!captureTask&&!recorder.busy)scene.setFrame(frame.id);});
    $('frameGrid').append(button);
  }
  updateDecorControls();updateCatalogEmpty();
}
function switchPanel(next) {
  panel=next;$('catalogSearch').value='';
  $('libraryShortcuts').hidden=next!=='effects';
  $('maskHint').hidden=next!=='stickers'||stickerCategory!=='masks';
  $('catalogSearch').placeholder=next==='effects'?'搜索特效，例如：星空、纸艺、互动':next==='stickers'?'搜索贴纸或面具，例如：狐狸、机器人':'搜索相框，例如：生日';
  document.querySelectorAll('[data-panel]').forEach(b=>{b.classList.toggle('active',b.dataset.panel===next);b.setAttribute('aria-pressed',String(b.dataset.panel===next));});
  for(const [id,show] of [['effectTabs',next==='effects'],['stickerTabs',next==='stickers'],['effectGrid',next==='effects'],['stickerGrid',next==='stickers'],['frameGrid',next==='frames'],['effectSettings',next==='effects'],['stickerSettings',next==='stickers'],['frameSettings',next==='frames']])$(id).hidden=!show;
  document.querySelector('.effect-scroll').scrollTop=0;
  if(next==='effects')buildEffects();else if(next==='stickers')buildStickers();else buildFrames();
  updateCatalogEmpty();drawDecorations();
}
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>switchPanel(b.dataset.panel)));
$('catalogSearch').addEventListener('input',()=>{if(panel==='effects')buildEffects();else if(panel==='stickers')buildStickers();else buildFrames();updateCatalogEmpty();});
for(const [id,name] of STICKER_CATEGORIES){
  const button=document.createElement('button');button.dataset.stickerCategory=id;button.textContent=name;
  button.classList.toggle('active',id==='all');button.setAttribute('aria-pressed',String(id==='all'));
  button.addEventListener('click',()=>{
    stickerCategory=id;document.querySelectorAll('[data-sticker-category]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});
    $('maskHint').hidden=id!=='masks';buildStickers();
  });$('stickerTabs').append(button);
}
$('stickerSize').addEventListener('input',()=>{if(!captureTask&&!recorder.busy&&scene.current)scene.update(scene.current.follow?{scale:Number($('stickerSize').value)/100}:{width:Number($('stickerSize').value)/100});});
$('stickerRotation').addEventListener('input',()=>{if(!captureTask&&!recorder.busy)scene.update({rotation:Number($('stickerRotation').value)*Math.PI/180});});
for(const [id,name] of ANCHORS)$('anchorSelect').add(new Option(name,id));
$('anchorSelect').addEventListener('change',()=>{if(!captureTask&&!recorder.busy)scene.update({anchor:$('anchorSelect').value,offsetX:0,offsetY:0});});
for(const axis of ['X','Y'])$('stickerOffset'+axis).addEventListener('input',()=>{if(!captureTask&&!recorder.busy)scene.update({['offset'+axis]:Number($('stickerOffset'+axis).value)/100});});
$('followFace').addEventListener('change',()=>{
  if(captureTask||recorder.busy||!scene.current)return;
  const follow=$('followFace').checked,p=scene.placement(scene.current);
  scene.update(follow?{follow:true,scale:1,rotation:0,offsetX:0,offsetY:0}:{follow:false,x:p.x,y:p.y,width:Math.min(.95,p.width),rotation:p.rotation});
});
for(const [id,method] of [['removeSticker','remove'],['clearStickers','clear'],['undoSticker','undo'],['duplicateSticker','duplicate'],['frontSticker','bringToFront']])$(id).addEventListener('click',()=>{if(!captureTask&&!recorder.busy)scene[method]();});
$('resetLook').addEventListener('click',()=>{
  if(captureTask||recorder.busy)return;
  $('lookSelect').value='';
  scene.remember();scene.nodes=[];scene.frame='none';scene.selected=null;scene.changed();
  settings.effect=0;settings.intensity=75;settings.speed=1;settings.freeze=reduceMotion;settings.focus={x:.5,y:.5};effectClock.configure(settings.speed,settings.freeze);$('intensity').value=75;persist();updateControls();renderThumbnails();if(running)renderMain();
  toast('已恢复原片，可以重新搭配啦。');
});
const looks=[
  ['软萌小兔',19,'candy',['bunny','prop-accessories-bunnyteeth','blush']],
  ['森林小狐狸',48,'botanical',['prop-animals-fox','prop-accessories-catnose','whiskers']],
  ['熊猫团子',6,'garden',['prop-animals-panda','prop-paint-paw']],
  ['奶油小熊',48,'scrapbook',['bear','prop-accessories-bowtie']],
  ['小小宇航员',4,'space',['astronaut','prop-paint-stars']],
  ['彩虹独角兽',18,'rainbow',['unicorn','prop-paint-rainbow']],
  ['魔法学校',21,'stars',['prop-hats-wizard','prop-eyewear-round','prop-magic-gem']],
  ['水晶公主',50,'butterflies',['prop-magic-tiara','prop-accessories-earrings']],
  ['小美人鱼',23,'ocean',['prop-magic-mermaid','prop-paint-galaxy','prop-accessories-necklace']],
  ['青蛙王子',20,'jungle',['frog','prop-accessories-bowtie']],
  ['酷酷飞行员',49,'film',['prop-eyewear-aviator','prop-accessories-scarf']],
  ['消防小英雄',22,'comic',['prop-hats-firefighter','prop-paint-lightning']],
  ['大厨开饭啦',48,'cherry',['prop-hats-chef','prop-accessories-french']],
  ['生日快乐',3,'birthday',['partyhat','prop-paint-confetti','prop-eyewear-flower']],
  ['雪国精灵',51,'winter',['prop-magic-icehorns','prop-paint-snow','prop-magic-elfears']],
  ['喵星来客',27,'garden',['cat','whiskers','prop-paint-cat']],
  ['老虎探险队',22,'jungle',['prop-animals-tiger','prop-paint-tiger','prop-accessories-catnose']],
  ['未来小队',58,'neon',['prop-magic-robot','prop-eyewear-visor']],
  ['月亮仙子',59,'festival',['prop-magic-moon','prop-paint-galaxy','prop-accessories-earrings']],
  ['小天使',54,'clouds',['prop-magic-halo','prop-magic-wings']],
  ['毕业啦',53,'chalk',['prop-hats-graduate','prop-eyewear-round']],
  ['潜水小队',23,'bubbles',['prop-eyewear-dive','prop-paint-tears']],
  ['派对DJ',7,'arcade',['prop-accessories-headphone','prop-eyewear-pixel']],
  ['圣诞爷爷',48,'winter',['prop-hats-santa','prop-accessories-santabeard','prop-eyewear-round']],
  ['猫咪茶话会',61,'cherry',['mask-cat','prop-accessories-bowtie']],
  ['赤狐森林',62,'botanical',['mask-fox']],
  ['熊猫竹林',60,'jungle',['mask-panda']],
  ['雪地小狼',66,'winter',['mask-husky','prop-accessories-scarf']],
  ['月下猫头鹰',68,'stars',['mask-owl']],
  ['龙岛探险',62,'jungle',['mask-dragon']],
  ['珊瑚泡泡',67,'ocean',['mask-mermaid','prop-accessories-necklace']],
  ['独角兽花园',69,'butterflies',['mask-unicorn']],
  ['银河机器人',64,'neon',['mask-robot']],
  ['月球小队',63,'space',['mask-astronaut']],
  ['友好外星来客',59,'arcade',['mask-alien']],
  ['闪电出发',73,'comic',['mask-hero']],
  ['彩蝶舞会',54,'garden',['mask-butterfly']],
  ['金羽庆典',65,'festival',['mask-phoenix']],
  ['冰晶冒险',66,'winter',['mask-ice']],
  ['彩铃马戏团',65,'birthday',['mask-carnival']],
  ['极光雪鹿',84,'winter',['mask-deer']],
  ['银河快递员',85,'space',['astronaut','prop-paint-stars']],
  ['水母潜水员',86,'ocean',['mask-diver']],
  ['蝴蝶邮差',87,'botanical',['mask-butterfly']],
  ['云端旅行家',88,'clouds',['prop-eyewear-aviator','prop-accessories-scarf']],
  ['雨天书店',89,'film',['prop-eyewear-round']],
  ['灯会小狐狸',92,'festival',['mask-fox']],
  ['蒲公英仙子',95,'garden',['prop-magic-tiara','prop-magic-wings']],
  ['纸雕小兔',96,'scrapbook',['mask-rabbit']],
  ['复古印刷所',98,'film',['prop-eyewear-round','prop-accessories-french']],
  ['积木机器人',103,'arcade',['mask-robot']],
  ['传送门来客',117,'neon',['mask-alien']]
];
looks.forEach(([name],i)=>$('lookSelect').add(new Option(name,String(i))));
function applyLook(index){
  if(captureTask||recorder.busy)return;
  const [name,effect,frame,stickers]=looks[index];
  if(basicMode&&!EFFECTS[effect].css){toast('兼容模式下将保留配饰与相框。');}
  const previous=scene.snapshot(),history=scene.history.slice();
  scene.nodes=[];scene.frame=frame;stickers.forEach(id=>scene.add(id));
  scene.selected=null;scene.history=[...history,previous].slice(-30);scene.changed();
  settings.effect=basicMode&&!EFFECTS[effect].css?0:effect;settings.intensity=85;settings.focus={x:.5,y:.5};$('intensity').value=85;
  $('lookSelect').value=String(index);persist();updateControls();renderThumbnails();if(running)renderMain();toast(name+'已准备好，配饰可以继续微调。');
}
$('lookSelect').addEventListener('change',()=>{if($('lookSelect').value!=='')applyLook(Number($('lookSelect').value));});
$('randomLook').addEventListener('click',()=>applyLook(Math.floor(Math.random()*looks.length)));
const point=(event)=>{const r=decorationCanvas.getBoundingClientRect();return {x:(event.clientX-r.left)/r.width,y:(event.clientY-r.top)/r.height};};
decorationCanvas.addEventListener('pointerdown',(event)=>{
  if(!running||captureTask||studio.playing||event.button!==0)return;
  const start=point(event),node=scene.hit(start.x,start.y);
  if(studio.half===1 && start.x<.5)return;
  if(EFFECTS[settings.effect].interactive && panel==='effects' && !node && (!recorder.busy || ['recording','paused'].includes(recorder.state))){
    effectDrag=event.pointerId;settings.focus={x:Math.min(1,Math.max(0,start.x)),y:Math.min(1,Math.max(0,start.y))};
    decorationCanvas.setPointerCapture(event.pointerId);event.preventDefault();return;
  }
  if(recorder.busy)return;
  scene.selected=node?.uid||null;
  if(node){const placement=scene.placement(node);drag={start,node,placement,moved:false};decorationCanvas.setPointerCapture(event.pointerId);if(panel!=='stickers')switchPanel('stickers');}
  updateDecorControls();drawDecorations();
});
decorationCanvas.addEventListener('pointermove',(event)=>{
  if(effectDrag===event.pointerId){
    const now=point(event);settings.focus={x:Math.min(1,Math.max(0,now.x)),y:Math.min(1,Math.max(0,now.y))};return;
  }
  if(!drag||captureTask||recorder.busy)return;
  const now=point(event),dx=now.x-drag.start.x,dy=now.y-drag.start.y;
  if(!drag.moved&&Math.hypot(dx,dy)<.008)return;
  if(!drag.moved){scene.remember();drag.moved=true;}
  Object.assign(drag.node,{follow:false,x:Math.min(1,Math.max(0,drag.placement.x+dx)),y:Math.min(1,Math.max(0,drag.placement.y+dy)),width:Math.min(.95,drag.placement.width),rotation:drag.placement.rotation,scale:1});
  updateDecorControls();drawDecorations();
});
for(const eventName of ['pointerup','pointercancel','lostpointercapture'])decorationCanvas.addEventListener(eventName,event=>{
  if(effectDrag===event.pointerId){effectDrag=null;persist();}
  if(drag?.moved)scene.changed();drag=null;
});
$('effectTotal').textContent=EFFECTS.length;$('stickerTotal').textContent=STICKERS.length;$('frameTotal').textContent=FRAMES.length-1;
initializeRenderers(); buildEffects(); loadGallery(); updateDecorControls();
