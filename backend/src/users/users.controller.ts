import {
  Body,
  Controller,
  Patch,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

import { ChangePasswordDto } from "./dto/change-password.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UsersService } from "./users.service";

type AuthenticatedRequest = {
  user: {
    id: string;
    email: string;
    role: string;
  };
};

@Controller("users")
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
  ) {}

  /**
   * Modifier les informations personnelles
   *
   * PATCH /users/me
   */
  @Patch("me")
  @UseGuards(AuthGuard("jwt"))
  updateMe(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateMe(
      request.user.id,
      dto,
    );
  }

  /**
   * Modifier le mot de passe
   *
   * PATCH /users/me/password
   */
  @Patch("me/password")
  @UseGuards(AuthGuard("jwt"))
  changePassword(
    @Req() request: AuthenticatedRequest,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.usersService.changePassword(
      request.user.id,
      dto,
    );
  }
}