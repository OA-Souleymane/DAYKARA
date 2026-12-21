import { apiRequest } from "./api";
import { API_URL } from "./api.config";

export type AdminMissionPhoto = {
  id: string;
  title: string;
  category: string;
  city: string;
  status: string;
  imageUrl: string;
  imageSize: number;
  imageWidth: number;
  imageHeight: number;
  createdAt: string;
  client: { id: string; fullName: string } | null;
};
export type AdminMissionPhotosResponse = { data: AdminMissionPhoto[]; total: number; page: number; totalPages: number };

export function getMissionPhotos(page: number) {
  return apiRequest<AdminMissionPhotosResponse>(`/admin/missions/photos?page=${page}`, { authenticated: true, cache: "no-store" });
}
export function removeMissionPhoto(mission: AdminMissionPhoto) {
  const version = mission.imageUrl.split("?v=")[1];
  if (!version) throw new Error("Version de photo introuvable.");
  return apiRequest<{ message: string }>(`/admin/missions/photos/${encodeURIComponent(mission.id)}?version=${encodeURIComponent(version)}`, { authenticated: true, method: "DELETE" });
}
export function adminMissionPhotoUrl(path: string) {
  return /^\/missions\/[a-f0-9-]+\/photo\?v=[a-f0-9-]+$/i.test(path) ? API_URL + path : null;
}
