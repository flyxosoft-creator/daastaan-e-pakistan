import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Body,
  Headers,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { PaymentGateway, PaymentStatus } from '@prisma/client';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Payments')
@Controller({ path: 'payments', version: '1' })
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('stripe/intent')
  @ApiOperation({ summary: 'Create Stripe PaymentIntent for international checkout (USD/GBP)' })
  async createStripeIntent(@Body() body: { bookingId: string }) {
    return this.paymentsService.createStripeIntent(body.bookingId);
  }

  @Post('stripe/webhook')
  @ApiOperation({ summary: 'Receive Stripe Webhook event and transition booking to CONFIRMED' })
  async handleStripeWebhook(
    @Body() payload: any,
    @Headers('stripe-signature') signature?: string,
    @Req() req?: any,
  ) {
    return this.paymentsService.handleStripeWebhook(payload, signature, req?.rawBody);
  }

  @Post('safepay/init')
  @ApiOperation({ summary: 'Initialize Safepay checkout for local PKR payment (JazzCash/Easypaisa)' })
  async initSafepay(@Body() body: { bookingId: string }) {
    return this.paymentsService.initSafepay(body.bookingId);
  }

  @Post('safepay/webhook')
  @ApiOperation({ summary: 'Receive Safepay IPN callback and confirm payment' })
  async handleSafepayWebhook(
    @Body() payload: any,
    @Headers('x-sfpy-signature') signature?: string,
    @Req() req?: any,
  ) {
    return this.paymentsService.handleSafepayWebhook(payload, signature, req?.rawBody);
  }

  // ─── Admin Reconciliation & Refunds ───────────────────────────────────────

  @Get()
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all payment transactions & reconciliation metrics (Admin)' })
  async listAdmin(
    @Query('status') status?: PaymentStatus,
    @Query('gateway') gateway?: PaymentGateway,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.paymentsService.findAllAdmin({
      status,
      gateway,
      search,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 25,
    });
  }

  @Post(':id/refund')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Issue full or partial refund for a succeeded payment (Admin)' })
  async refund(
    @Param('id') id: string,
    @Body() body: { amount?: number; reason?: string },
    @CurrentUser() admin: any,
  ) {
    return this.paymentsService.refundAdmin(id, body.amount, body.reason, admin?.id);
  }
}
