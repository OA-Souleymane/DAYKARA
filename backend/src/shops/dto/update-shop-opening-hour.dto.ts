
import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

export class UpdateShopOpeningHourDto {
  @IsOptional()
  @IsBoolean()
  isClosed?: boolean;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message:
      "L'heure d'ouverture doit respecter le format HH:mm.",
  })
  opensAt?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message:
      "L'heure de fermeture doit respecter le format HH:mm.",
  })
  closesAt?: string | null;
}
