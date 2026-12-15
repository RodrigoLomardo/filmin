import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

export class JoinGroupParamsDto {
  @ApiProperty({ example: 'ABCD2345' })
  @Matches(/^[A-Za-z0-9]{8}$/, { message: 'Código de convite inválido.' })
  inviteCode: string;
}
