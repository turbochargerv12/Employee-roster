/** Errors the API turns into HTTP responses. Anything else becomes a 500. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string) => new AppError(400, "BAD_REQUEST", msg);
export const unauthorized = (msg = "Please sign in") => new AppError(401, "UNAUTHORIZED", msg);
export const forbidden = (msg = "You don't have permission to do that") => new AppError(403, "FORBIDDEN", msg);
export const notFound = (what: string) => new AppError(404, "NOT_FOUND", `${what} not found`);
export const conflict = (msg: string) => new AppError(409, "CONFLICT", msg);

/** Postgres unique-constraint violation. */
export function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}
