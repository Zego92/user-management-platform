import { OmitType } from '@nestjs/swagger';
import { CreateUserDto } from '../../users/dto/create-user.dto.js';

export class SignUpDto extends OmitType(CreateUserDto, ['status'] as const) {}
