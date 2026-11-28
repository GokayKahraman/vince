import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async search(currentUserId: string, q?: string) {
    const query = q?.trim();
    if (!query) return [];

    return this.prisma.user.findMany({
      where: {
        id: { not: currentUserId },
        // Email only matches exactly, so other users' addresses can't be
        // discovered by substring search, and it is never returned.
        OR: [
          { username: { contains: query, mode: 'insensitive' } },
          { email: { equals: query, mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
      },
      take: 20,
      orderBy: { username: 'asc' },
    });
  }
}
