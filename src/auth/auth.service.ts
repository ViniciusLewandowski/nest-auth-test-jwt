import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { Injectable } from '@nestjs/common';
import * as path from 'node:path';
import { promisify } from 'node:util';

type StoredUser = {
  email: string;
  passwordHash: string;
  createdAt: string;
};

const scrypt = promisify(scryptCallback);

@Injectable()
export class AuthService {
  private readonly filePath = process.env.USERS_FILE_PATH
    ? path.resolve(process.env.USERS_FILE_PATH)
    : path.join(process.cwd(), 'storage', 'users.json');

  private async ensureStorage(): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });

    try {
      await fs.access(this.filePath);
    } catch {
      await fs.writeFile(this.filePath, '[]\n', 'utf-8');
    }
  }

  private async readUsers(): Promise<StoredUser[]> {
    await this.ensureStorage();

    const content = await fs.readFile(this.filePath, 'utf-8');

    if (!content.trim()) {
      return [];
    }

    return JSON.parse(content) as StoredUser[];
  }

  private async saveUsers(users: StoredUser[]): Promise<void> {
    await this.ensureStorage();
    await fs.writeFile(this.filePath, JSON.stringify(users, null, 2), 'utf-8');
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const derivedKey = (await scrypt(password, salt, 64)) as Buffer;

    return `${salt}:${derivedKey.toString('hex')}`;
  }

  private async verifyPassword(
    password: string,
    passwordHash: string,
  ): Promise<boolean> {
    const [salt, hashedPassword] = passwordHash.split(':');

    if (!salt || !hashedPassword) {
      return false;
    }

    const storedHash = Buffer.from(hashedPassword, 'hex');
    const derivedKey = (await scrypt(password, salt, 64)) as Buffer;

    if (storedHash.length !== derivedKey.length) {
      return false;
    }

    return timingSafeEqual(storedHash, derivedKey);
  }

  async register(email: string, password: string) {
    if (!email?.trim() || !password?.trim()) {
      return {
        success: false,
        message: 'Email e senha sao obrigatorios',
      };
    }

    const normalizedEmail = this.normalizeEmail(email);
    const users = await this.readUsers();
    const userExists = users.find((user) => user.email === normalizedEmail);

    if (userExists) {
      return {
        success: false,
        message: 'Usuario ja existe',
      };
    }

    const newUser: StoredUser = {
      email: normalizedEmail,
      passwordHash: await this.hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    users.push(newUser);
    await this.saveUsers(users);

    return {
      success: true,
      message: 'Usuario cadastrado com sucesso',
      user: {
        email: newUser.email,
        createdAt: newUser.createdAt,
      },
    };
  }

  async login(email: string, password: string) {
    if (!email?.trim() || !password?.trim()) {
      return {
        success: false,
        message: 'Email e senha sao obrigatorios',
      };
    }

    const normalizedEmail = this.normalizeEmail(email);
    const users = await this.readUsers();
    const user = users.find((item) => item.email === normalizedEmail);

    if (!user) {
      return {
        success: false,
        message: 'Email ou senha invalidos',
      };
    }

    const passwordMatches = await this.verifyPassword(
      password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      return {
        success: false,
        message: 'Email ou senha invalidos',
      };
    }

    return {
      success: true,
      message: 'Login realizado com sucesso',
      user: {
        email: user.email,
        createdAt: user.createdAt,
      },
    };
  }
}
