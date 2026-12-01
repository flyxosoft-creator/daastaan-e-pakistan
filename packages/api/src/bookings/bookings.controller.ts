import { Controller, Post, Body, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { BookingsService } from './bookings.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Bookings')
@Controller({ path: 'bookings', version: '1' })
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get('my')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get bookings belonging to authenticated traveller' })
  async getMyBookings(@CurrentUser() user: any) {
    return this.bookingsService.findByCustomer(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create initial booking reservation' })
  async createBooking(@Body() body: any) {
    return this.bookingsService.create(body);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get booking reservation details' })
  async getBooking(@Param('id') id: string) {
    return this.bookingsService.findById(id);
  }
}
