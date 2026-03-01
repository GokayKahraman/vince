import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthUser } from '../auth/auth-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InvitesService } from './invites.service';

@Controller('invites')
export class InvitesController {
  constructor(private readonly invitesService: InvitesService) {}

  @Get(':code')
  getPreview(@Param('code') code: string) {
    return this.invitesService.findInviteByCode(code);
  }

  @Post(':code/join')
  @UseGuards(JwtAuthGuard)
  join(
    @Param('code') code: string,
    @AuthUser() user: { id: string },
  ) {
    return this.invitesService.joinByCode(code, user.id);
  }
}
