import { resolveConfig } from "../../../../operations/config.ts";
import {
  exactFields,
  onlyPost,
  staffBody,
  staffError,
  staffReply,
  staffRoute,
} from "../../../../staff/http.ts";
import { cookieToken, sessionCookie, signIn } from "../../../../staff/session.ts";

export const dynamic = "force-dynamic";
export {
  onlyPost as GET,
  onlyPost as HEAD,
  onlyPost as PUT,
  onlyPost as PATCH,
  onlyPost as DELETE,
  onlyPost as OPTIONS,
};

export function POST(request: Request) {
  return staffRoute(async () => {
    const config = resolveConfig();
    const parsed = await staffBody(request, config.origin);
    if (parsed instanceof Response) return parsed;
    const { body } = parsed;
    if (
      !exactFields(body, "login", "password") ||
      typeof body.login !== "string" ||
      !body.login.trim() ||
      body.login.length > 128 ||
      typeof body.password !== "string" ||
      !body.password ||
      body.password.length > 1024
    ) {
      return staffError(400);
    }
    const result = signIn(config, body.login, body.password, cookieToken(request));
    if (result.status === 429) return staffError(429, { "Retry-After": "60" });
    if (result.status === 401) return staffError(401);
    return staffReply({ ...result.identity, checkedAt: result.checkedAt }, 200, {
      "Set-Cookie": sessionCookie(config, result.token),
    });
  });
}
