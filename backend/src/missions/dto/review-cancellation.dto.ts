import {
  IsString,
  MinLength,
  MaxLength,
} from 'class-validator';

export class ReviewCancellationDto {
  @IsString()
  @MinLength(5)
  @MaxLength(1000)
  note!: string;
}