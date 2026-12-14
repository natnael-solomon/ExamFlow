import { NotFoundException } from '@nestjs/common';
import { InternalUsersController } from './internal-users.controller';

describe('InternalUsersController', () => {
  const prisma = {
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  let controller: InternalUsersController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new InternalUsersController(prisma as never);
  });

  it('lists active students only', async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: 's1', name: 'Student One', email: 'student1@exam.local', role: 'student' },
    ]);

    await expect(controller.listStudents()).resolves.toEqual([
      { id: 's1', name: 'Student One', email: 'student1@exam.local', role: 'student' },
    ]);
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { role: 'student', banned: false },
      select: { id: true, name: true, email: true, role: true },
      orderBy: { createdAt: 'asc' },
    });
  });

  it('returns a user by id', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      name: 'Student One',
      email: 'student1@exam.local',
      role: 'student',
    });

    await expect(controller.getOne('11111111-1111-1111-1111-111111111111')).resolves.toMatchObject({
      id: '11111111-1111-1111-1111-111111111111',
      role: 'student',
    });
  });

  it('throws when user is missing', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(controller.getOne('11111111-1111-1111-1111-111111111111')).rejects.toBeInstanceOf(NotFoundException);
  });
});
