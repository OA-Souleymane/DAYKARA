import { IsArray, ArrayNotEmpty, ArrayMaxSize, ArrayUnique, IsEnum, IsString, IsOptional, Length, IsUUID } from 'class-validator';
import { LegalDocumentType } from '@prisma/client';
export class CreateLegalDocumentDto {
  @IsEnum(LegalDocumentType) type!: LegalDocumentType;
  @IsString() @Length(1, 50) version!: string;
  @IsString() @Length(1, 250) title!: string;
  @IsString() @Length(1, 200000) content!: string;
}
export class UpdateLegalDocumentDto {
  @IsOptional() @IsString() @Length(1, 250) title?: string;
  @IsOptional() @IsString() @Length(1, 200000) content?: string;
}
export class AcceptLegalDocumentsDto {
  @IsArray() @ArrayNotEmpty() @ArrayMaxSize(3) @ArrayUnique() @IsUUID('all', { each: true }) documentIds!: string[];
}
