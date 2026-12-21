// backend/src/providers/dto/create-provider.dto.ts

import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class CreateProviderDto {
  /*
   * ============================================================
   * MÉTIER
   * ============================================================
   */

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(120)
  jobTitle!: string;

  /*
   * ============================================================
   * CATÉGORIE
   * ============================================================
   */

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  category!: string;

  /*
   * ============================================================
   * VILLE
   * ============================================================
   */

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  city!: string;

  /*
   * ============================================================
   * QUARTIER
   * ============================================================
   */

  @IsOptional()
  @IsString()
  @MaxLength(120)
  district?: string;

  /*
   * ============================================================
   * EXPÉRIENCE
   * ============================================================
   */

  @IsOptional()
  @IsInt()
  @Min(0)
  experience?: number;

  /*
   * ============================================================
   * TARIF MINIMUM
   * ============================================================
   */

  @IsOptional()
  @IsInt()
  @Min(0)
  priceFrom?: number;

  /*
   * ============================================================
   * DESCRIPTION
   * ============================================================
   */

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  /*
   * ============================================================
   * LATITUDE
   * ============================================================
   *
   * Valeur numérique comprise entre :
   *
   * -90 et 90
   *
   * Exemple Bamako :
   *
   * 12.6392
   */

  @IsOptional()
  @IsNumber(
    {},
    {
      message:
        "La latitude doit être un nombre.",
    },
  )
  @Min(
    -90,
    {
      message:
        "La latitude doit être supérieure ou égale à -90.",
    },
  )
  @Max(
    90,
    {
      message:
        "La latitude doit être inférieure ou égale à 90.",
    },
  )
  latitude?: number;

  /*
   * ============================================================
   * LONGITUDE
   * ============================================================
   *
   * Valeur numérique comprise entre :
   *
   * -180 et 180
   *
   * Exemple Bamako :
   *
   * -8.0029
   */

  @IsOptional()
  @IsNumber(
    {},
    {
      message:
        "La longitude doit être un nombre.",
    },
  )
  @Min(
    -180,
    {
      message:
        "La longitude doit être supérieure ou égale à -180.",
    },
  )
  @Max(
    180,
    {
      message:
        "La longitude doit être inférieure ou égale à 180.",
    },
  )
  longitude?: number;
}