import { WorkEmailWorker } from "./work-email.worker";
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { MailService } from './mail.service';
import { MailController } from './mail.controller';
@Module({imports:[PrismaModule],providers:[MailService,WorkEmailWorker],controllers:[MailController],exports:[MailService]})
export class MailModule {}
