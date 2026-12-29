import { AndroidPushController } from "../notifications/android-push.controller";
import { AndroidPushWorker } from "../notifications/android-push.worker";
import { ProviderNotificationsController } from "./provider-notifications.controller";
import { Module } from "@nestjs/common";
import { ProvidersController } from "./providers.controller";
import { ProvidersService } from "./providers.service";

@Module({
  controllers: [ProvidersController, ProviderNotificationsController, AndroidPushController],
  providers: [ProvidersService, AndroidPushWorker],
})
export class ProvidersModule {}