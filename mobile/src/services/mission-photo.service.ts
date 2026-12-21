import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Platform } from "react-native";

export const PHOTO_MAX_BYTES = 400 * 1024;
const TARGET_BYTES = 350 * 1024;
const MAX_DIMENSION = 1280;
const MAX_PIXELS = 40_000_000;

export type MissionPhotoInput = {
  uri: string;
  mimeType: string;
  fileName: string;
  size: number;
  blob?: Blob;
};

const formats: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
};

function checkDimensions(width: number, height: number) {
  if (!width || !height || width * height > MAX_PIXELS) {
    throw new Error("Photo trop grande ou illisible (40 mégapixels maximum).");
  }
}

function base64Size(value: string) {
  return Math.floor(value.length * 3 / 4) - (value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0);
}

async function prepareNative(asset: ImagePicker.ImagePickerAsset): Promise<MissionPhotoInput> {
  checkDimensions(asset.width, asset.height);
  const MIME = asset.mimeType?.toLowerCase() || "";
  if (formats[MIME] && asset.fileSize && asset.fileSize <= PHOTO_MAX_BYTES &&
      Math.max(asset.width, asset.height) <= MAX_DIMENSION) {
    return { uri: asset.uri, mimeType: MIME, fileName: `mission.${formats[MIME]}`, size: asset.fileSize };
  }

  for (const [edge, compress] of [[1280, 0.82], [1280, 0.7], [1280, 0.55], [1024, 0.65], [800, 0.55], [640, 0.45], [480, 0.4]]) {
    const scale = Math.min(1, edge / Math.max(asset.width, asset.height));
    const actions: ImageManipulator.Action[] = scale < 1
      ? [{ resize: asset.width >= asset.height
          ? { width: Math.max(1, Math.round(asset.width * scale)) }
          : { height: Math.max(1, Math.round(asset.height * scale)) } }]
      : [];
    const result = await ImageManipulator.manipulateAsync(asset.uri, actions, {
      format: ImageManipulator.SaveFormat.JPEG, compress, base64: true,
    });
    const size = result.base64 ? base64Size(result.base64) : Infinity;
    if (size <= TARGET_BYTES) return { uri: result.uri, mimeType: "image/jpeg", fileName: "mission.jpg", size };
  }
  throw new Error("Impossible de compresser cette photo. Choisissez une autre image.");
}

// Utilisation du sélecteur du navigateur, y compris l'événement cancel.
// L'ouverture se fait directement au clic (sans await préalable).
function chooseWebFile(camera: boolean): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = false;
    if (camera) input.setAttribute("capture", "environment");
    input.style.display = "none";
    document.body.appendChild(input);
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Fallback pour les navigateurs anciens qui ne déclenchent pas cancel.
    const onFocus = () => {
      timer = setTimeout(() => finish(input.files?.[0] ?? null), 600);
    };
    const finish = (file: File | null) => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener("focus", onFocus);
      input.remove();
      resolve(file);
    };
    input.addEventListener("change", () => finish(input.files?.[0] ?? null), { once: true });
    input.addEventListener("cancel", () => finish(null), { once: true });
    window.addEventListener("focus", onFocus, { once: true });
    input.click();
  });
}

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Lecture impossible."));
    reader.readAsDataURL(blob);
  });
}

async function prepareWeb(file: File): Promise<MissionPhotoInput> {
  if (!file.size) throw new Error("Photo vide.");
  // Limite locale plus généreuse que la limite réseau, pour permettre la compression.
  if (file.size > 30 * 1024 * 1024) throw new Error("Choisissez une photo de moins de 30 Mo.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choisissez une photo JPEG, PNG ou WebP.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Photo illisible."));
      image.src = url;
    });
    const width = image.naturalWidth, height = image.naturalHeight;
    checkDimensions(width, height);
    if (file.size <= PHOTO_MAX_BYTES && Math.max(width, height) <= MAX_DIMENSION) {
      return { uri: await dataUrl(file), mimeType: file.type, fileName: `mission.${formats[file.type]}`, size: file.size, blob: file };
    }
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Compression non disponible sur ce navigateur.");
    for (const [edge, quality] of [[1280, .85], [1280, .72], [1280, .58], [1024, .65], [800, .55], [640, .45], [480, .4]]) {
      const scale = Math.min(1, edge / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= TARGET_BYTES) return { uri: await dataUrl(blob), mimeType: blob.type, fileName: "mission.jpg", size: blob.size, blob };
    }
    throw new Error("Impossible de compresser cette photo.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function selectMissionPhoto(camera = false): Promise<MissionPhotoInput | null> {
  if (Platform.OS === "web") {
    const file = await chooseWebFile(camera);
    return file ? prepareWeb(file) : null;
  }
  if (camera) {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error("Autorisez l’accès à l’appareil photo dans les réglages.");
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"], allowsMultipleSelection: false, allowsEditing: false, quality: 1,
  };
  const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  return result.canceled ? null : prepareNative(result.assets[0]);
}
