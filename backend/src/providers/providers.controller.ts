import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

import { CreateProviderDto } from "./dto/create-provider.dto";
import { SearchProvidersDto } from "./dto/search-providers.dto";
import { UpdateProviderDto } from "./dto/update-provider.dto";
import { ProvidersService } from "./providers.service";

type AuthenticatedRequest = {
  user: {
    id: string;
    email: string;
    role: string;
  };
};

@Controller("providers")
export class ProvidersController {
  constructor(
    private readonly providersService: ProvidersService,
  ) {}

  /*
   * ============================================================
   * CREER PROFIL
   * ============================================================
   */

  @Post("profile")
  @UseGuards(AuthGuard("jwt"))
  createProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateProviderDto,
  ) {
    return this.providersService.createProfile(
      request.user.id,
      dto,
    );
  }

  /*
   * ============================================================
   * MON PROFIL
   * ============================================================
   *
   * Doit rester avant @Get(":id")
   */

  @Get("profile/me")
  @UseGuards(AuthGuard("jwt"))
  getMyProfile(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.providersService.getMyProfile(
      request.user.id,
    );
  }

  /*
   * ============================================================
   * MODIFIER MON PROFIL
   * ============================================================
   */

  @Patch("profile")
  @UseGuards(AuthGuard("jwt"))
  updateMyProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateProviderDto,
  ) {
    return this.providersService.updateMyProfile(
      request.user.id,
      dto,
    );
  }

  /*
   * ============================================================
   * RECHERCHE PUBLIQUE
   * ============================================================
   *
   * Cette route doit rester avant @Get(":id").
   */

  @Get("search")
  search(
    @Query() dto: SearchProvidersDto,
  ) {
    return this.providersService.search(
      dto,
    );
  }

  /*
   * ============================================================
   * LISTE PUBLIQUE
   * ============================================================
   */

  @Get()
  findAll() {
    return this.providersService.findAll();
  }

  /*
   * ============================================================
   * DETAIL PUBLIC
   * ============================================================
   */

  @Get(":id")
  findOne(
    @Param("id") id: string,
  ) {
    return this.providersService.findOne(
      id,
    );
  }
}