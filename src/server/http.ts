import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { z, ZodError, type ZodType } from "zod";
import { AppError, badRequest, forbidden } from "./errors";

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

/** Wraps a route handler: maps known errors to JSON responses and hides internals of unexpected ones. */
export function route<C>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      unstable_rethrow(err); // let Next's own control-flow errors (prerender bailout, redirect) through
      if (err instanceof AppError) {
        return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
      }
      if (err instanceof ZodError) {
        const first = err.issues[0];
        const field = first?.path.join(".");
        return NextResponse.json(
          { error: field ? `${field}: ${first.message}` : (first?.message ?? "Invalid input"), code: "VALIDATION", issues: err.issues },
          { status: 400 },
        );
      }
      console.error(`[api] ${req.method} ${req.nextUrl.pathname}`, err);
      return NextResponse.json({ error: "Something went wrong", code: "INTERNAL" }, { status: 500 });
    }
  };
}

/**
 * Parses a JSON body against a schema. Requiring JSON + a same-origin Origin header blocks
 * cross-site form posts (CSRF) on top of the SameSite session cookie.
 */
export async function readBody<T extends ZodType>(req: NextRequest, schema: T): Promise<z.output<T>> {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) throw forbidden("Cross-site request refused");
  if (!req.headers.get("content-type")?.includes("application/json")) throw badRequest("Expected JSON");
  const body = await req.json().catch(() => {
    throw badRequest("Malformed JSON");
  });
  return schema.parse(body);
}

export function readQuery<T extends ZodType>(req: NextRequest, schema: T): z.output<T> {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams));
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const noContent = () => new NextResponse(null, { status: 204 });
export const idParam = z.object({ id: z.uuid("Invalid id") });
