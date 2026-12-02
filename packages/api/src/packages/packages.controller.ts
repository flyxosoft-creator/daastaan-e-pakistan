import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import {
  PackagesService,
  CreatePackageInput,
  CreateAddOnInput,
} from './packages.service';
import { PackageTier, PackageStatus } from '@prisma/client';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Packages')
@Controller({ path: 'packages', version: '1' })
export class PackagesController {
  constructor(private readonly packagesService: PackagesService) {}

  @Get()
  @ApiOperation({ summary: 'Browse and filter published tour packages' })
  async getPackages(
    @Query('city') city?: string,
    @Query('tier') tier?: PackageTier,
    @Query('duration') duration?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sort') sort?: 'popular' | 'rating' | 'newest',
  ) {
    return this.packagesService.findAll({
      city,
      tier,
      duration,
      search,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 12,
      sort,
    });
  }

  @Get('featured')
  @ApiOperation({ summary: 'Get featured experiences for homepage carousel' })
  async getFeatured(@Query('limit') limit?: string) {
    return this.packagesService.findFeatured(limit ? parseInt(limit, 10) : 6);
  }

  @Get('admin/all')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all packages (DRAFT + PUBLISHED) for Admin CMS' })
  async getAdminPackages(
    @Query('status') status?: PackageStatus,
    @Query('cityId') cityId?: string,
    @Query('search') search?: string,
  ) {
    return this.packagesService.findAllAdmin({ status, cityId, search });
  }

  @Get('admin/:id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get single package by ID for Admin editing' })
  async getAdminPackageById(@Param('id') id: string) {
    return this.packagesService.findByIdAdmin(id);
  }

  @Post()
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new tour package (Admin)' })
  async createPackage(
    @Body() body: CreatePackageInput,
    @CurrentUser() admin: any,
  ) {
    return this.packagesService.create(body, admin?.id);
  }

  @Patch(':id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update tour package details, pricing, itinerary, or status (Admin)' })
  async updatePackage(
    @Param('id') id: string,
    @Body() body: Partial<CreatePackageInput>,
    @CurrentUser() admin: any,
  ) {
    return this.packagesService.update(id, body, admin?.id);
  }

  @Delete(':id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete or archive tour package (Admin)' })
  async deletePackage(@Param('id') id: string, @CurrentUser() admin: any) {
    return this.packagesService.remove(id, admin?.id);
  }

  @Post(':id/addons')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create concierge add-on for package (Admin)' })
  async addAddOn(
    @Param('id') packageId: string,
    @Body() body: CreateAddOnInput,
    @CurrentUser() admin: any,
  ) {
    return this.packagesService.addAddOn(packageId, body, admin?.id);
  }

  @Patch('addons/:addonId')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update package concierge add-on (Admin)' })
  async updateAddOn(
    @Param('addonId') addonId: string,
    @Body() body: Partial<CreateAddOnInput>,
  ) {
    return this.packagesService.updateAddOn(addonId, body);
  }

  @Delete('addons/:addonId')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove package concierge add-on (Admin)' })
  async deleteAddOn(@Param('addonId') addonId: string) {
    return this.packagesService.deleteAddOn(addonId);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get full package details (including pricing & itinerary)' })
  async getPackageBySlug(@Param('slug') slug: string) {
    return this.packagesService.findBySlug(slug);
  }
}
