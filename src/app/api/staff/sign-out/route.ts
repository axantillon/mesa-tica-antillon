import { resolveConfig } from "../../../../operations/config.ts";
import {
  exactFields,
  onlyPost,
  staffBody,
  staffError,
  staffReply,
  staffRoute,
} from "../../../../staff/http.ts";
import { cookieToken, sessionCookie, signOut } from "../../../../staff/session.ts";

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
    if (!exactFields(parsed.body)) return staffError(400);
    signOut(config, cookieToken(request));
    return staffReply(null, 204, { "Set-Cookie": sessionCookie(config) });
  });
}
