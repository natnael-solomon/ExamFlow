import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '@exam/service-kit';
import type { AuthenticatedUser } from '@exam/contracts';

@Controller('api/users')
export class UsersController {
  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}
