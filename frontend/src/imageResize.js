// Photos of any size are accepted. Large photos are shrunk in the browser before
// upload so the database and the free server stay small and uploads stay fast.

export const KEEP_AS_IS_BYTES = 1.5 * 1024 * 1024; // small PNG/JPEG/WEBP files are sent unchanged
export const MAX_SIDE = 1600; // pixels, longest side after shrinking
export const MAX_DATA_URL = 2_700_000; // characters; the server accepts up to 2.8 million
const SENDABLE = ["image/png", "image/jpeg", "image/webp"];

const readAsDataURL = file => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error("This photo could not be read. Try another photo."));
  reader.readAsDataURL(file);
});

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This photo format is not supported here. Take a screenshot of it or save it as JPEG, then try again.")); };
    img.src = url;
  });
}

/** Return a data URL the server accepts, shrinking the photo when needed. */
export async function prepareImage(file) {
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo (an image file).");
  if (SENDABLE.includes(file.type) && file.size <= KEEP_AS_IS_BYTES) return readAsDataURL(file);

  const img = await loadImage(file); // browsers apply the photo's rotation (EXIF) here
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // transparent PNGs get a white background in JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.85, 0.75, 0.6, 0.45]) {
    const data = canvas.toDataURL("image/jpeg", quality);
    if (data.length <= MAX_DATA_URL) return data;
  }
  throw new Error("This photo is too detailed to send. Try a different photo.");
}
