// backend/src/providers/dto/update-provider.dto.ts

import {
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class UpdateProviderDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  jobTitle?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  category?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  district?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  experience?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceFrom?: number;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  description?: string;

  /*
   * Position professionnelle
   */
  @IsOptional()
  @IsNumber()
  @IsLatitude({
    message:
      "La latitude est invalide.",
  })
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @IsLongitude({
    message:
      "La longitude est invalide.",
  })
  longitude?: number;
}