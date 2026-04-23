import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthUser } from '../auth/auth-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateFriendRequestDto } from './dto/create-friend-request.dto';
import { FriendsService } from './friends.service';

@Controller('friends')
@UseGuards(JwtAuthGuard)
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @Get()
  listFriends(@AuthUser() user: { id: string }) {
    return this.friendsService.listFriends(user.id);
  }

  @Get('requests')
  listRequests(@AuthUser() user: { id: string }) {
    return this.friendsService.listRequests(user.id);
  }

  @Post('requests')
  sendRequest(
    @AuthUser() user: { id: string },
    @Body() dto: CreateFriendRequestDto,
  ) {
    return this.friendsService.sendRequest(user.id, dto.targetUserId);
  }

  @Post('requests/:requestId/accept')
  accept(
    @AuthUser() user: { id: string },
    @Param('requestId') requestId: string,
  ) {
    return this.friendsService.acceptRequest(user.id, requestId);
  }

  @Post('requests/:requestId/reject')
  reject(
    @AuthUser() user: { id: string },
    @Param('requestId') requestId: string,
  ) {
    return this.friendsService.rejectRequest(user.id, requestId);
  }
}
