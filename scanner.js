const canvas = document.createElement('canvas');
const context = canvas.getContext('2d', { willReadFrequently: true });
let stream;
let scanTimer;
let generation = 0;

export function stopScan() {
 generation++;
 clearTimeout(scanTimer);
 stream?.getTracks().forEach(track => track.stop());
 stream = undefined;
}

function decode(image, width, height) {
 const scale = Math.min(1, 1280 / Math.max(width, height));
 canvas.width = Math.max(1, Math.round(width * scale));
 canvas.height = Math.max(1, Math.round(height * scale));
 context.drawImage(image, 0, 0, canvas.width, canvas.height);
 const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
 return window.jsQR(pixels.data, pixels.width, pixels.height)?.data;
}

export async function scanPhoto(file) {
 const url = URL.createObjectURL(file);
 try {
  const image = new Image();
  image.src = url;
  await image.decode();
  return decode(image, image.naturalWidth, image.naturalHeight);
 } finally {
  URL.revokeObjectURL(url);
 }
}

export async function startScan(video, onCode) {
 stopScan();
 const current = generation;
 const camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
 if (current !== generation) {
  camera.getTracks().forEach(track => track.stop());
  return;
 }
 stream = camera;
 video.srcObject = camera;
 try {
  await video.play();
 } catch (error) {
  if (current !== generation) return;
  stopScan();
  throw error;
 }
 if (current !== generation) return;
 function frame() {
  if (current !== generation) return;
  if (video.videoWidth && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
   const code = decode(video, video.videoWidth, video.videoHeight);
   if (code && onCode(code)) {
    stopScan();
    return;
   }
  }
  scanTimer = setTimeout(frame, 180);
 }
 frame();
}
