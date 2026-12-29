import { Controller, Get, Header, Patch, Param, ParseUUIDPipe, Req, UseGuards, NotFoundException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PrismaService } from '../prisma/prisma.service';
type Request = { user: { id: string } };
@Controller('notifications')
@UseGuards(AuthGuard('jwt'))
export class ProviderNotificationsController {
  constructor(private readonly prisma: PrismaService) {}
  @Get()
  @Header("Cache-Control", "no-store")
  async list(@Req() req: Request) {
    const where = { userId: req.user.id };
    const [notifications, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100, select: { id: true, type: true, title: true, message: true, data: true, readAt: true, createdAt: true } }),
      this.prisma.notification.count({ where: { ...where, readAt: null } }),
    ]);
    return { notifications, unreadCount };
  }
  @Patch('read-all')
  async readAll(@Req() req: Request) {
    const result = await this.prisma.notification.updateMany({ where: { userId: req.user.id, readAt: null }, data: { readAt: new Date() } });
    return { count: result.count };
  }
  @Patch(':id/read')
  async read(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    const where = { id, userId: req.user.id };
    await this.prisma.notification.updateMany({ where: { ...where, readAt: null }, data: { readAt: new Date() } });
    const notification = await this.prisma.notification.findFirst({ where, select: { id: true, readAt: true } });
    if (!notification) throw new NotFoundException('Notification introuvable.');
    return notification;
  }
}
