import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class FirstAdminDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(120)
  fullName!: string;

  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(30)
  phone?: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8, {
    message: "Le mot de passe doit contenir au moins 8 caractÃ¨res.",
  })
  @MaxLength(100, {
    message: "Le mot de passe ne doit pas dÃ©passer 100 caractÃ¨res.",
  })
  password!: string;
}
