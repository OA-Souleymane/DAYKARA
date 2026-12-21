
import {
  IsInt,
  IsBoolean,
  IsString,
  IsOptional,
  Matches,
  Min,
  Max,
} from 'class-validator';

export class ShopOpeningHourDto {
  // 1 = Lundi
  // 7 = Dimanche

  @IsInt()
  @Min(1)
  @Max(7)
  dayOfWeek!: number;

  // Jour de fermeture

  @IsBoolean()
  isClosed!: boolean;

  // Heure d'ouverture : HH:mm

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message:
      "L'heure d'ouverture doit respecter le format HH:mm.",
  })
  opensAt?: string | null;

  // Heure de fermeture : HH:mm

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message:
      "L'heure de fermeture doit respecter le format HH:mm.",
  })
  closesAt?: string | null;
}
