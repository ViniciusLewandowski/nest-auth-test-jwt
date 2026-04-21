import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { AuthService } from './auth.service';

type AuthBody = {
  email: string;
  password: string;
};

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() body: AuthBody) {
    const { email, password } = body;
    return this.authService.register(email, password);
  }

  @HttpCode(200)
  @Post('login')
  async login(@Body() body: AuthBody) {
    const { email, password } = body;
    return this.authService.login(email, password);
  }
}
