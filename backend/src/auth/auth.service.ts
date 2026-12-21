import { MailService } from '../mail/mail.service';
// backend/src/auth/auth.service.ts

import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
  ForbiddenException,
  Injectable,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { UserRole, Prisma, LegalDocumentType } from "@prisma/client";
import { randomInt } from "node:crypto";
import * as bcrypt from "bcryptjs";

import { PrismaService } from "../prisma/prisma.service";

import { LoginDto } from "./dto/login.dto";
import { FirstAdminDto } from "./dto/first-admin.dto";
import { RegisterDto } from "./dto/register.dto";
import { ResendOtpDto } from "./dto/resend-otp.dto";
import { VerifyOtpDto } from "./dto/verify-otp.dto";
import { ResendLoginOtpDto, VerifyLoginOtpDto } from "./dto/admin-login-otp.dto";
import {
  ADMIN_OTP_MAX_ATTEMPTS, ADMIN_OTP_MAX_RESENDS, ADMIN_OTP_RESEND_DELAY,
  adminCodeHash, adminOtpExpires, encodeAdminOtpState, newAdminChallenge,
  newAdminOtpCode, readAdminOtpState, sameHash, validAdminChallenge,
  type AdminOtpState,
} from "./admin-login-otp";

type AdminOtpAccount = {
  id: string;
  email: string;
  password: string;
  emailOtp: string | null;
  emailOtpExpires: Date | null;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mail: MailService,
  ) {}

  /*
   * ============================================================
   * INITIALISATION DU PREMIER ADMINISTRATEUR
   * ============================================================
   */

  async getAdminSetupStatus() {
    const adminCount =
      await this.prisma.user.count({
        where: {
          role: UserRole.ADMIN,
        },
      });

    return {
      setupRequired: adminCount === 0,
    };
  }

  async createFirstAdmin(
    dto: FirstAdminDto,
  ) {
    void dto;
    throw new ForbiddenException("Initialisation publique desactivee.");
  }

  /*
   * ============================================================
   * OTP
   * ============================================================
   */

  private generateOtp(): string {
    return randomInt(100000, 1000000).toString();
  }

  private getOtpExpirationDate(): Date {
    const date = new Date();

    date.setMinutes(
      date.getMinutes() + 10,
    );

    return date;
  }

  /*
   * OTP ADMINISTRATEUR
   *
   * Utilise les colonnes emailOtp/emailOtpExpires existantes, sans migration.
   * Pour ADMIN, emailOtp contient un état versionné, pas le code brut.
   * Pour CLIENT/PROVIDER, le fonctionnement existant reste inchangé.
   */

  private adminOtpWhere(user: AdminOtpAccount): Prisma.UserWhereInput {
    return {
      id: user.id,
      role: UserRole.ADMIN,
      adminEnabled: true,
      isEmailVerified: true,
      password: user.password,
      emailOtp: user.emailOtp,
    };
  }

  private requireAdminChallenge(user: AdminOtpAccount, token?: string): { state: AdminOtpState; token: string } {
    const state = readAdminOtpState(user.emailOtp);
    if (!state || !token || !validAdminChallenge(state, token, user.id, user.password)) {
      throw new ForbiddenException("Votre vérification a expiré. Recommencez la connexion avec votre mot de passe.");
    }
    return { state, token };
  }

  private checkAdminOtpDelay(state: AdminOtpState) {
    const seconds = Math.ceil((state.resendAfter - Date.now()) / 1000);
    if (seconds > 0) {
      throw new HttpException(
        `Patientez encore ${seconds} seconde${seconds > 1 ? "s" : ""} avant de demander un code.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async beginAdminLogin(user: AdminOtpAccount) {
    const previous = readAdminOtpState(user.emailOtp);
    if (previous && previous.challengeExpiresAt > Date.now()) this.checkAdminOtpDelay(previous);
    const otp = this.generateOtp();
    const { state, token } = newAdminChallenge(user.id, user.password, otp);
    const encoded = encodeAdminOtpState(state);
    const result = await this.prisma.user.updateMany({
      where: this.adminOtpWhere(user),
      data: { emailOtp: encoded, emailOtpExpires: adminOtpExpires(state) },
    });
    if (result.count !== 1) throw new ConflictException("La connexion a changé. Veuillez recommencer.");
    try {
      await this.mail.send(user.email, "LOGIN_OTP", otp);
    } catch (error) {
      // Ne pas conserver un défi qui n'a pas été remis au navigateur.
      await this.prisma.user.updateMany({
        where: { ...this.adminOtpWhere(user), emailOtp: encoded },
        data: { emailOtp: null, emailOtpExpires: null },
      }).catch(() => {});
      throw error;
    }
    return {
      message: "Code OTP envoyé. Veuillez confirmer votre connexion.",
      requiresOtp: true,
      email: user.email,
      challengeToken: token,
    };
  }

  private async resendAdminLoginOtp(user: AdminOtpAccount, challengeToken?: string) {
    const { state, token } = this.requireAdminChallenge(user, challengeToken);
    if (state.resends >= ADMIN_OTP_MAX_RESENDS) {
      throw new ForbiddenException("Nombre maximal de renvois atteint. Recommencez la connexion.");
    }
    this.checkAdminOtpDelay(state);
    const otp = newAdminOtpCode(state, token);
    const next: AdminOtpState = {
      ...state,
      codeHash: adminCodeHash(token, otp),
      resends: state.resends + 1,
      resendAfter: Date.now() + ADMIN_OTP_RESEND_DELAY,
    };
    const encoded = encodeAdminOtpState(next);
    const result = await this.prisma.user.updateMany({
      where: this.adminOtpWhere(user),
      data: { emailOtp: encoded, emailOtpExpires: adminOtpExpires(next) },
    });
    if (result.count !== 1) throw new ConflictException("Le code a changé. Patientez puis réessayez.");
    try {
      await this.mail.send(user.email, "LOGIN_OTP", otp);
    } catch (error) {
      // Restaurer l'état précédent seulement s'il n'a pas changé entre-temps.
      await this.prisma.user.updateMany({
        where: { ...this.adminOtpWhere(user), emailOtp: encoded },
        data: { emailOtp: user.emailOtp, emailOtpExpires: user.emailOtpExpires },
      }).catch(() => {});
      throw error;
    }
    return { message: "Nouveau code OTP de connexion envoyé." };
  }

  private async consumeAdminLoginOtp(user: AdminOtpAccount, dto: VerifyLoginOtpDto) {
    const { state, token } = this.requireAdminChallenge(user, dto.challengeToken);
    const now = new Date();
    if (!user.emailOtpExpires || user.emailOtpExpires <= now) {
      throw new BadRequestException("Code OTP expiré. Demandez un nouveau code.");
    }
    const otp = dto.otp.trim();
    if (!/^\d{6}$/.test(otp) || !sameHash(state.codeHash, adminCodeHash(token, otp))) {
      const next: AdminOtpState = { ...state, attempts: state.attempts + 1 };
      const locked = next.attempts >= ADMIN_OTP_MAX_ATTEMPTS;
      const result = await this.prisma.user.updateMany({
        where: this.adminOtpWhere(user),
        data: {
          emailOtp: encodeAdminOtpState(next),
          emailOtpExpires: locked ? null : user.emailOtpExpires,
        },
      });
      if (result.count !== 1) throw new ConflictException("Le code a changé. Réessayez.");
      if (locked) throw new ForbiddenException("Trop de tentatives. Recommencez la connexion avec votre mot de passe.");
      throw new BadRequestException("Code OTP invalide.");
    }
    const consumed = await this.prisma.user.updateMany({
      where: { ...this.adminOtpWhere(user), emailOtpExpires: { gt: new Date() } },
      data: { emailOtp: null, emailOtpExpires: null },
    });
    if (consumed.count !== 1) throw new UnauthorizedException("Code OTP invalide ou déjà utilisé.");
  }

  /*
   * ============================================================
   * JWT
   * ============================================================
   */

  private async createAccessToken(
    user: {
      id: string;
      email: string;
      role: string;
    },
  ): Promise<string> {
    if (user.role !== UserRole.ADMIN) return this.jwtService.signAsync({sub: user.id, email: user.email, role: user.role});
    return this.prisma.$transaction(async tx => {
      const account = await tx.user.findUnique({where: {id: user.id}});
      const memberships = await tx.adminUserRole.findMany({where: {userId: user.id, role: {isActive: true}}, include: {role: true}});
      const roles = memberships.map(m => m.role.code);
      const membership = roles.includes("SUPER_ADMIN") || (process.env.DAYKARA_ENABLE_SECONDARY_ADMINS === "true" && roles.length > 0);
      if (!account?.adminEnabled || account.role !== UserRole.ADMIN || !membership) throw new ForbiddenException("Acces administratif non active.");
      const session = await tx.adminSession.create({data: {userId: user.id, expiresAt: new Date(Date.now() + 7 * 86400000)}});
      const token = await this.jwtService.signAsync({sub: user.id, email: user.email, role: user.role, sid: session.id});
      await tx.adminAuditLog.create({data: {actorId: user.id, actorName: account.fullName, actorRoles: roles, action: "ADMIN_LOGIN", outcome: "SUCCESS", targetType: "AdminSession", targetId: session.id}});
      return token;
    });
  }

  /*
   * ============================================================
   * FORMAT UTILISATEUR
   * ============================================================
   */

  private requiredLegalTypes(role: string): LegalDocumentType[] {
    return Object.values(LegalDocumentType).filter(type =>
      role === UserRole.PROVIDER || type !== LegalDocumentType.SAFETY_CHARTER);
  }

  private async legalStatus(userId: string, role: string) {
    if (role === UserRole.ADMIN) return { ready: true, required: false };
    const types = this.requiredLegalTypes(role);
    const publications = await this.prisma.legalPublication.findMany({ where: { type: { in: types } }, select: { documentId: true, type: true } });
    const accepted = await this.prisma.legalAcceptance.findMany({ where: { userId }, select: { documentId: true } });
    const ids = new Set(accepted.map(a => a.documentId));
    const ready = publications.length === types.length && new Set(publications.map(p => p.type)).size === types.length;
    return { ready, required: !ready || publications.some(p => !ids.has(p.documentId)) };
  }

  private formatUser(user: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    role: any;
    isEmailVerified: boolean;
  }) {
    return {
      id: user.id,
      fullName:
        user.fullName,
      email:
        user.email,
      phone:
        user.phone,
      role:
        user.role,
      isEmailVerified:
        user.isEmailVerified,
    };
  }

  /*
   * ============================================================
   * REGISTER
   * ============================================================
   *
   * Etape 1 :
   *
   * CrÃ©ation utilisateur
   * +
   * gÃ©nÃ©ration OTP.
   *
   * Aucun JWT pour le moment.
   */

  async register(
    dto: RegisterDto,
  ) {
    const email =
      dto.email
        .trim()
        .toLowerCase();

    const existingUser =
      await this.prisma.user.findUnique({
        where: {
          email,
        },
      });

    if (existingUser) {
      throw new BadRequestException(
        "Cet email est dÃ©jÃ  utilisÃ©.",
      );
    }

    /*
     * VÃ©rification tÃ©lÃ©phone.
     *
     * Ton modÃ¨le Prisma a :
     *
     * phone String? @unique
     */
    if (dto.phone?.trim()) {
      const existingPhone =
        await this.prisma.user.findUnique({
          where: {
            phone:
              dto.phone.trim(),
          },
        });

      if (existingPhone) {
        throw new BadRequestException(
          "Ce numÃ©ro de tÃ©lÃ©phone est dÃ©jÃ  utilisÃ©.",
        );
      }
    }

    const hashedPassword =
      await bcrypt.hash(
        dto.password,
        10,
      );

    const otp =
      this.generateOtp();

    if (![UserRole.CLIENT, UserRole.PROVIDER].some(role => role === dto.role)) {
      throw new BadRequestException("Rôle non autorisé.");
    }
    const types = this.requiredLegalTypes(dto.role);
    if (!Array.isArray(dto.documentIds) || dto.documentIds.length !== types.length ||
        new Set(dto.documentIds).size !== types.length) {
      throw new BadRequestException("Tous les documents juridiques obligatoires doivent être validés.");
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const publications = await tx.legalPublication.findMany({
        where: { type: { in: types } },
        select: { documentId: true, type: true },
      });
      if (publications.length !== types.length || new Set(publications.map(p => p.type)).size !== types.length) {
        throw new ServiceUnavailableException("Les documents juridiques ne sont pas encore disponibles.");
      }
      const accepted = new Set(dto.documentIds);
      if (publications.some(p => !accepted.has(p.documentId))) {
        throw new ConflictException("Les documents juridiques ont changé. Veuillez les consulter à nouveau.");
      }
          const user = await tx.user.create({
        data: {
          fullName:
            dto.fullName.trim(),

          email,

          phone:
            dto.phone.trim(),

          password:
            hashedPassword,

          role:
            dto.role,

          isEmailVerified:
            false,

          emailOtp:
            otp,

          emailOtpExpires:
            this.getOtpExpirationDate(),
        },

        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          isEmailVerified: true,
          createdAt: true,
        },
      });
      await tx.legalAcceptance.createMany({
        data: publications.map(p => ({ userId: user.id, documentId: p.documentId })),
      });
      return user;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2034") throw new ConflictException("Veuillez actualiser les documents et réessayer.");
        if (error.code === "P2002") throw new ConflictException("Cet email ou téléphone est déjà utilisé.");
      }
      throw error;
    });

    /*
     * TEMPORAIRE :
     * uniquement pour les tests.
     *
     * A supprimer quand l'envoi SMS/email
     * rÃ©el sera branchÃ©.
     */
    await this.mail.send(email, 'REGISTER_OTP', otp);

    return {
      message:
        "Compte crÃ©Ã©. VÃ©rifiez votre email avec le code OTP.",

      user,
    };
  }

  /*
   * ============================================================
   * VERIFICATION OTP INSCRIPTION
   * ============================================================
   *
   * IMPORTANT :
   *
   * AprÃ¨s OTP correct :
   *
   * - email vÃ©rifiÃ©
   * - OTP supprimÃ©
   * - JWT crÃ©Ã©
   * - user renvoyÃ©
   *
   * => connexion automatique mobile.
   */

  async verifyEmailOtp(
    dto: VerifyOtpDto,
  ) {
    const email =
      dto.email
        .trim()
        .toLowerCase();

    const user =
      await this.prisma.user.findUnique({
        where: {
          email,
        },
      });

    if (!user) {
      throw new BadRequestException(
        "Utilisateur introuvable.",
      );
    }

    if (user.role === UserRole.ADMIN) {
      throw new ForbiddenException("Utilisez la connexion administrateur.");
    }

    if (
      user.isEmailVerified
    ) {
      throw new BadRequestException(
        "Cet email est dÃ©jÃ  vÃ©rifiÃ©. Connectez-vous normalement.",
      );
    }

    if (
      !user.emailOtp ||
      user.emailOtp !==
        dto.otp.trim()
    ) {
      throw new BadRequestException(
        "Code OTP invalide.",
      );
    }

    if (
      !user.emailOtpExpires ||
      user.emailOtpExpires <
        new Date()
    ) {
      throw new BadRequestException(
        "Code OTP expirÃ©. Demandez un nouveau code.",
      );
    }

    const verifiedUser =
      await this.prisma.user.update({
        where: {
          id: user.id,
        },

        data: {
          isEmailVerified:
            true,

          emailOtp: null,

          emailOtpExpires:
            null,
        },

        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          isEmailVerified:
            true,
        },
      });

    const accessToken =
      await this.createAccessToken(
        verifiedUser,
      );

    return {
      message:
        "Email vÃ©rifiÃ© avec succÃ¨s.",

      accessToken,
      legalStatus: await this.legalStatus(verifiedUser.id, verifiedUser.role),

      user:
        this.formatUser(
          verifiedUser,
        ),
    };
  }

  /*
   * ============================================================
   * RENVOYER OTP INSCRIPTION
   * ============================================================
   */

  async resendEmailOtp(
    dto: ResendOtpDto,
  ) {
    const email =
      dto.email
        .trim()
        .toLowerCase();

    const user =
      await this.prisma.user.findUnique({
        where: {
          email,
        },
      });

    if (!user) {
      throw new BadRequestException(
        "Utilisateur introuvable.",
      );
    }

    if (user.role === UserRole.ADMIN) {
      throw new ForbiddenException("Utilisez la connexion administrateur.");
    }

    if (
      user.isEmailVerified
    ) {
      throw new BadRequestException(
        "Email dÃ©jÃ  vÃ©rifiÃ©.",
      );
    }

    const otp =
      this.generateOtp();

    await this.prisma.user.update({
      where: {
        id: user.id,
      },

      data: {
        emailOtp:
          otp,

        emailOtpExpires:
          this.getOtpExpirationDate(),
      },
    });

    await this.mail.send(email, 'REGISTER_OTP', otp);

    return {
      message:
        "Nouveau code OTP envoyÃ©.",
    };
  }

  /*
   * ============================================================
   * LOGIN
   * ============================================================
   *
   * Etape 1 :
   *
   * email + password.
   *
   * Si correct :
   * gÃ©nÃ©ration OTP.
   *
   * Toujours aucun JWT.
   */

  async login(
    dto: LoginDto,
  ) {
    const email =
      dto.email
        .trim()
        .toLowerCase();

    const user =
      await this.prisma.user.findUnique({
        where: {
          email,
        },
      });

    if (!user) {
      throw new UnauthorizedException(
        "Email ou mot de passe incorrect.",
      );
    }
    if (user.role === UserRole.ADMIN && !user.adminEnabled) throw new UnauthorizedException("Compte administratif desactive.");


    const passwordValid =
      await bcrypt.compare(
        dto.password,
        user.password,
      );

    if (!passwordValid) {
      throw new UnauthorizedException(
        "Email ou mot de passe incorrect.",
      );
    }

    /*
     * Quelqu'un qui n'a jamais terminÃ©
     * son inscription ne peut pas utiliser
     * le flux LOGIN OTP.
     *
     * Il doit terminer la vÃ©rification
     * de l'inscription.
     */
    if (
      !user.isEmailVerified
    ) {
      throw new UnauthorizedException(
        "Votre compte nâ€™est pas encore vÃ©rifiÃ©. Terminez dâ€™abord la vÃ©rification de votre inscription.",
      );
    }

    if (user.role === UserRole.ADMIN) {
      return this.beginAdminLogin(user);
    }

    const otp =
      this.generateOtp();

    await this.prisma.user.update({
      where: {
        id: user.id,
      },

      data: {
        emailOtp:
          otp,

        emailOtpExpires:
          this.getOtpExpirationDate(),
      },
    });

    await this.mail.send(email, 'LOGIN_OTP', otp);

    return {
      message:
        "Code OTP envoyÃ©. Veuillez confirmer votre connexion.",

      requiresOtp: true,

      email:
        user.email,
    };
  }

  /*
   * ============================================================
   * VERIFICATION OTP LOGIN
   * ============================================================
   *
   * Etape 2 :
   *
   * OTP correct
   * =>
   * JWT + user.
   */

  async verifyLoginOtp(
    dto: VerifyLoginOtpDto,
  ) {
    const email =
      dto.email
        .trim()
        .toLowerCase();

    const user =
      await this.prisma.user.findUnique({
        where: {
          email,
        },
      });

    if (!user) {
      throw new BadRequestException(
        "Utilisateur introuvable.",
      );
    }
    if (user.role === UserRole.ADMIN && !user.adminEnabled) throw new UnauthorizedException("Compte administratif desactive.");


    if (
      !user.isEmailVerified
    ) {
      throw new UnauthorizedException(
        "Votre compte nâ€™est pas encore vÃ©rifiÃ©.",
      );
    }

    if (user.role === UserRole.ADMIN) {
      await this.consumeAdminLoginOtp(user, dto);
    } else {
      if (
        !user.emailOtp ||
        user.emailOtp !==
          dto.otp.trim()
      ) {
        throw new BadRequestException(
          "Code OTP invalide.",
        );
      }

      if (
        !user.emailOtpExpires ||
        user.emailOtpExpires <
          new Date()
      ) {
        throw new BadRequestException(
          "Code OTP expirÃ©. Demandez un nouveau code.",
        );
      }

      const consumed = await this.prisma.user.updateMany({where: {id: user.id, emailOtp: dto.otp.trim(), emailOtpExpires: {gt: new Date()}, isEmailVerified: true}, data: {emailOtp: null, emailOtpExpires: null}});
      if (consumed.count !== 1) throw new UnauthorizedException("Code OTP invalide ou deja utilise.");
    }
    const authenticatedUser = user;

    const accessToken =
      await this.createAccessToken(
        authenticatedUser,
      );

    return {
      message:
        "Connexion validÃ©e.",

      accessToken,
      legalStatus: await this.legalStatus(authenticatedUser.id, authenticatedUser.role),

      user:
        this.formatUser(
          authenticatedUser,
        ),
    };
  }

  /*
   * ============================================================
   * RENVOYER OTP LOGIN
   * ============================================================
   */

  async resendLoginOtp(
    dto: ResendLoginOtpDto,
  ) {
    const email =
      dto.email
        .trim()
        .toLowerCase();

    const user =
      await this.prisma.user.findUnique({
        where: {
          email,
        },
      });

    if (!user) {
      throw new BadRequestException(
        "Utilisateur introuvable.",
      );
    }
    if (user.role === UserRole.ADMIN && !user.adminEnabled) throw new UnauthorizedException("Compte administratif desactive.");


    if (
      !user.isEmailVerified
    ) {
      throw new BadRequestException(
        "Votre compte nâ€™est pas encore vÃ©rifiÃ©.",
      );
    }

    if (user.role === UserRole.ADMIN) {
      return this.resendAdminLoginOtp(user, dto.challengeToken);
    }

    const otp =
      this.generateOtp();

    await this.prisma.user.update({
      where: {
        id: user.id,
      },

      data: {
        emailOtp:
          otp,

        emailOtpExpires:
          this.getOtpExpirationDate(),
      },
    });

    await this.mail.send(email, 'LOGIN_OTP', otp);

    return {
      message:
        "Nouveau code OTP de connexion envoyÃ©.",
    };
  }

  /*
   * ============================================================
   * UTILISATEUR COURANT
   * ============================================================
   */

  async me(
    userId: string,
  ) {
    const user =
      await this.prisma.user.findUnique({
        where: {
          id: userId,
        },

        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          isEmailVerified:
            true,
          createdAt: true,
        },
      });

    if (!user) {
      throw new UnauthorizedException(
        "Utilisateur introuvable.",
      );
    }

    const memberships = user.role === 'ADMIN' ? await this.prisma.adminUserRole.findMany({where:{userId:user.id,role:{isActive:true}},include:{role:{include:{permissions:{include:{permission:true}}}}}}) : [];
    const superAdmin = memberships.some(m=>m.role.code==='SUPER_ADMIN');
    const restricted = ['admins.create','admins.read','providers.hide','providers.unhide','legacy.gems'];
    const permissions = [...new Set(memberships.flatMap(m=>m.role.permissions.map(p=>p.permission.code)))].filter(c=>superAdmin||!restricted.includes(c));
    return { ...user, legalStatus: await this.legalStatus(user.id, user.role), ...(user.role==='ADMIN'?{adminAccess:{superAdmin,permissions}}:{}) };
  }
}
