import {
  Controller,
  Post,
  Delete,
  Get,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NewsletterService } from './newsletter.service';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Newsletter')
@Controller({ path: 'newsletter', version: '1' })
export class NewsletterController {
  constructor(private readonly newsletterService: NewsletterService) {}

  @Post('subscribe')
  @ApiOperation({ summary: 'Subscribe to Daastaan tourism stories newsletter' })
  async subscribe(@Body() body: { email: string; gdprConsent?: boolean }) {
    return this.newsletterService.subscribe(body.email, body.gdprConsent);
  }

  @Get('unsubscribe')
  @ApiOperation({ summary: 'One-click unsubscribe' })
  async unsubscribe(@Query('token') token: string) {
    return this.newsletterService.unsubscribe(token);
  }

  // ─── Admin Subscriber Management ──────────────────────────────────────────

  @Get('subscribers')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List newsletter subscribers & active counts (Admin)' })
  async listSubscribers(@Query('activeOnly') activeOnly?: string) {
    return this.newsletterService.findAllAdmin({
      activeOnly: activeOnly === 'true',
    });
  }

  @Delete('subscribers/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete subscriber record (Admin)' })
  async removeSubscriber(@Param('id') id: string, @CurrentUser() admin: any) {
    return this.newsletterService.removeAdmin(id, admin?.id);
  }
}
