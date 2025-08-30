import { Injectable } from '@nestjs/common';
import { PrismaService } from 'prisma/prisma.service';
import { CreateMessageDto } from './DTO/msgDTO';

@Injectable()
export class MsgsService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.message.findMany();
  }

  create(data: CreateMessageDto) {
    return this.prisma.message.create({
      data: {
        senderId: data.senderId,
        reciverId: data.receiverId, // ✅ fixed typo
        content: data.content || null,
        chatId: data.chatId,
        image: data.image || null,
      },
    });
  }

  async getMessagesByChat(chatId: number) {
    return this.prisma.message.findMany({
      where: { chatId },
      orderBy: { createdAt: 'asc' },
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
        receiver: {
          select: {
            id: true,
            username: true,
            email: true,
          },
        },
      },
    });
  }

  findByUser(id: number) {
    return this.prisma.message.findMany({
      where: {
        OR: [{ senderId: id }, { reciverId: id }],
      },
    });
  }
}
