import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let tempDir: string;
  let usersFilePath: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(tmpdir(), 'nest-auth-service-'));
    usersFilePath = path.join(tempDir, 'users.json');
    process.env.USERS_FILE_PATH = usersFilePath;

    const module: TestingModule = await Test.createTestingModule({
      providers: [AuthService],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(async () => {
    delete process.env.USERS_FILE_PATH;
    await rm(tempDir, { recursive: true, force: true });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should register a user and save a hashed password', async () => {
    const response = await service.register('Teste@Email.com', '123456');
    const fileContent = await readFile(usersFilePath, 'utf-8');
    const savedUsers = JSON.parse(fileContent) as Array<{
      email: string;
      passwordHash: string;
    }>;

    expect(response.success).toBe(true);
    expect(savedUsers).toHaveLength(1);
    expect(savedUsers[0].email).toBe('teste@email.com');
    expect(savedUsers[0].passwordHash).not.toContain('123456');
  });

  it('should validate login with stored credentials', async () => {
    await service.register('teste@email.com', '123456');

    const response = await service.login('teste@email.com', '123456');

    expect(response).toMatchObject({
      success: true,
      message: 'Login realizado com sucesso',
    });
  });

  it('should reject login with an invalid password', async () => {
    await service.register('teste@email.com', '123456');

    const response = await service.login('teste@email.com', 'senha-errada');

    expect(response).toMatchObject({
      success: false,
      message: 'Email ou senha invalidos',
    });
  });
});
