import {
  IsInt,
  IsString,
  IsUUID,
  Min,
  Max,
  MinLength,
  MaxLength,
} from "class-validator";

import { Transform } from "class-transformer";

export class AdjustWalletDto {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  amount!: number;

  @Transform(({ value }) =>
    typeof value === "string"
      ? value.trim()
      : value,
  )
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  reason!: string;

  @IsUUID()
  requestId!: string;
}