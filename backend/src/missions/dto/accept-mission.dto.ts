import { IsBoolean, IsOptional } from "class-validator";

export class AcceptMissionDto {
  @IsOptional()
  @IsBoolean()
  useFreeTrial?: boolean;
}
