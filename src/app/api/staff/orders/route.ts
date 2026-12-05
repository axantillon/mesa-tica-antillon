import { staffQueue } from "../../../../orders/staff-queue.ts";
import {
  authorizedRead,
  onlyGet,
  search,
  staffError,
  staffReply,
  staffRoute,
} from "../../../../staff/http.ts";
import { isFilter } from "../../../../staff/types.ts";
import type { QueueSnapshot } from "../../../../staff/types.ts";

export const dynamic = "force-dynamic";
export {
  onlyGet as POST,
  onlyGet as HEAD,
  onlyGet as PUT,
  onlyGet as PATCH,
  onlyGet as DELETE,
  onlyGet as OPTIONS,
};

export function GET(request: Request) {
  return staffRoute(() =>
    authorizedRead(request, (db, identity, now) => {
      const params = search(request);
      const filter = params.size ? params.get("filter") : "Active";
      if (params.size > 1 || !isFilter(filter)) return staffError(400);
      const result: QueueSnapshot = {
        ...identity,
        kind: "queue",
        filter,
        rows: staffQueue(db, filter),
        checkedAt: now.toISOString(),
      };
      return staffReply(result);
    }),
  );
}
