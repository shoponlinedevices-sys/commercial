import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../../domain/identity/public.decorator';
import { JwtAuthGuard } from '../../domain/identity/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../domain/identity/optional-jwt-auth.guard';
import { ChatAdminGuard } from './chat-admin.guard';
import { ChatService, ChatUser } from './chat.service';

interface ChatRequest {
  user?: ChatUser;
}

@ApiTags('Chat')
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post('conversations/current')
  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  async getOrCreateCurrent(
    @Headers('x-chat-token') visitorToken: string,
    @Req() request: ChatRequest,
  ) {
    return this.chatService.getOrCreateConversation(visitorToken, request.user);
  }

  @Get('conversations/current/messages')
  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  async currentMessages(
    @Headers('x-chat-token') visitorToken: string,
    @Req() request: ChatRequest,
  ) {
    const conversation = await this.chatService.getOrCreateConversation(visitorToken, request.user);
    return this.chatService.listMessages(conversation.id, request.user, visitorToken);
  }

  @Post('conversations/current/messages')
  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  async sendCurrentMessage(
    @Headers('x-chat-token') visitorToken: string,
    @Body() body: { content?: unknown },
    @Req() request: ChatRequest,
  ) {
    if (typeof body?.content !== 'string') {
      throw new BadRequestException('content phải là chuỗi ký tự');
    }
    await this.chatService.getOrCreateConversation(visitorToken, request.user);
    return this.chatService.sendCustomerMessage(visitorToken, body.content, request.user);
  }

  @Get('conversations/current/typing')
  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  async currentTyping(
    @Headers('x-chat-token') visitorToken: string,
    @Req() request: ChatRequest,
  ) {
    const conversation = await this.chatService.getOrCreateConversation(visitorToken, request.user);
    return this.chatService.getTypingStatus(String(conversation.id), 'admin');
  }

  @Post('conversations/current/typing')
  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  async setCurrentTyping(
    @Headers('x-chat-token') visitorToken: string,
    @Body() body: { isTyping?: unknown },
    @Req() request: ChatRequest,
  ) {
    if (typeof body?.isTyping !== 'boolean') {
      throw new BadRequestException('isTyping phải là giá trị boolean');
    }
    const conversation = await this.chatService.getOrCreateConversation(visitorToken, request.user);
    return this.chatService.setTypingStatus(String(conversation.id), 'customer', body.isTyping);
  }

  @Get('conversations')
  @UseGuards(JwtAuthGuard, ChatAdminGuard)
  @ApiBearerAuth()
  listConversations(@Req() request: ChatRequest) {
    return this.chatService.listConversations(request.user);
  }

  @Get('conversations/:id/messages')
  @UseGuards(JwtAuthGuard, ChatAdminGuard)
  @ApiBearerAuth()
  listAdminMessages(@Param('id') id: string, @Req() request: ChatRequest) {
    return this.chatService.listMessages(id, request.user);
  }

  @Post('conversations/:id/read')
  @UseGuards(JwtAuthGuard, ChatAdminGuard)
  @ApiBearerAuth()
  markAdminConversationRead(
    @Param('id') id: string,
    @Body() body: { lastReadMessageId?: unknown },
    @Req() request: ChatRequest,
  ) {
    if (typeof body?.lastReadMessageId !== 'string') {
      throw new BadRequestException('lastReadMessageId phải là chuỗi ký tự');
    }
    return this.chatService.markConversationRead(id, request.user, body.lastReadMessageId);
  }

  @Post('conversations/:id/messages')
  @UseGuards(JwtAuthGuard, ChatAdminGuard)
  @ApiBearerAuth()
  sendAdminMessage(
    @Param('id') id: string,
    @Body() body: { content?: unknown },
    @Req() request: ChatRequest,
  ) {
    if (typeof body?.content !== 'string') {
      throw new BadRequestException('content phải là chuỗi ký tự');
    }
    return this.chatService.sendAdminMessage(id, request.user, body.content);
  }

  @Get('conversations/:id/typing')
  @UseGuards(JwtAuthGuard, ChatAdminGuard)
  @ApiBearerAuth()
  getAdminTyping(@Param('id') id: string) {
    return this.chatService.getTypingStatus(id, 'customer');
  }

  @Post('conversations/:id/typing')
  @UseGuards(JwtAuthGuard, ChatAdminGuard)
  @ApiBearerAuth()
  setAdminTyping(@Param('id') id: string, @Body() body: { isTyping?: unknown }) {
    if (typeof body?.isTyping !== 'boolean') {
      throw new BadRequestException('isTyping phải là giá trị boolean');
    }
    return this.chatService.setTypingStatus(id, 'admin', body.isTyping);
  }
}
