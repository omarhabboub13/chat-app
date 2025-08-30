import {
  Controller,
  Get,
  Param,
  Post,
  Body,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { MsgsService } from './msgs.service';
import { CreateMessageDto } from './DTO/msgDTO';

@Controller('messages')
export class MsgsController {
  constructor(private readonly msgsService: MsgsService) {}

  @Get()
  findAll() {
    return this.msgsService.findAll();
  }

  @Get(':id')
  findByUser(@Param('id') id: string) {
    return this.msgsService.findByUser(Number(id));
  }

  @Get('chat/:chatId')
  getMessagesByChat(@Param('chatId') chatId: string) {
    return this.msgsService.getMessagesByChat(Number(chatId));
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('image', {
      storage: diskStorage({
        destination: './uploads/messages',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async create(@UploadedFile() file: Express.Multer.File, @Body() body: any) {
    const imageUrl = file
      ? `http://localhost:3000/uploads/messages/${file.filename}`
      : undefined;

    const createMessageDto: CreateMessageDto = {
      senderId: parseInt(body.senderId),
      receiverId: parseInt(body.receiverId),
      chatId: parseInt(body.chatId),
      content: body.content || undefined,
      image: imageUrl,
    };

    return this.msgsService.create(createMessageDto);
  }
}
