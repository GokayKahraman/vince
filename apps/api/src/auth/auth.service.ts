import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma.service.js';

export interface JwtPayload {
  sub: string;
  email: string;
}

export interface AuthResponse {
  access_token: string;
  user: { id: string; email: string; username: string; avatarUrl: string | null };
}

@Injectable()
export class AuthService {
  private readonly saltRounds = 10;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(
    email: string,
    username: string,
    password: string,
  ): Promise<AuthResponse> {
    // #region agent log
    try {
      const existing = await this.prisma.user.findUnique({ where: { email } });
      if (existing) {
        throw new ConflictException('Email already registered');
      }
      const byUsername = await this.prisma.user.findFirst({
        where: { username },
      });
      if (byUsername) {
        throw new ConflictException('Username already taken');
      }

      const passwordHash = await bcrypt.hash(password, this.saltRounds);
      const user = await this.prisma.user.create({
        data: {
          email,
          username,
          passwordHash,
        },
      });

      return this.buildResponse(user);
    } catch (err) {
      const e = err as Error & { code?: string };
      const isDbError =
        !(err instanceof ConflictException) &&
        (e?.message?.includes('User') ||
          e?.message?.includes('relation') ||
          e?.message?.includes('does not exist') ||
          (e as { code?: string })?.code === 'P2021');
      if (isDbError) {
        fetch('http://127.0.0.1:7468/ingest/03ef42e8-0084-497f-adf6-681c1c1c3adf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Debug-Session-Id': 'dcbd66' },
          body: JSON.stringify({
            sessionId: 'dcbd66',
            location: 'auth.service.ts:register',
            message: 'User table access error',
            data: { name: e?.name, message: e?.message, code: (e as { code?: string })?.code },
            timestamp: Date.now(),
            hypothesisId: 'H2_H3_H4',
          }),
        }).catch(() => {});
      }
      throw err;
    }
    // #endregion
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.buildResponse(user);
  }

  async validateBySub(sub: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: sub },
    });
    if (!user) return null;
    return this.toPublicUser(user);
  }

  private buildResponse(user: {
    id: string;
    email: string;
    username: string;
    avatarUrl: string | null;
  }): AuthResponse {
    const payload: JwtPayload = { sub: user.id, email: user.email };
    const access_token = this.jwtService.sign(payload);
    return {
      access_token,
      user: this.toPublicUser(user),
    };
  }

  private toPublicUser(user: {
    id: string;
    email: string;
    username: string;
    avatarUrl: string | null;
  }) {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      avatarUrl: user.avatarUrl,
    };
  }
}
