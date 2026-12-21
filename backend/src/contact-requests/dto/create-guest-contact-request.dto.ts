import {
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  ArrayUnique,
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  IsInt,
  IsUUID,
  Min,
  Max,
  MinLength,
  MaxLength,
  Matches,
} from "class-validator";

import { Transform, Type } from "class-transformer";

export class CreateGuestContactRequestDto {
  /*
   * IDENTIFIANT DU PRESTATAIRE
   */

  @IsUUID()
  providerId!: string;

  /*
   * INFORMATIONS DU CLIENT INVITÉ
   */

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(150)
  guestName!: string;

  @Transform(({ value }) =>
    typeof value === "string"
      ? value.trim() || undefined
      : value,
  )
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9\s()-]{8,20}$/, {
    message: "Le numéro de téléphone est invalide.",
  })
  guestPhone?: string;

  @Transform(({ value }) =>
    typeof value === "string"
      ? value.trim().toLowerCase() || undefined
      : value,
  )
  @IsOptional()
  @IsEmail({}, {
    message: "L'adresse email est invalide.",
  })
  @MaxLength(254)
  guestEmail?: string;

  /*
   * INFORMATIONS DE LA PRESTATION
   */

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @Transform(({ value }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  description!: string;

  /*
   * LOCALISATION
   */

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  district?: string;

  /*
   * MONTANT DE LA PRESTATION EN FCFA
   */

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  budget?: number;
  // Versions juridiques explicitement acceptees par le visiteur.
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsUUID("4", { each: true })
  documentIds!: string[];
}