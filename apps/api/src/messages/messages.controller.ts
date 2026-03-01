import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import { MessagesService } from './messages.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get('channels/:channelId/messages')
  findAll(
    @Param('channelId') channelId: string,
    @AuthUser() user: { id: string },
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ) {
    return this.messagesService.findAll(channelId, user.id, {
      limit: limit ? parseInt(limit, 10) : undefined,
      cursor,
    });
  }

  @Post('channels/:channelId/messages')
  create(
    @Param('channelId') channelId: string,
    @AuthUser() user: { id: string },
    @Body() dto: CreateMessageDto,
  ) {
    return this.messagesService.create(channelId, user.id, dto.content);
  }

  @Patch('messages/:id')
  update(
    @Param('id') messageId: string,
    @AuthUser() user: { id: string },
    @Body() dto: UpdateMessageDto,
  ) {
    return this.messagesService.update(messageId, user.id, dto.content);
  }

  @Delete('messages/:id')
  remove(
    @Param('id') messageId: string,
    @AuthUser() user: { id: string },
  ) {
    return this.messagesService.remove(messageId, user.id);
  }
}
