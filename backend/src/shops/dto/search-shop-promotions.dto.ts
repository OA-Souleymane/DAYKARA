
import {
  IsOptional,
  IsString,
  IsUUID,
  IsEnum,
  IsInt,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

import { Type } from 'class-transformer';

export enum PromotionSortBy {
  RECENT = 'recent',
  ENDING_SOON = 'ending_soon',
  DISCOUNT_DESC = 'discount_desc',
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
}

export class SearchShopPromotionsDto {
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

  // Ville

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  // Quartier

  @IsOptional()
  @IsString()
  @MaxLength(100)
  district?: string;

  // Réduction minimale

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  minDiscount?: number;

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

  // Tri

  @IsOptional()
  @IsEnum(PromotionSortBy)
  sortBy?: PromotionSortBy =
    PromotionSortBy.RECENT;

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
