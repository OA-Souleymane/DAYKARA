import { ProviderNotificationsController } from "./provider-notifications.controller";
import { Module } from "@nestjs/common";
import { ProvidersController } from "./providers.controller";
import { ProvidersService } from "./providers.service";

@Module({
  controllers: [ProvidersController, ProviderNotificationsController],
  providers: [ProvidersService],
})
export class ProvidersModule {}