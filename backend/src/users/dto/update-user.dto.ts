import {
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(3, {
    message:
      "Le nom complet doit contenir au moins 3 caractères.",
  })
  @MaxLength(120, {
    message:
      "Le nom complet ne doit pas dépasser 120 caractères.",
  })
  fullName?: string;

  @IsOptional()
  @IsString()
  @MinLength(8, {
    message:
      "Le numéro de téléphone est invalide.",
  })
  @MaxLength(30, {
    message:
      "Le numéro de téléphone est trop long.",
  })
  phone?: string;
}