let rowSeq = 0;

/** A fixed identity for an editable list row, so React keys survive deletions. */
export function newRowId(): string {
  rowSeq += 1;
  return `row-${Date.now().toString(36)}-${rowSeq}`;
}

/** Give every row that has no id a fixed one; rows that have one keep it. */
export function withRowIds<T extends { id?: string }>(rows: T[]): T[] {
  return rows.map((r) => (r.id ? r : { ...r, id: newRowId() }));
}
