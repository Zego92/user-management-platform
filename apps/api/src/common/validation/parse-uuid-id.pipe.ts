import {
  type ArgumentMetadata,
  Injectable,
  ParseUUIDPipe,
  type PipeTransform,
} from '@nestjs/common';

@Injectable()
export class ParseUuidIdPipe implements PipeTransform<string, Promise<string>> {
  private readonly uuid = new ParseUUIDPipe();

  async transform(value: string, metadata: ArgumentMetadata): Promise<string> {
    await this.uuid.transform(value, metadata);
    return value.toLowerCase();
  }
}
