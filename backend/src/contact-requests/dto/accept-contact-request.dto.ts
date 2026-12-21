import {
  IsBoolean,
  IsOptional,
} from "class-validator";

export class AcceptContactRequestDto {
  @IsOptional()
  @IsBoolean()
  useFreeTrial?: boolean;
}