import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Analytics')
@Controller({ path: 'analytics', version: '1' })
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('fx-rates')
  @ApiOperation({ summary: 'Get cached daily FX conversion rates (PKR <-> USD / GBP)' })
  async getFxRates() {
    return this.analyticsService.getFxRates();
  }

  @Get('dashboard')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get real-time PostgreSQL analytics metrics for admin dashboard' })
  async getDashboard(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.analyticsService.getDashboardMetrics({ startDate, endDate });
  }

  @Get('guide-payouts')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get completed tours & payout settlement report per guide (Admin)' })
  async getGuidePayouts() {
    return this.analyticsService.getGuidePayouts();
  }

  @Post('guide-payouts/:guideId/mark-paid')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Settle pending payout for all completed bookings of a guide (Admin)' })
  async markGuidePayoutPaid(
    @Param('guideId') guideId: string,
    @Body() body: { reference?: string },
    @CurrentUser() admin: any,
  ) {
    return this.analyticsService.markGuidePayoutPaid(guideId, admin?.id, body?.reference);
  }
}
