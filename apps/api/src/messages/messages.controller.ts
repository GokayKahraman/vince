import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { randomUUID } from 'crypto';
import { extname, join } from 'path';
import { AuthUser } from '../auth/auth-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';
import { MessagesService } from './messages.service';

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
const MAX_FILES = 10;
const ALLOWED_MIME_PATTERN =
  /^(image|video|audio)\/.+|application\/pdf|text\/plain$/;

const uploadsDir = join(__dirname, '..', '..', '..', 'uploads');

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
  @UseInterceptors(
    FilesInterceptor('files', MAX_FILES, {
      storage: diskStorage({
        destination: uploadsDir,
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname) || '';
          cb(null, `${randomUUID()}${ext}`);
        },
      }),
      limits: { fileSize: MAX_FILE_SIZE },
      fileFilter: (_req, file, cb) => {
        if (!ALLOWED_MIME_PATTERN.test(file.mimetype)) {
          return cb(
            new BadRequestException(
              `Unsupported file type: ${file.mimetype}`,
            ),
            false,
          );
        }
        cb(null, true);
      },
    }),
  )
  create(
    @Param('channelId') channelId: string,
    @AuthUser() user: { id: string },
    @Body() dto: CreateMessageDto,
    @UploadedFiles() files?: Express.Multer.File[],
  ) {
    const content = dto.content?.trim() ?? '';
    if (!content && (!files || files.length === 0)) {
      throw new BadRequestException(
        'Message must have content or at least one attachment',
      );
    }
    return this.messagesService.create(channelId, user.id, content, files);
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
