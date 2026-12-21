// backend/src/auth/auth.controller.ts

import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

import { AuthService } from "./auth.service";
import { FirstAdminDto } from "./dto/first-admin.dto";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { ResendOtpDto } from "./dto/resend-otp.dto";
import { VerifyOtpDto } from "./dto/verify-otp.dto";
import { ResendLoginOtpDto, VerifyLoginOtpDto } from "./dto/admin-login-otp.dto";

type AuthenticatedRequest = {
  user: {
    id: string;
    email: string;
    role: string;
  };
};

@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  /*
   * =============================================
   * INITIALISATION DU PREMIER ADMINISTRATEUR
   * =============================================
   */

  @Get("admin/setup-status")
  getAdminSetupStatus() {
    return this.authService.getAdminSetupStatus();
  }

  @Post("admin/setup")
  createFirstAdmin(
    @Body() dto: FirstAdminDto,
  ) {
    return this.authService.createFirstAdmin(dto);
  }

  /*
   * =============================================
   * REGISTER
   * =============================================
   */

  @Post("register")
  register(
    @Body() dto: RegisterDto,
  ) {
    return this.authService.register(
      dto,
    );
  }

  /*
   * OTP INSCRIPTION
   *
   * AprÃ¨s validation :
   * renvoie JWT + user.
   */

  @Post("verify-email-otp")
  verifyEmailOtp(
    @Body() dto: VerifyOtpDto,
  ) {
    return this.authService.verifyEmailOtp(
      dto,
    );
  }

  @Post("resend-email-otp")
  resendEmailOtp(
    @Body() dto: ResendOtpDto,
  ) {
    return this.authService.resendEmailOtp(
      dto,
    );
  }

  /*
   * =============================================
   * LOGIN
   * =============================================
   */

  @Post("login")
  login(
    @Body() dto: LoginDto,
  ) {
    return this.authService.login(
      dto,
    );
  }

  /*
   * OTP LOGIN
   *
   * AprÃ¨s validation :
   * renvoie JWT + user.
   */

  @Post("verify-login-otp")
  verifyLoginOtp(
    @Body() dto: VerifyLoginOtpDto,
  ) {
    return this.authService.verifyLoginOtp(
      dto,
    );
  }

  @Post("resend-login-otp")
  resendLoginOtp(
    @Body() dto: ResendLoginOtpDto,
  ) {
    return this.authService.resendLoginOtp(
      dto,
    );
  }

  /*
   * =============================================
   * UTILISATEUR CONNECTE
   * =============================================
   */

  @Get("me")
  @UseGuards(
    AuthGuard("jwt"),
  )
  me(
    @Req()
    request: AuthenticatedRequest,
  ) {
    return this.authService.me(
      request.user.id,
    );
  }
}
