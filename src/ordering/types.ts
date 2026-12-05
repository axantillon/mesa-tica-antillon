export type AcceptedLine = { name: string; quantity: number; unitCRC: number; subtotalCRC: number };
export type ReviewedLine = AcceptedLine & { dishId: string };
export type Basket = { version: 1; rows: ReviewedLine[]; totalCRC: number };
export type Status = "Received" | "Preparing" | "Ready" | "Collected" | "Cancelled";
export type GuestSummary = {
  pickupNumber: string;
  submittedAt: string;
  lines: AcceptedLine[];
  totalCRC: number;
  status: Status;
  guidance: string;
  cancellationReason?: string;
  demoContact?: { label: string; address: string };
  checkedAt?: string;
};
export type Issue = {
  dishId: string;
  name: string;
  quantity: number;
  reviewedUnitCRC: number;
  observedName?: string;
  observedUnitCRC?: number;
  reasons: ("repriced" | "renamed" | "sold-out" | "removed")[];
};
export type Correction = { issues: Issue[]; closed: boolean };
export type Accepted = {
  outcome: "accepted";
  summary: GuestSummary;
  trackingUrl: string;
  mismatch?: boolean;
};
export type Rejected = {
  outcome: "rejected";
  correction: Correction;
  decidedAt: string;
  mismatch?: boolean;
};
export type Outcome = Accepted | Rejected | { outcome: "unknown" };
