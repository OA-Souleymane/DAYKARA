import { ShopVerificationStatus } from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class VerifyShopDto {
  @IsEnum(ShopVerificationStatus)
  status!: ShopVerificationStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}