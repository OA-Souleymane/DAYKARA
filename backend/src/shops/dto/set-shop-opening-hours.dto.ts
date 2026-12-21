
import {
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  ArrayUnique,
  ValidateNested,
} from 'class-validator';

import { Type } from 'class-transformer';

import {
  ShopOpeningHourDto,
} from './shop-opening-hour.dto';

export class SetShopOpeningHoursDto {
  @IsArray()

  @ArrayMinSize(7, {
    message:
      'Les horaires des sept jours doivent être renseignés.',
  })

  @ArrayMaxSize(7, {
    message:
      'La semaine doit contenir exactement sept jours.',
  })

  @ArrayUnique(
    (hour: ShopOpeningHourDto) =>
      hour?.dayOfWeek,
    {
      message:
        'Un jour ne peut pas être renseigné plusieurs fois.',
    },
  )

  @ValidateNested({ each: true })
  @Type(() => ShopOpeningHourDto)

  hours!: ShopOpeningHourDto[];
}
