import { Module } from '@nestjs/common';
import { MsgsService } from './msgs.service';
import { MsgsController } from './msgs.controller';
import { PrismaService } from 'prisma/prisma.service';
import { ChatGateway } from 'src/chat.gateway';

@Module({
  controllers: [MsgsController],
  providers: [MsgsService, PrismaService,ChatGateway],
})
export class MsgsModule {}
