import { Body, Controller, Get, ParseIntPipe, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AuthUser } from '../auth/auth.guards';
import { ChatService } from './chat.service';

@UseGuards(JwtAuthGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Get('users')
  listUsers(@CurrentUser() user: AuthUser) {
    return this.chat.listUsers(user.id);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query('peerId', ParseIntPipe) peerId: number) {
    return this.chat.list(user.id, peerId);
  }

  @Post()
  send(@CurrentUser() user: AuthUser, @Body() body: { recipientId: number; content: string }) {
    return this.chat.send(user, Number(body.recipientId), body.content);
  }
}
