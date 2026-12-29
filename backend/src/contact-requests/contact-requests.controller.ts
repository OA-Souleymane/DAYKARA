import { LegalDocumentsGuard } from "../legal-documents/legal-documents.guard";
import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Header,
  Param,
  ParseBoolPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard } from "@nestjs/passport";

import { ContactRequestsService } from "./contact-requests.service";

import { CreateContactRequestDto } from "./dto/create-contact-request.dto";
import { CreateGuestContactRequestDto } from "./dto/create-guest-contact-request.dto";
import { AcceptContactRequestDto } from "./dto/accept-contact-request.dto";

import { RequestCancellationDto } from "../missions/dto/request-cancellation.dto";
import { ReviewCancellationDto } from "../missions/dto/review-cancellation.dto";

type AuthenticatedRequest = {
  user: {
    id: string;
    email: string;
    role: string;
  };
};

@Controller("contact-requests")
export class ContactRequestsController {
  constructor(
    private readonly contactRequestsService: ContactRequestsService,
  ) {}

  /*
   * ============================================================
   * CRÉER UNE DEMANDE — CLIENT CONNECTÉ
   * ============================================================
   */

  @Post()
  @UseGuards(AuthGuard("jwt"), LegalDocumentsGuard)
  create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateContactRequestDto,
  ) {
    return this.contactRequestsService.create({
      ...dto,
      clientId: request.user.id,
    });
  }

  /*
   * ============================================================
   * CRÉER UNE DEMANDE — CLIENT INVITÉ
   * ============================================================
   */

  @Post("guest")
  createGuest(
    @Body() dto: CreateGuestContactRequestDto,
  ) {
    return this.contactRequestsService.create({
      ...dto,
      clientId: null,
    });
  }

  /*
   * ============================================================
   * DEMANDES ENVOYÉES PAR LE CLIENT
   * ============================================================
   */

  @Get("my")
  @UseGuards(AuthGuard("jwt"))
  findMyRequests(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.contactRequestsService.findMyRequests(
      request.user.id,
    );
  }

  /*
   * ============================================================
   * DÉTAIL D'UNE DEMANDE ENVOYÉE
   * ============================================================
   */

  @Get("my/:id")
  @UseGuards(AuthGuard("jwt"))
  findMyRequestById(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.contactRequestsService.findMyRequestById(
      request.user.id,
      id,
    );
  }

  /*
   * ============================================================
   * DEMANDES REÇUES PAR LE PRESTATAIRE
   * ============================================================
   *
   * Les coordonnées du client restent masquées
   * tant que la demande n'est pas acceptée.
   */

  @Get("received")
  @Header("Cache-Control", "private, no-store")
  @UseGuards(AuthGuard("jwt"))
  findReceivedRequests(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.contactRequestsService.findReceivedRequests(
      request.user.id,
    );
  }

  /*
   * ============================================================
   * VÉRIFIER L'ÉLIGIBILITÉ
   * ============================================================
   *
   * Vérifie :
   *
   * - le budget proposé par le client ;
   * - la commission DAYKARA ;
   * - la disponibilité de l'essai gratuit ;
   * - le choix du prestataire ;
   * - le gain net ;
   * - le solde disponible ;
   * - l'absence d'une prestation en cours.
   *
   * Aucun prélèvement effectué.
   */

  @Get(":id/eligibility")
  @UseGuards(AuthGuard("jwt"))
  getEligibility(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,

    @Query(
      "useFreeTrial",
      new DefaultValuePipe(false),
      ParseBoolPipe,
    )
    useFreeTrial: boolean,
  ) {
    return this.contactRequestsService.getEligibility(
      request.user.id,
      id,
      useFreeTrial,
    );
  }

  /*
   * ============================================================
   * ACCEPTER UNE DEMANDE
   * ============================================================
   *
   * Le prestataire choisit d'utiliser ou non
   * son essai gratuit.
   *
   * L'essai gratuit est possible uniquement
   * si la commission ne dépasse pas le plafond
   * configuré dans l'administration.
   *
   * Aucune réduction partielle.
   *
   * Le backend vérifie à nouveau l'éligibilité
   * avant de réserver la commission.
   */

  @Patch(":id/accept")
  @Header("Cache-Control", "private, no-store")
  @UseGuards(AuthGuard("jwt"), LegalDocumentsGuard)
  accept(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: AcceptContactRequestDto,
  ) {
    return this.contactRequestsService.accept(
      request.user.id,
      id,
      dto?.useFreeTrial === true,
    );
  }

  /*
   * ============================================================
   * REFUSER UNE DEMANDE
   * ============================================================
   *
   * Possible uniquement avant acceptation.
   * Aucun prélèvement.
   */

  @Patch(":id/reject")
  @UseGuards(AuthGuard("jwt"))
  reject(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.contactRequestsService.reject(
      request.user.id,
      id,
    );
  }

  /*
   * ============================================================
   * TERMINER UNE PRESTATION
   * ============================================================
   *
   * - Débit de la commission réservée.
   * - Ou consommation de l'essai gratuit.
   * - Enregistrement de la transaction financière.
   * - Incrémentation des missions réalisées.
   * - Libération du prestataire.
   */

  @Patch(":id/complete")
  @Header("Cache-Control", "private, no-store")
  @UseGuards(AuthGuard("jwt"))
  complete(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.contactRequestsService.complete(
      request.user.id,
      id,
    );
  }

  /*
   * ============================================================
   * ANNULER UNE DEMANDE NON ACCEPTÉE
   * ============================================================
   *
   * Client propriétaire uniquement.
   */

  @Patch(":id/cancel")
  @UseGuards(AuthGuard("jwt"))
  cancel(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.contactRequestsService.cancel(
      request.user.id,
      id,
    );
  }

  /*
   * ============================================================
   * DEMANDER UNE ANNULATION
   * ============================================================
   *
   * Pour une prestation déjà acceptée.
   *
   * La commission reste réservée jusqu'à
   * la décision de l'administration.
   */

  @Patch(":id/request-cancellation")
  @UseGuards(AuthGuard("jwt"))
  requestCancellation(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: RequestCancellationDto,
  ) {
    return this.contactRequestsService.requestCancellation(
      request.user.id,
      id,
      dto,
    );
  }

  /*
   * ============================================================
   * APPROUVER UNE ANNULATION
   * ============================================================
   *
   * Administrateur uniquement.
   *
   * - Libération de la commission réservée.
   * - Aucun débit.
   * - Conservation de l'essai gratuit.
   * - Libération du prestataire.
   */

  @Patch(":id/approve-cancellation")
  @UseGuards(AuthGuard("jwt"))
  approveCancellation(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: ReviewCancellationDto,
  ) {
    return this.contactRequestsService.reviewCancellation(
      request.user.id,
      id,
      true,
      dto,
    );
  }

  /*
   * ============================================================
   * REFUSER UNE ANNULATION
   * ============================================================
   *
   * Administrateur uniquement.
   *
   * La prestation reste ACCEPTED.
   * La commission reste réservée.
   */

  @Patch(":id/reject-cancellation")
  @UseGuards(AuthGuard("jwt"))
  rejectCancellation(
    @Param("id") id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: ReviewCancellationDto,
  ) {
    return this.contactRequestsService.reviewCancellation(
      request.user.id,
      id,
      false,
      dto,
    );
  }
}