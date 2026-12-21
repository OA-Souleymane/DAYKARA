import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from "class-validator";

export class GrantProviderGemsDto {
  @IsInt()
  @Min(1)
  @Max(1000)
  amount!: number;

  @IsOptional()
  @IsString()
  reason?: string;
}