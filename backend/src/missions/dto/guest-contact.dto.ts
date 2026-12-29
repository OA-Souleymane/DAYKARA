import { IsString, MinLength, MaxLength } from "class-validator";
import { Transform } from "class-transformer";
export class GuestContactDto {
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  contact!: string;
}
