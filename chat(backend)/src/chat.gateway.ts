// src/msgs/chat.gateway.ts

import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { MsgsService } from './msgs/msgs.service';

@WebSocketGateway({ cors: { origin: '*' } }) // Adjust CORS as needed
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  constructor(private readonly msgsService: MsgsService) {}

  afterInit(server: Server) {
    console.log('WebSocket server initialized');
  }

  handleConnection(client: Socket) {
    console.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client disconnected: ${client.id}`);
  }
  @SubscribeMessage('sendMessage')
  handleMessage(
    @MessageBody()
    data: {
      chatId: number;
      senderId: number;
      receiverId: number;
      content?: string;
      image?: string;
      createdAt?: string;
      sender?: any;
      receiver?: any;
    },
    @ConnectedSocket() client: Socket,
  ) {
    // ✅ Just broadcast to everyone in the chat room
    this.server.to(`chat_${data.chatId}`).emit('newMessage', data);

    return { status: 'ok' };
  }

  @SubscribeMessage('joinChat')
  handleJoinChat(
    @MessageBody() data: { chatId: number },
    @ConnectedSocket() client: Socket,
  ) {
    client.join(`chat_${data.chatId}`);
    console.log(`Client ${client.id} joined room chat_${data.chatId}`);
    return { status: 'joined', chatId: data.chatId };
  }
}
