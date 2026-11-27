import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';

// Accepts only a positive integer written in plain digits. A value beyond the
// database integer range still passes: the service answers 404 for it, so
// PostgreSQL never raises an overflow error.
@Injectable()
export class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    if (!/^[1-9]\d*$/.test(value)) {
      throw new BadRequestException('id must be a positive integer');
    }
    return Number(value);
  }
}
