import {
  Controller,
  Post,
  Patch,
  Get,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SafetyService } from './safety.service';
import { CheckInType } from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Safety')
@Controller({ path: 'safety', version: '1' })
export class SafetyController {
  constructor(private readonly safetyService: SafetyService) {}

  @Post('sos')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Trigger one-touch emergency SOS during active trip' })
  async triggerSos(
    @Body() body: { bookingId: string; lat: number; lng: number; notes?: string },
    @CurrentUser() user: any,
  ) {
    return this.safetyService.triggerSos(
      body.bookingId,
      body.lat,
      body.lng,
      { id: user?.id, isAdmin: Boolean(user?.isAdmin) },
      body.notes,
    );
  }

  @Post('location')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit background Web GPS coordinates during active tour' })
  async recordLocation(
    @Body()
    body: { bookingId: string; lat: number; lng: number; accuracy?: number },
    @CurrentUser() user: any,
  ) {
    return this.safetyService.recordLocation(
      body.bookingId,
      body.lat,
      body.lng,
      body.accuracy,
      { id: user?.id, isAdmin: Boolean(user?.isAdmin) },
    );
  }

  @Post('check-in')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Record 3-step guide safety check-in (Trip Start / Pickup / Complete)' })
  async recordCheckIn(
    @Body()
    body: {
      bookingId: string;
      type: CheckInType;
      dayNumber?: number;
      lat?: number;
      lng?: number;
      notes?: string;
    },
    @CurrentUser() admin: any,
  ) {
    return this.safetyService.submitCheckIn(body.bookingId, body.type, {
      dayNumber: body.dayNumber,
      lat: body.lat,
      lng: body.lng,
      notes: body.notes,
      actorId: admin?.id,
    });
  }

  @Get('track/:token')
  @ApiOperation({ summary: 'Public emergency contact live GPS telemetry viewer (signed token)' })
  async getPublicTracking(@Param('token') token: string) {
    return this.safetyService.getPublicTrackingByToken(token);
  }

  @Get('guide/trips/:token')
  @ApiOperation({ summary: 'List assigned trips for guide PWA via signed guide token' })
  async getGuideTrips(@Param('token') token: string) {
    return this.safetyService.getGuideTripsByToken(token);
  }

  @Post('guide/check-in')
  @ApiOperation({ summary: 'Guide PWA 3-step safety check-in (Trip Start / Pickup / Complete)' })
  async recordGuideCheckIn(
    @Body()
    body: {
      token: string;
      bookingId: string;
      type: CheckInType;
      dayNumber?: number;
      lat?: number;
      lng?: number;
      notes?: string;
    },
  ) {
    return this.safetyService.submitGuideCheckInByToken(
      body.token,
      body.bookingId,
      body.type,
      {
        dayNumber: body.dayNumber,
        lat: body.lat,
        lng: body.lng,
        notes: body.notes,
      },
    );
  }

  @Post('guide/:guideId/access-link')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate signed Guide PWA check-in access link (Admin)' })
  createGuideAccessLink(@Param('guideId') guideId: string) {
    const token = this.safetyService.generateGuideAccessToken(guideId);
    const webUrl = process.env.WEB_APP_URL || process.env.FRONTEND_URL || 'http://localhost:3000';
    return {
      guideId,
      token,
      url: `${webUrl}/guide?token=${encodeURIComponent(token)}`,
    };
  }

  @Get('trip/:bookingId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get trip safety telemetry & share link for booking owner or admin' })
  async getTripTelemetry(
    @Param('bookingId') bookingId: string,
    @CurrentUser() user: any,
  ) {
    return this.safetyService.getTripTelemetry(bookingId, {
      id: user?.id,
      isAdmin: Boolean(user?.isAdmin),
    });
  }

  // ─── Admin Safety Command Center ───────────────────────────────────────────

  @Get('active-trips')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get active trips & open SOS alerts (Admin)' })
  async getActiveTrips() {
    return this.safetyService.getActiveTrips();
  }

  @Patch('sos/:id/resolve')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Resolve an open SOS emergency alert (Admin)' })
  async resolveSos(
    @Param('id') id: string,
    @Body() body: { notes?: string },
    @CurrentUser() admin: any,
  ) {
    return this.safetyService.resolveSosEvent(id, admin?.id, body?.notes);
  }
}
