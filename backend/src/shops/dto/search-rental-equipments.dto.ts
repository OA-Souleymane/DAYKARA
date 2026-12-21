
import {
  IsOptional,
  IsString,
  IsUUID,
  IsEnum,
  IsInt,
  IsBoolean,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

import {
  Transform,
  Type,
} from 'class-transformer';

import {
  ProductCondition,
  RentalPriceUnit,
} from '@prisma/client';

export enum RentalSortBy {
  RECENT = 'recent',
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
  NAME_ASC = 'name_asc',
}

function parseBoolean(value: unknown) {
  if (value === 'true') return true;
  if (value === 'false') return false;

  return value;
}

export class SearchRentalEquipmentsDto {
  // Recherche textuelle

  @IsOptional()
  @IsString()
  @MaxLength(200)
  q?: string;

  // Boutique

  @IsOptional()
  @IsUUID()
  shopId?: string;

  // Catégorie de boutique

  @IsOptional()
  @IsUUID()
  categoryId?: string;

  // Catégorie du matériel

  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  brand?: string;

  // Localisation

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  district?: string;

  // État du matériel

  @IsOptional()
  @IsEnum(ProductCondition)
  condition?: ProductCondition;

  // Unité de location

  @IsOptional()
  @IsEnum(RentalPriceUnit)
  priceUnit?: RentalPriceUnit;

  // Prix minimum

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  minPrice?: number;

  // Prix maximum

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  maxPrice?: number;

  // Caution maximale

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  maxDeposit?: number;

  // Disponibilité

  @IsOptional()
  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  isAvailable?: boolean;

  // Avec opérateur

  @IsOptional()
  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  withOperator?: boolean;

  // Livraison possible

  @IsOptional()
  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  deliveryAvailable?: boolean;

  // Tri

  @IsOptional()
  @IsEnum(RentalSortBy)
  sortBy?: RentalSortBy = RentalSortBy.RECENT;

  // Pagination

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
