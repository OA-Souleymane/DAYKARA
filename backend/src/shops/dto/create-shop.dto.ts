import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsEmail,
  IsEnum,
  IsUUID,
  IsArray,
  MinLength,
  MaxLength,
  Min,
  Max,
  Matches,
  IsUrl,
} from 'class-validator';

import { ShopType } from '@prisma/client';

export class CreateShopDto {
  @IsUUID()
  categoryId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsEnum(ShopType)
  type?: ShopType;

  // ==========================================
  // CONTACT
  // ==========================================

  @IsString()
  @Matches(/^\+?[0-9]{8,15}$/)
  phone!: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9]{8,15}$/)
  whatsapp?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  website?: string;

  // ==========================================
  // LOCALISATION
  // ==========================================

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  district?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  // ==========================================
  // IMAGES
  // ==========================================

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  logoUrl?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  coverUrl?: string;

  @IsOptional()
  @IsArray()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true },
    { each: true },
  )
  images?: string[];

  // ==========================================
  // INFORMATIONS ADMINISTRATIVES
  // ==========================================

  @IsOptional()
  @IsString()
  @MaxLength(100)
  registrationNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  taxNumber?: string;

  // ==========================================
  // ACTIVITÉS DE LA BOUTIQUE
  // ==========================================

  @IsOptional()
  @IsBoolean()
  offersSales?: boolean;

  @IsOptional()
  @IsBoolean()
  offersRental?: boolean;

  @IsOptional()
  @IsBoolean()
  offersDelivery?: boolean;

  @IsOptional()
  @IsBoolean()
  offersWholesale?: boolean;
}