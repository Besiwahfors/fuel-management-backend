import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Put,
  Delete,
  // Removed Patch as it's no longer used
  Request,
  ForbiddenException,
  UseGuards, // Import ForbiddenException
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdatePasswordDto } from './dto/update-password.dto';
import { UpdateUserDto } from './dto/update-user.dto';

import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from './entities/user.entity';
import { RequestUser } from './interfaces/user.interface';

@Controller('users')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  async findAll(@Request() req: { user: RequestUser }) {
    return this.usersService.findAll(req.user);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  async findOne(
    @Param('id') id: string,
    @Request() req: { user: RequestUser },
  ) {
    return this.usersService.findOne(+id, req.user);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
    @Request() req: { user: RequestUser },
  ) {
    return this.usersService.update(+id, updateUserDto, req.user);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async remove(@Param('id') id: string, @Request() req: { user: RequestUser }) {
    return this.usersService.remove(+id, req.user);
  }

  // FIX: Changed to @Post and updated path to match frontend's userAPI.changePassword
  // FIX: Replaced generic Error with ForbiddenException for proper NestJS error handling
  @Post(':id/change-password') // e.g., POST /users/:id/change-password
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  async changePassword(
    @Param('id') id: string,
    @Body() updatePasswordDto: UpdatePasswordDto,
    @Request() req: { user: RequestUser },
  ) {
    // Ensure the user is only changing their own password unless they are an admin
    if (req.user.role === UserRole.MANAGER && req.user.id !== +id) {
      throw new ForbiddenException(
        'Managers can only change their own password.',
      ); // Use NestJS exception
    }
    return this.usersService.changePassword(+id, updatePasswordDto);
  }
}
