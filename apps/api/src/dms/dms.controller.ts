import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { AuthUser } from '../auth/auth-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateDmConversationDto } from './dto/create-dm-conversation.dto';
import { CreateDmMessageDto } from './dto/create-dm-message.dto';
import { ListDmMessagesDto } from './dto/list-dm-messages.dto';
import { DmsService } from './dms.service';

@Controller('dms')
@UseGuards(JwtAuthGuard)
export class DmsController {
  constructor(private readonly dmsService: DmsService) {}

  @Get()
  listConversations(@AuthUser() user: { id: string }) {
    return this.dmsService.listConversations(user.id);
  }

  @Post('conversations')
  getOrCreate(
    @AuthUser() user: { id: string },
    @Body() dto: CreateDmConversationDto,
  ) {
    return this.dmsService.getOrCreateConversation(user.id, dto.userId);
  }

  @Get(':conversationId/messages')
  listMessages(
    @Param('conversationId') conversationId: string,
    @AuthUser() user: { id: string },
    @Query() query: ListDmMessagesDto,
  ) {
    return this.dmsService.listMessages(conversationId, user.id, {
      limit: query.limit,
      cursor: query.cursor,
    });
  }

  @Post(':conversationId/messages')
  createMessage(
    @Param('conversationId') conversationId: string,
    @AuthUser() user: { id: string },
    @Body() dto: CreateDmMessageDto,
  ) {
    return this.dmsService.createMessage(conversationId, user.id, dto.content);
  }
}
