import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { generateReceiptPdfBuffer } from '../common/receipt-pdf';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BookingsService, CreateBookingInput } from './bookings.service';
import { BookingStatus } from '@prisma/client';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Bookings')
@Controller({ path: 'bookings', version: '1' })
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated customer trip history & upcoming bookings' })
  async getMyBookings(@CurrentUser() user: any) {
    return this.bookingsService.findByCustomer(user.id);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Create server-authoritative booking with 15-minute slot hold (FR-090)',
  })
  async create(
    @CurrentUser() user: any,
    @Body() body: CreateBookingInput,
    @Req() req: any,
  ) {
    return this.bookingsService.create(user.id, body, req.ip);
  }

  @Patch(':id/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel authenticated traveller booking' })
  async cancelMyBooking(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Req() req: any,
  ) {
    return this.bookingsService.cancelByCustomer(id, user.id, req.ip);
  }

  // ─── Admin Routes ─────────────────────────────────────────────────────────

  @Get()
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List and filter all bookings (Admin)' })
  async getAllAdmin(
    @Query('status') status?: BookingStatus,
    @Query('cityId') cityId?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.bookingsService.findAllAdmin({
      status,
      cityId,
      search,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 25,
    });
  }

  @Get('admin/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get complete booking operations detail (Admin)' })
  async getByIdAdmin(@Param('id') id: string) {
    return this.bookingsService.findByIdAdmin(id);
  }

  @Patch(':id/status')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Transition booking operational status (Admin)' })
  async updateStatus(
    @Param('id') id: string,
    @Body() body: { status: BookingStatus; internalNotes?: string },
    @CurrentUser() admin: any,
  ) {
    return this.bookingsService.updateStatusAdmin(
      id,
      body.status,
      admin?.id,
      body.internalNotes,
    );
  }

  @Patch(':id/assign-guide')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Assign or reassign a certified guide to a booking (Admin)' })
  async assignGuide(
    @Param('id') id: string,
    @Body() body: { guideId: string },
    @CurrentUser() admin: any,
  ) {
    return this.bookingsService.assignGuideAdmin(id, body.guideId, admin?.id);
  }

  @Patch(':id/notes')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update internal operations notes for a booking (Admin)' })
  async updateNotes(
    @Param('id') id: string,
    @Body() body: { internalNotes: string },
    @CurrentUser() admin: any,
  ) {
    return this.bookingsService.updateInternalNotesAdmin(id, body.internalNotes, admin?.id);
  }

  // Must stay after specific routes
  @Get(':id/receipt.pdf')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Download official booking PDF voucher & receipt (FR-089)' })
  async getBookingReceiptPdf(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Res() res: any,
  ) {
    const booking: any = await this.bookingsService.findById(id, {
      id: user?.id,
      isAdmin: Boolean(user?.isAdmin),
    });

    const currency = booking.currency || 'PKR';
    const totalAmountFormatted =
      currency === 'PKR'
        ? `PKR ${Math.round((booking.totalPkr || 0) / 100).toLocaleString()}`
        : `${currency} ${((booking.chargedAmount || 0) / 100).toFixed(2)}`;

    const pdf = generateReceiptPdfBuffer({
      bookingId: booking.id,
      customerName: booking.customer?.name || 'Traveller',
      customerEmail: booking.customer?.email || '',
      tourTitle: booking.package?.title || 'Daastaan Experience',
      city: booking.package?.city?.name || 'Pakistan',
      startDate: booking.startDate ? String(booking.startDate).split('T')[0] : '',
      endDate: booking.endDate ? String(booking.endDate).split('T')[0] : '',
      partySize: booking.partySize || 1,
      guideName: booking.guide?.name || 'Verified Guide',
      pickupLocation: booking.pickupLocation,
      totalAmountFormatted,
      gateway: booking.gateway || 'CONFIRMED',
      status: booking.status,
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Daastaan-Receipt-${booking.id}.pdf"`,
    );
    res.send(pdf);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get booking details by ID (owner or admin)' })
  async getBooking(@Param('id') id: string, @CurrentUser() user: any) {
    return this.bookingsService.findById(id, {
      id: user?.id,
      isAdmin: Boolean(user?.isAdmin),
    });
  }
}
