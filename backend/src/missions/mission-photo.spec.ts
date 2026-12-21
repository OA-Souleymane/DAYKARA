import { BadRequestException, PayloadTooLargeException } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import sharp = require("sharp");
import { normalizeMissionPhoto, MISSION_PHOTO_MAX_BYTES, MISSION_PHOTO_UPLOAD_LIMIT } from "./mission-photo";

const upload = (buffer: Buffer) => ({ buffer, size: buffer.length, mimetype: "image/jpeg" });

describe("MissionPhoto", () => {
  it("convertit une petite photo en WebP sans l'agrandir", async () => {
    const input = await sharp({ create: { width: 80, height: 50, channels: 3, background: "#336699" } }).jpeg().toBuffer();
    const photo = await normalizeMissionPhoto(upload(input));
    const meta = await sharp(photo.data).metadata();
    expect(meta.format).toBe("webp");
    expect([photo.width, photo.height]).toEqual([80, 50]);
    expect(photo.data.length).toBeLessThanOrEqual(MISSION_PHOTO_MAX_BYTES);
  });

  it("compresse une grande image et retire les métadonnées", async () => {
    const input = await sharp(randomBytes(1600 * 1200 * 3), { raw: { width: 1600, height: 1200, channels: 3 } })
      .jpeg({ quality: 98 }).withMetadata({ orientation: 6 }).toBuffer();
    expect(input.length).toBeGreaterThan(MISSION_PHOTO_MAX_BYTES);
    const photo = await normalizeMissionPhoto(upload(input));
    const meta = await sharp(photo.data).metadata();
    expect(photo.data.length).toBeLessThanOrEqual(350 * 1024);
    expect(Math.max(photo.width, photo.height)).toBeLessThanOrEqual(1280);
    expect(photo.height).toBeGreaterThan(photo.width);
    expect(meta.exif).toBeUndefined();
    expect(meta.orientation).toBeUndefined();
  });

  it("refuse un faux JPEG et une image SVG", async () => {
    await expect(normalizeMissionPhoto(upload(Buffer.from("faux jpeg")))).rejects.toBeInstanceOf(BadRequestException);
    await expect(normalizeMissionPhoto(upload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>')))).rejects.toBeInstanceOf(BadRequestException);
  });

  it("refuse les données de plus de 10 Mo", async () => {
    await expect(normalizeMissionPhoto(upload(Buffer.alloc(MISSION_PHOTO_UPLOAD_LIMIT + 1)))).rejects.toBeInstanceOf(PayloadTooLargeException);
  });
});
