import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import {
  GuidesService,
  CreateGuideInput,
  VerifyGuideInput,
} from './guides.service';
import { Gender, GuideStatus } from '@prisma/client';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Guides')
@Controller({ path: 'guides', version: '1' })
export class GuidesController {
  constructor(private readonly guidesService: GuidesService) {}

  @Get('featured')
  @ApiOperation({ summary: 'Get trusted verified guides for homepage strip' })
  async getFeatured(@Query('limit') limit?: string) {
    return this.guidesService.findFeatured(limit ? parseInt(limit, 10) : 6);
  }

  @Get('available')
  @ApiOperation({ summary: 'Find active guides by city, gender preference & available date' })
  async getAvailable(
    @Query('cityId') cityId?: string,
    @Query('gender') gender?: Gender,
    @Query('date') date?: string,
  ) {
    return this.guidesService.findAvailable(cityId, gender, date);
  }

  @Get()
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all guides with verification status (Admin)' })
  async getAdminGuides(
    @Query('status') status?: GuideStatus,
    @Query('cityId') cityId?: string,
  ) {
    return this.guidesService.findAllAdmin({ status, cityId });
  }

  @Get(':id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get single guide details with availability & masked CNIC (Admin)' })
  async getGuideById(@Param('id') id: string) {
    return this.guidesService.findByIdAdmin(id);
  }

  @Post()
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Onboard a new guide with AES-256 encrypted CNIC (Admin)' })
  async createGuide(@Body() body: CreateGuideInput, @CurrentUser() admin: any) {
    return this.guidesService.create(body, admin?.id);
  }

  @Patch(':id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update guide profile details (Admin)' })
  async updateGuide(
    @Param('id') id: string,
    @Body() body: Partial<CreateGuideInput>,
    @CurrentUser() admin: any,
  ) {
    return this.guidesService.update(id, body, admin?.id);
  }

  @Patch(':id/verify')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update guide police clearance and verification status (Admin)' })
  async verifyGuide(
    @Param('id') id: string,
    @Body() body: VerifyGuideInput,
    @CurrentUser() admin: any,
  ) {
    return this.guidesService.verifyAndSetStatus(id, body, admin?.id);
  }

  @Put(':id/availability')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Block or unblock a guide calendar date (Admin)' })
  async setAvailability(
    @Param('id') id: string,
    @Body() body: { date: string; isBlocked: boolean },
    @CurrentUser() admin: any,
  ) {
    return this.guidesService.setDateAvailability(id, body.date, body.isBlocked, admin?.id);
  }
}
