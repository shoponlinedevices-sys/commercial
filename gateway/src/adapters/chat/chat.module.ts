import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { GrpcClientsModule } from '../../infrastructure/grpc/grpc-clients.module';
import { ChatAdminGuard } from './chat-admin.guard';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';

@Module({
  imports: [DatabaseModule, GrpcClientsModule],
  controllers: [ChatController],
  providers: [ChatService, ChatAdminGuard],
})
export class ChatModule {}
