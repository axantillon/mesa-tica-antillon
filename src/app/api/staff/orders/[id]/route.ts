import { staffDetail } from "../../../../../orders/staff-detail.ts";
import {
  authorizedRead,
  onlyGet,
  search,
  staffError,
  staffReply,
  staffRoute,
} from "../../../../../staff/http.ts";
import type { TicketParams } from "../../../../../staff/http.ts";
import { parseTicketId } from "../../../../../staff/types.ts";

export const dynamic = "force-dynamic";
export {
  onlyGet as POST,
  onlyGet as HEAD,
  onlyGet as PUT,
  onlyGet as PATCH,
  onlyGet as DELETE,
  onlyGet as OPTIONS,
};

export function GET(request: Request, context: TicketParams) {
  return staffRoute(async () => {
    const { id } = await context.params;
    return authorizedRead(request, (db, identity, now) => {
      const key = parseTicketId(id);
      if (key === null || search(request).size) return staffError(400);
      const detail = staffDetail(db, key, identity, now);
      return detail ? staffReply(detail) : staffError(404);
    });
  });
}
