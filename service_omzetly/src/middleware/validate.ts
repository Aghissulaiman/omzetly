import type { RequestHandler } from 'express';
import type { ZodTypeAny, z } from 'zod';
import { ValidationError } from '../common/errors';

export type ValidationSource = 'body' | 'query' | 'params';

/** Parse and replace request input with the zod-transformed value. */
export function validate<T extends ZodTypeAny>(
  schema: T,
  source: ValidationSource = 'body',
): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      next(new ValidationError(result.error.flatten(), `Invalid ${source}`));
      return;
    }
    req.validated[source] = result.data;
    next();
  };
}

/** Typed access to the validated value produced by `validate`. */
export function input<T extends ZodTypeAny>(
  req: Express.Request,
  schema: T,
  source: ValidationSource = 'body',
): z.infer<T> {
  const value = req.validated[source];
  if (value === undefined) {
    throw new Error(`No validated ${source} found; did you forget the validate middleware?`);
  }
  return value as z.infer<T>;
}
