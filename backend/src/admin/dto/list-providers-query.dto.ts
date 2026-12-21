import { IsEnum, IsOptional } from "class-validator";
import { ProviderVerificationStatus } from "@prisma/client";

export class ListProvidersQueryDto {
  @IsOptional()
  @IsEnum(ProviderVerificationStatus, {
    message:
      "Le statut doit être PENDING, APPROVED ou REJECTED.",
  })
  status?: ProviderVerificationStatus;
}