import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { ZodError, ZodSchema, ZodType } from 'zod';

export const zodValidator = <T>(schema: ZodType<T>) => {
  return async (value: object): Promise<[T | null, string | null]> => {
    try {
      const result = await schema.safeParseAsync(value);

      if (!result.success) {
        const zodError = result.error as ZodError;
        const errorMessages = zodError.errors
          .map((err) => {
            const path = err.path.join('.');
            return `${path}: ${err.message}`;
          })
          .join(' | ');
        return [null, errorMessages];
      }
      return [result.data, null];
    } catch (error) {
      if (error instanceof ZodError) {
        const errorMessages = error.errors
          .map((err) => {
            const path = err.path.join('.');
            return `${path}: ${err.message}`;
          })
          .join('\n');
        return [null, errorMessages];
      }
      return [null, 'Unknown validation error'];
    }
  };
};

@Injectable()
export class ZodValidationPipe implements PipeTransform {
  constructor(private schema: ZodSchema) {}

  async transform(value: any) {
    const [data, error] = await zodValidator(this.schema)(value);
    if (error) {
      throw new BadRequestException(error);
    }
    return data;
  }
}
