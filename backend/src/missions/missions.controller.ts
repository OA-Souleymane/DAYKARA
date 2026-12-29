import { GuestContactDto } from "./dto/guest-contact.dto";
import { LegalDocumentsGuard } from "../legal-documents/legal-documents.guard";
import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards, BadRequestException, Header, Headers, StreamableFile, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { MISSION_PHOTO_UPLOAD_LIMIT, type MissionPhotoUpload } from "./mission-photo";
import { AuthGuard } from "@nestjs/passport";
import { CreateGuestMissionDto } from "./dto/create-guest-mission.dto";
import { GuestMissionRateGuard } from "./guest-mission-rate.guard";
import { CreateMissionDto } from "./dto/create-mission.dto";
import { SearchMissionsDto } from "./dto/search-missions.dto";
import { UpdateMissionDto } from "./dto/update-mission.dto";
import { RequestCancellationDto } from "./dto/request-cancellation.dto";
import { ReviewCancellationDto } from "./dto/review-cancellation.dto";
import { AcceptMissionDto } from "./dto/accept-mission.dto";
import { MissionsService } from "./missions.service";
type AuthenticatedRequest = { user: { id: string; email: string; role: string } };
@Controller("missions")
export class MissionsController {
  constructor(private readonly missionsService: MissionsService) {}

  @Post()
  @UseGuards(AuthGuard("jwt"), LegalDocumentsGuard)
  @UseInterceptors(FileInterceptor("photo", { limits: { fileSize: MISSION_PHOTO_UPLOAD_LIMIT, files: 1, fields: 7, fieldSize: 16 * 1024, parts: 9 } }))
  create(@Req() request: AuthenticatedRequest, @Body() dto: CreateMissionDto, @UploadedFile() photo?: MissionPhotoUpload) {
    return this.missionsService.create(request.user.id, dto, photo);
  }

  @Post("guest")
  @Header("Cache-Control", "no-store")
  @UseGuards(GuestMissionRateGuard)
  @UseInterceptors(FileInterceptor("photo", { limits: { fileSize: MISSION_PHOTO_UPLOAD_LIMIT, files: 1, fields: 10, fieldSize: 16 * 1024, parts: 12 } }))
  createGuest(@Body() dto: CreateGuestMissionDto, @UploadedFile() photo?: MissionPhotoUpload) {
    return this.missionsService.createGuest(dto, photo);
  }

  @Get("guest/:id/status")
  @Header("Cache-Control", "no-store")
  guestStatus(@Param("id") id: string, @Headers("authorization") authorization?: string) {
    return this.missionsService.guestStatus(id, authorization?.startsWith("Bearer ") ? authorization.slice(7) : undefined);
  }

  @Patch("guest/:id/contact")
  @Header("Cache-Control", "no-store")
  guestContact(@Param("id") id: string, @Headers("authorization") authorization: string | undefined, @Body() dto: GuestContactDto) {
    return this.missionsService.submitGuestContact(id, authorization?.startsWith("Bearer ") ? authorization.slice(7) : undefined, dto.contact);
  }

  @Get("my")
  @UseGuards(AuthGuard("jwt"))
  findMyMissions(@Req() request: AuthenticatedRequest, @Query() dto: SearchMissionsDto) {
    return this.missionsService.findMyMissions(request.user.id, dto);
  }

  @Get()
  findAll(@Query() dto: SearchMissionsDto) {
    return this.missionsService.findAll(dto);
  }

  @Get(":id/eligibility")
  @UseGuards(AuthGuard("jwt"))
  getEligibility(@Param("id") id: string, @Req() request: AuthenticatedRequest, @Query("useFreeTrial") trial?: string) {
    if (trial !== undefined && trial !== "true" && trial !== "false") throw new BadRequestException("Choix invalide.");
    return this.missionsService.getEligibility(id, request.user.id, trial === "true");
  }

  @Patch(":id/accept")
  @Header("Cache-Control", "no-store")
  @UseGuards(AuthGuard("jwt"), LegalDocumentsGuard)
  acceptMission(@Param("id") id: string, @Req() request: AuthenticatedRequest, @Body() dto: AcceptMissionDto) {
    if (dto?.useFreeTrial !== undefined && typeof dto.useFreeTrial !== "boolean") throw new BadRequestException("Choix invalide.");
    return this.missionsService.acceptMission(id, request.user.id, dto?.useFreeTrial === true);
  }

  @Get(":id/contact")
  @Header("Cache-Control", "no-store")
  @UseGuards(AuthGuard("jwt"))
  getMissionContact(@Param("id") id: string, @Req() request: AuthenticatedRequest) {
    return this.missionsService.getMissionContact(id, request.user.id);
  }

  @Patch(":id/complete")
  @UseGuards(AuthGuard("jwt"))
  completeMission(@Param("id") id: string, @Req() request: AuthenticatedRequest) {
    return this.missionsService.completeMission(id, request.user.id);
  }

  @Patch(":id/cancel")
  @UseGuards(AuthGuard("jwt"))
  cancel(@Param("id") id: string, @Req() request: AuthenticatedRequest) {
    return this.missionsService.cancel(id, request.user.id);
  }

  @Patch(":id/request-cancellation")
  @UseGuards(AuthGuard("jwt"))
  requestCancellation(@Param("id") id: string, @Req() request: AuthenticatedRequest, @Body() dto: RequestCancellationDto) {
    return this.missionsService.requestCancellation(id, request.user.id, dto);
  }

  @Patch(":id/approve-cancellation")
  @UseGuards(AuthGuard("jwt"))
  approveCancellation(@Param("id") id: string, @Req() request: AuthenticatedRequest, @Body() dto: ReviewCancellationDto) {
    return this.missionsService.reviewCancellation(id, request.user.id, true, dto);
  }

  @Patch(":id/reject-cancellation")
  @UseGuards(AuthGuard("jwt"))
  rejectCancellation(@Param("id") id: string, @Req() request: AuthenticatedRequest, @Body() dto: ReviewCancellationDto) {
    return this.missionsService.reviewCancellation(id, request.user.id, false, dto);
  }

  @Get(":id/photo")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  async photo(@Param("id") id: string, @Query("v") version?: string) {
    const data = await this.missionsService.getPhoto(id, version);
    return new StreamableFile(Buffer.from(data), { type: "image/webp" });
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.missionsService.findOne(id);
  }

  @Patch(":id")
  @UseGuards(AuthGuard("jwt"), LegalDocumentsGuard)
  @UseInterceptors(FileInterceptor("photo", { limits: { fileSize: MISSION_PHOTO_UPLOAD_LIMIT, files: 1, fields: 7, fieldSize: 16 * 1024, parts: 9 } }))
  update(@Param("id") id: string, @Req() request: AuthenticatedRequest, @Body() dto: UpdateMissionDto, @UploadedFile() photo?: MissionPhotoUpload) {
    return this.missionsService.update(id, request.user.id, dto, photo);
  }

  @Delete(":id")
  @UseGuards(AuthGuard("jwt"))
  remove(@Param("id") id: string, @Req() request: AuthenticatedRequest) {
    return this.missionsService.remove(id, request.user.id);
  }
}
