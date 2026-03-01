import {
  Body,
  Controller,
  Delete,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ChannelsService } from './channels.service';
import { UpdateChannelDto } from './dto/update-channel.dto';

@Controller('channels')
@UseGuards(JwtAuthGuard)
export class ChannelsController {
  constructor(private readonly channelsService: ChannelsService) {}

  @Patch(':id')
  update(
    @Param('id') channelId: string,
    @AuthUser() user: { id: string },
    @Body() dto: UpdateChannelDto,
  ) {
    return this.channelsService.update(channelId, user.id, {
      name: dto.name,
      type: dto.type,
    });
  }

  @Delete(':id')
  remove(
    @Param('id') channelId: string,
    @AuthUser() user: { id: string },
  ) {
    return this.channelsService.remove(channelId, user.id);
  }
}
