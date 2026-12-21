import { PartialType } from '@nestjs/mapped-types';

import {
  CreateShopPromotionDto,
} from './create-shop-promotion.dto';

export class UpdateShopPromotionDto extends PartialType(
  CreateShopPromotionDto,
) {}