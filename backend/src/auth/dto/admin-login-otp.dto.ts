import { IsOptional, IsString, Matches } from "class-validator";
import { ResendOtpDto } from "./resend-otp.dto";
import { VerifyOtpDto } from "./verify-otp.dto";

// Le jeton est obligatoire pour les administrateurs dans le service,
// mais reste optionnel pour les clients et prestataires existants.
export class ResendLoginOtpDto extends ResendOtpDto {
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  challengeToken?: string;
}

export class VerifyLoginOtpDto extends VerifyOtpDto {
  @IsOptional()
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  challengeToken?: string;
}
