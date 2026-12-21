import {
  IsInt,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

export class UpdatePlatformSettingsDto {
  @IsOptional()
  @IsNumber({
    maxDecimalPlaces: 2,
  })
  @Min(0)
  @Max(100)
  commissionRate?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  minimumWalletBalance?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  freeTrialMaxCommission?: number;
}