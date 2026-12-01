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
  CitiesService,
  CreateCityInput,
  UpdateCityInput,
} from './cities.service';
import { AdminAuthGuard } from '../common/guards/admin-auth.guard';

@ApiTags('Cities')
@Controller({ path: 'cities', version: '1' })
export class CitiesController {
  constructor(private readonly citiesService: CitiesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all destination cities (filterable by active status)' })
  async getCities(@Query('onlyActive') onlyActive?: string) {
    const active = onlyActive !== 'false';
    return this.citiesService.findAll(active);
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get single city details with published packages and active guides' })
  async getCityBySlug(@Param('slug') slug: string) {
    return this.citiesService.findBySlug(slug);
  }

  @Post()
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new destination city (Admin)' })
  async createCity(@Body() body: CreateCityInput) {
    return this.citiesService.create(body);
  }

  @Patch(':id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update destination city or toggle active status (Admin)' })
  async updateCity(@Param('id') id: string, @Body() body: UpdateCityInput) {
    return this.citiesService.update(id, body);
  }

  @Delete(':id')
  @UseGuards(AdminAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a destination city (Admin)' })
  async deleteCity(@Param('id') id: string) {
    return this.citiesService.remove(id);
  }
}
