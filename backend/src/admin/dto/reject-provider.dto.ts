import {
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class RejectProviderDto {
  @IsString()
  @IsNotEmpty({
    message: "Veuillez indiquer le motif du refus.",
  })
  @MinLength(3, {
    message: "Le motif doit contenir au moins 3 caractères.",
  })
  @MaxLength(500, {
    message: "Le motif ne doit pas dépasser 500 caractères.",
  })
  reason!: string;
}