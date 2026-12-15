import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtPaylod } from './interfaces/jwt.payload';
import { Request } from 'express';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private jwtService: JwtService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = request.cookies.accessToken;
    console.log('TOKEN IN AUTHGUARD', token);
    if (!token) {
      console.log('NO ACCESS TOKEN');
      throw new UnauthorizedException('Access token is missing in AuthGuard');
    }
    try {
      const decoded = await this.jwtService.verifyAsync<JwtPaylod>(token, {
        secret: process.env.JWT_SECRET,
      });
      console.log('From auth guard', decoded);
      request['user'] = decoded;
      return true;
    } catch (error) {
      throw new UnauthorizedException('Access token is misiing');
    }
  }
}
