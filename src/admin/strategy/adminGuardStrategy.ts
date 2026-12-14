import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (user.role !== 'ADMIN') {
      console.log(user.name, ' Is not admin');
      throw new ForbiddenException('Cannot access this service');
    }
    console.log(user, ' Is admin');
    return true;
  }
}
