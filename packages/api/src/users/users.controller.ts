import {
  Controller,
  Get,
  Patch,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import {
  UsersService,
  UpdateProfileInput,
  EmergencyContactInput,
} from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Users')
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated traveller profile' })
  async getMe(@CurrentUser() user: any) {
    return this.usersService.findById(user.id);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update authenticated traveller profile & travel preferences' })
  async updateMe(
    @CurrentUser() user: any,
    @Body() body: UpdateProfileInput,
    @Req() req: any,
  ) {
    return this.usersService.updateProfile(user.id, body, req.ip);
  }

  @Patch('me/emergency-contact')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update AES-256 encrypted emergency contact details' })
  async updateEmergencyContact(
    @CurrentUser() user: any,
    @Body() body: EmergencyContactInput,
    @Req() req: any,
  ) {
    return this.usersService.updateEmergencyContact(user.id, body, req.ip);
  }

  @Delete('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Soft-delete authenticated user account (FR-044)' })
  async deleteMe(@CurrentUser() user: any, @Req() req: any) {
    return this.usersService.softDelete(user.id, req.ip);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user profile by ID' })
  async getProfile(@Param('id') id: string) {
    return this.usersService.findById(id);
  }
}
