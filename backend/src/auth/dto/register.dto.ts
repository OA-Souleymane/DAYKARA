import {
  ArrayUnique,
  ArrayMinSize,
  ArrayMaxSize,
  IsArray,
  IsUUID,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";
import { UserRole } from "@prisma/client";

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(120)
  fullName!: string;

  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(30)
  phone!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8, {
    message:
      "Le mot de passe doit contenir au moins 8 caractères.",
  })
  @MaxLength(100, {
    message:
      "Le mot de passe ne doit pas dépasser 100 caractères.",
  })
  password!: string;

  @IsIn([UserRole.CLIENT, UserRole.PROVIDER], {
    message: "Le rôle doit être CLIENT ou PROVIDER.",
  })
  role!: UserRole;

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsUUID("4", { each: true })
  documentIds!: string[];
}