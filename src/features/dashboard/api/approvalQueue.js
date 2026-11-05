export function mergeApprovalQueues(pending, reviewing) {
  for (const queue of [pending, reviewing]) {
    if (!queue || !Array.isArray(queue.items) || !Number.isSafeInteger(queue.totalItems) || queue.totalItems < 0) {
      throw new Error("Unable to load the pending approval queue.");
    }
  }
  const items = [...new Map([...pending.items, ...reviewing.items].filter(item => item?.id).map(item => [item.id, { ...item, queueRecord: true }])).values()];
  items.sort((a, b) => (Date.parse(b.submittedAt) || 0) - (Date.parse(a.submittedAt) || 0));
  return { total: pending.totalItems + reviewing.totalItems, items };
}
