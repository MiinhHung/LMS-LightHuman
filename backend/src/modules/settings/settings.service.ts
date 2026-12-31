import { Injectable } from '@nestjs/common';
import { DEFAULT_SYSTEM_SETTINGS } from './settings.constants';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Every setting the system reads (DEFAULT_SYSTEM_SETTINGS), with the stored value when
   * one exists and the default otherwise, so the admin screen always shows the full list.
   */
  async getAll() {
    const rows = await this.prisma.systemSetting.findMany({
      orderBy: { key: 'asc' },
    });
    const stored = new Map(rows.map((r) => [r.key, r]));
    return Object.entries(DEFAULT_SYSTEM_SETTINGS).map(
      ([key, defaultValue]) => {
        const row = stored.get(key);
        return {
          key,
          value: row?.value ?? defaultValue,
          defaultValue,
          description: row?.description ?? null,
          updatedAt: row?.updatedAt ?? null,
          isDefault: !row,
        };
      },
    );
  }

  isKnownKey(key: string): key is keyof typeof DEFAULT_SYSTEM_SETTINGS {
    return Object.prototype.hasOwnProperty.call(DEFAULT_SYSTEM_SETTINGS, key);
  }

  async getNumber(
    key: keyof typeof DEFAULT_SYSTEM_SETTINGS,
    fallback: number,
  ): Promise<number> {
    const row = await this.prisma.systemSetting.findUnique({ where: { key } });
    if (!row) return fallback;
    const parsed = Number(row.value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  async getBoolean(
    key: keyof typeof DEFAULT_SYSTEM_SETTINGS,
    fallback: boolean,
  ): Promise<boolean> {
    const row = await this.prisma.systemSetting.findUnique({ where: { key } });
    if (!row) return fallback;
    return row.value.toLowerCase() === 'true';
  }

  async upsertMany(
    items: Array<{ key: string; value: string; description?: string }>,
    actorId: string,
  ) {
    const ops = items.map((item) =>
      this.prisma.systemSetting.upsert({
        where: { key: item.key },
        update: {
          value: String(item.value),
          ...(item.description !== undefined
            ? { description: item.description }
            : {}),
          updatedById: actorId,
        },
        create: {
          key: item.key,
          value: String(item.value),
          description: item.description ?? null,
          updatedById: actorId,
        },
      }),
    );
    await this.prisma.$transaction(ops);
    return this.getAll();
  }
}
