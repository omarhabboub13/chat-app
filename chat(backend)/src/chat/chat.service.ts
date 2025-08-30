// src/chat/chat.service.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { CreateChatDto } from './DTO/chatDTO';

@Injectable()
export class ChatService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.chat.findMany({
      include: { user1: true, user2: true },
    });
  }

  findByUsers(user1Id: number, user2Id: number) {
    return this.prisma.chat.findFirst({
      where: {
        OR: [
          { user1Id, user2Id },
          { user1Id: user2Id, user2Id: user1Id },
        ],
      },
    });
  }

  create(data: CreateChatDto) {
    return this.prisma.chat.create({
      data: {
        user1Id: data.user1Id,
        user2Id: data.user2Id,
        lastMsg: data.lastMsg,
      },
    });
  }
}
