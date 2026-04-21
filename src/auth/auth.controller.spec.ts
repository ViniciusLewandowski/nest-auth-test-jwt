import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;
  let service: {
    register: jest.Mock;
    login: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      register: jest.fn(),
      login: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: service,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should forward register payload to the service', async () => {
    service.register.mockResolvedValue({ success: true });

    await controller.register({
      email: 'teste@email.com',
      password: '123456',
    });

    expect(service.register).toHaveBeenCalledWith('teste@email.com', '123456');
  });

  it('should forward login payload to the service', async () => {
    service.login.mockResolvedValue({ success: true });

    await controller.login({
      email: 'teste@email.com',
      password: '123456',
    });

    expect(service.login).toHaveBeenCalledWith('teste@email.com', '123456');
  });
});
