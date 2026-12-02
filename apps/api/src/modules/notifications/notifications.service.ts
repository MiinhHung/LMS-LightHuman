import { Injectable } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(params: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    linkUrl?: string;
  }) {
    return this.prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        linkUrl: params.linkUrl ?? null,
      },
    });
  }

  async createMany(
    items: Array<{
      userId: string;
      type: NotificationType;
      title: string;
      message: string;
      linkUrl?: string;
    }>,
  ) {
    if (items.length === 0) return;
    await this.prisma.notification.createMany({
      data: items.map((i) => ({
        userId: i.userId,
        type: i.type,
        title: i.title,
        message: i.message,
        linkUrl: i.linkUrl ?? null,
      })),
    });
  }

  async findForUser(userId: string, unreadOnly?: boolean) {
    const where = {
      userId,
      ...(unreadOnly ? { isRead: false } : {}),
    };
    const [items, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);
    return { items, unreadCount };
  }

  async markRead(id: string, userId: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true, readAt: new Date() },
    });
    return { success: true };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { success: true };
  }
}
