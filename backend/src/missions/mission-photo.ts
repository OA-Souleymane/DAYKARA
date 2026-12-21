import { BadRequestException, PayloadTooLargeException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import sharp = require("sharp");

// Ko binaires : 400 Ko = 409 600 octets.
export const MISSION_PHOTO_MAX_BYTES = 400 * 1024;
export const MISSION_PHOTO_UPLOAD_LIMIT = 10 * 1024 * 1024;
const TARGET = 350 * 1024;
const MAX_PIXELS = 40_000_000;
export type MissionPhotoUpload = { buffer: Buffer; size: number; mimetype: string };
export type NormalizedMissionPhoto = { data: Buffer; width: number; height: number };

// Contrôle des octets réels, pas du nom ou du MIME fourni par le client.
// Une seule image statique, aucun SVG, aucune métadonnée EXIF/GPS conservée.
export async function normalizeMissionPhoto(upload: MissionPhotoUpload): Promise<NormalizedMissionPhoto> {
  const input = upload.buffer;
  if (!Buffer.isBuffer(input) || input.length === 0) throw new BadRequestException("Photo vide ou illisible.");
  if (input.length > MISSION_PHOTO_UPLOAD_LIMIT) throw new PayloadTooLargeException("Photo originale trop volumineuse (10 Mo maximum).");

  // Refuser les formats non autorisés avant même de les transmettre au décodeur.
  const jpeg = input.length >= 3 && input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff;
  const png = input.length >= 8 && input.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const webp = input.length >= 12 && input.toString("ascii", 0, 4) === "RIFF" && input.toString("ascii", 8, 12) === "WEBP";
  if (!jpeg && !png && !webp) throw new BadRequestException("Utilisez une image JPEG, PNG ou WebP.");

  try {
    const metadata = await sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "error" }).metadata();
    if (!metadata.format || !["jpeg", "png", "webp"].includes(metadata.format) ||
        !metadata.width || !metadata.height || metadata.width * metadata.height > MAX_PIXELS ||
        (metadata.pages ?? 1) > 1) {
      throw new BadRequestException("Utilisez une image JPEG, PNG ou WebP non animée (40 mégapixels maximum).");
    }

    // Toute photo est réencodée pour garantir le format et retirer les métadonnées.
    // L'orientation EXIF est appliquée avant la suppression des métadonnées.
    const target = input.length > MISSION_PHOTO_MAX_BYTES ? TARGET : MISSION_PHOTO_MAX_BYTES;
    // Décoder et redimensionner l'original une seule fois, même en cas de
    // plusieurs tentatives de compression : au plus 1280 × 1280 × 4 octets.
    const raw = await sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "error" })
      .rotate()
      .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
      .toColourspace("srgb")
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (const [edge, quality] of [[1280, 86], [1280, 75], [1280, 64], [1280, 52], [1024, 65], [800, 60], [640, 48], [480, 40]]) {
      const { data, info } = await sharp(raw.data, { raw: { width: raw.info.width, height: raw.info.height, channels: 4 } })
        .resize({ width: edge, height: edge, fit: "inside", withoutEnlargement: true })
        .webp({ quality, alphaQuality: 80 })
        .toBuffer({ resolveWithObject: true });
      if (data.length <= target) return { data, width: info.width, height: info.height };
    }
    throw new BadRequestException("Impossible de compresser cette photo sous la limite autorisée.");
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    throw new BadRequestException("Photo invalide ou impossible à lire. Choisissez une autre image.");
  }
}

export function missionPhotoMetadata(missionId: string, photo: NormalizedMissionPhoto) {
  return {
    imageUrl: `/missions/${missionId}/photo?v=${randomUUID()}`,
    imageSize: photo.data.length,
    imageWidth: photo.width,
    imageHeight: photo.height,
  };
}
