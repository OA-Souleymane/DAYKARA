import { Transform } from "class-transformer";
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsEmail, IsNotEmpty, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from "class-validator";
import { CreateMissionDto } from "./create-mission.dto";

export class CreateGuestMissionDto extends CreateMissionDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(120)
  guestName!: string;

  @Transform(({ value }) => typeof value === "string" ? value.replace(/[\s()-]/g, "").trim() || undefined : value)
  @IsOptional()
  @IsString()
  @Matches(/^\+?\d{8,15}$/, { message: "Numéro de téléphone invalide." })
  guestPhone?: string;

  @Transform(({ value }) => typeof value === "string" ? value.trim().toLowerCase() || undefined : value)
  @IsOptional()
  @IsEmail({}, { message: "Adresse email invalide." })
  @MaxLength(254)
  guestEmail?: string;

  // En multipart, le mobile envoie le tableau JSON dans un seul champ.
  @Transform(({ value }) => {
    if (typeof value !== "string") return value;
    try { return JSON.parse(value); } catch { return value; }
  })
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(2)
  @ArrayUnique()
  @IsUUID("4", { each: true })
  documentIds!: string[];
}
