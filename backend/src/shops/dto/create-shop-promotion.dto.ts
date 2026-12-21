
import {
  IsString,
  IsOptional,
  IsInt,
  IsBoolean,
  IsUrl,
  IsDateString,
  Min,
  Max,
  MinLength,
  MaxLength,
} from 'class-validator';

export class CreateShopPromotionDto {
  // Titre de la promotion

  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title!: string;

  // Description de l'offre

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  // Image promotionnelle

  @IsOptional()
  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
  })
  imageUrl?: string;

  // Pourcentage de réduction

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  discountPercent?: number;

  // Ancien prix

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  oldPrice?: number;

  // Nouveau prix

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  newPrice?: number;

  // Date de début

  @IsOptional()
  @IsDateString({
    strict: true,
  })
  startsAt?: string;

  // Date de fin obligatoire

  @IsDateString({
    strict: true,
  })
  endsAt!: string;

  // Activation de la promotion

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
