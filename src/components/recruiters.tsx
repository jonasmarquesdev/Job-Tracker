import { relationshipInfo } from "@/lib/constants";
import { followUpState } from "@/lib/format";
import { Badge } from "@/components/ui";

export function RelationshipBadge({ value }: { value: string }) {
  const r = relationshipInfo(value);
  return <Badge color={r.color}>{r.label}</Badge>;
}

/** "retomar hoje / em 3 dias / atrasado 2 dias / 12 de mar." */
export function FollowUpBadge({ date }: { date: Date | null }) {
  const s = followUpState(date);
  if (!s) return null;
  return <Badge color={s.tone}>↻ {s.label}</Badge>;
}
