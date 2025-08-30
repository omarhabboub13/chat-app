import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from 'prisma/prisma.service';
import { UsersModule } from './users/users.module';
import { MsgsModule } from './msgs/msgs.module';
import { ChatModule } from './chat/chat.module';

@Module({
  imports: [UsersModule, MsgsModule, ChatModule],
  controllers: [AppController],
  providers: [AppService,PrismaService],
})
export class AppModule {}
