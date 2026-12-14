import { Controller, Get, NotFoundException, Param, ParseUUIDPipe } from '@nestjs/common';
import { Public } from '@exam/service-kit';
import { PrismaService } from './prisma.service';

const directorySelect = { id: true, name: true, email: true, role: true } as const;

/**
 * Service-to-service directory used by notification-service to find recipient e-mail addresses.
 * `/internal/*` is never routed through the nginx gateway, so it is only reachable on the
 * private compose network (same trust boundary as the exam answer-key snapshot endpoint).
 */
@Public()
@Controller('internal/users')
export class InternalUsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('students')
  listStudents(): Promise<Array<{ id: string; name: string; email: string; role: string }>> {
    return this.prisma.user.findMany({
      where: { role: 'student', banned: false },
      select: directorySelect,
      orderBy: { createdAt: 'asc' },
    });
  }

  @Get(':id')
  async getOne(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<{ id: string; name: string; email: string; role: string }> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: directorySelect });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }
}
