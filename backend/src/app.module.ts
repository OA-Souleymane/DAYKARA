import { Module } from "@nestjs/common";

import { AdminModule } from "./admin/admin.module";
import { AuthModule } from "./auth/auth.module";
import { MissionsModule } from "./missions/missions.module";
import { PrismaModule } from "./prisma/prisma.module";
import { ProvidersModule } from "./providers/providers.module";
import { SearchModule } from "./search/search.module";
import { UsersModule } from "./users/users.module";
import { ContactRequestsModule } from "./contact-requests/contact-requests.module";
import { ShopsModule } from "./shops/shops.module";
import { PlatformSettingsModule } from "./platform-settings/platform-settings.module";
import { WalletModule } from "./wallet/wallet.module";
import { LegalDocumentsModule } from "./legal-documents/legal-documents.module";
import { AdminSecurityModule } from "./admin-security/admin-security.module";

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    AdminSecurityModule,
    UsersModule,
    ProvidersModule,
    MissionsModule,
    SearchModule,
    AdminModule,
    ContactRequestsModule,
    ShopsModule,
    PlatformSettingsModule,
    WalletModule,
    LegalDocumentsModule,
  ],
})
export class AppModule {}