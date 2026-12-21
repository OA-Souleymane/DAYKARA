import { Transform } from "class-transformer";
import { IsBoolean, IsOptional } from "class-validator";
import { PartialType } from "@nestjs/mapped-types";
import { CreateMissionDto } from "./create-mission.dto";

export class UpdateMissionDto extends PartialType(
  CreateMissionDto,
) {
  @IsOptional()
  @Transform(({ value }) => value === "true" ? true : value === "false" ? false : value)
  @IsBoolean()
  removePhoto?: boolean;
}