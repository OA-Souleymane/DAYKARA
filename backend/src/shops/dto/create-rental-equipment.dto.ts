
import {
  IsString,
  IsOptional,
  IsEnum,
  IsInt,
  IsBoolean,
  IsArray,
  IsUrl,
  Min,
  Max,
  MinLength,
  MaxLength,
  ArrayMaxSize,
} from 'class-validator';

import {
  ProductCondition,
  RentalPriceUnit,
} from '@prisma/client';

export class CreateRentalEquipmentDto {
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  brand?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @IsOptional()
  @IsEnum(ProductCondition)
  condition?: ProductCondition;

  // Prix de location

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  price?: number;

  @IsOptional()
  @IsEnum(RentalPriceUnit)
  priceUnit?: RentalPriceUnit;

  // Caution

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  depositAmount?: number;

  // Durée minimale de location

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  minimumDuration?: number;

  // Location avec opérateur

  @IsOptional()
  @IsBoolean()
  withOperator?: boolean;

  // Livraison du matériel

  @IsOptional()
  @IsBoolean()
  deliveryAvailable?: boolean;

  // Nombre de matériels disponibles

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  quantity?: number;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  // Images

  @IsOptional()
  @IsUrl({
    protocols: ['http', 'https'],
    require_protocol: true,
  })
  imageUrl?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUrl(
    {
      protocols: ['http', 'https'],
      require_protocol: true,
    },
    { each: true },
  )
  images?: string[];

  // Visibilité

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
