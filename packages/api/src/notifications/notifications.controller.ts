import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Notifications')
@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('push/public-key')
  @ApiOperation({ summary: 'Get VAPID public key for browser Web Push subscription' })
  getPublicKey() {
    return this.notificationsService.getVapidConfig();
  }

  @Get('push/preferences')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated traveller Web Push subscription preferences' })
  async getPreferences(@CurrentUser() user: any) {
    return this.notificationsService.getPushPreferences(user.id);
  }

  @Post('push/subscribe')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Save browser PushSubscription & notification preferences' })
  async subscribe(
    @CurrentUser() user: any,
    @Body()
    body: {
      subscription: {
        endpoint: string;
        keys: { p256dh: string; auth: string };
      };
      preferences?: {
        bookingUpdates?: boolean;
        safetyAlerts?: boolean;
        promoAlerts?: boolean;
      };
    },
  ) {
    return this.notificationsService.subscribeWebPush(
      user.id,
      body.subscription,
      body.preferences,
    );
  }

  @Post('push/unsubscribe')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disable Web Push notifications for traveller account' })
  async unsubscribe(@CurrentUser() user: any) {
    return this.notificationsService.unsubscribeWebPush(user.id);
  }
}
