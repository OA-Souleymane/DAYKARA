import { IsBoolean } from 'class-validator';

export class FeatureShopProductDto {
  @IsBoolean()
  isFeatured!: boolean;
}