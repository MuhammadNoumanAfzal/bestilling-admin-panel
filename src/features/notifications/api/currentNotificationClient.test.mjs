import test from "node:test";
import assert from "node:assert/strict";
import { createCurrentNotificationClient, hasNotificationFeedMismatch } from "./currentNotificationClient.js";

function response({ unread = 127, items = [], total = 200, cursor = null, hasNextPage = false } = {}) {
  return { myNotifications: { edges: items.map((node) => ({ node })), pageInfo: { totalCount: total, endCursor: cursor, hasNextPage }, counts: { total, unread } }, myNotificationUnreadCount: { count: unread } };
}

test("unread badge uses the authoritative count rather than loaded rows or source totals", async () => {
  const client = createCurrentNotificationClient(async () => response({ unread: 127, items: [{ id: "1", isRead: false }] }));
  assert.equal((await client.list()).pageInfo.unreadCount, 127);
  assert.equal((await client.bell()).unreadCount, 127);
  const zero = createCurrentNotificationClient(async () => ({ myNotificationUnreadCount: { count: 0 } }));
  assert.equal(await zero.unreadCount(), 0);
});

test("bell requests only unread current-user notifications", async () => {
  let calls = 0;
  const client = createCurrentNotificationClient(async (query, variables) => {
    calls++; assert.match(query, /myNotifications/); assert.match(query, /myNotificationUnreadCount/);
    assert.doesNotMatch(query, /adminFinanceNotifications|adminSupportTickets|adminOrderNotifications/);
    assert.equal(variables.filter.status, "UNREAD");
    return response({ unread: 8 });
  });
  assert.equal((await client.bell()).unreadCount, 8);
  assert.equal(calls, 1);
});

test("reading order/support items is persisted through the same feed mutation", async () => {
  for (const id of ["order-7", "support-ticket-5", "finance-9"]) {
    const client = createCurrentNotificationClient(async (query, variables) => {
      assert.match(query, /markNotificationRead/); assert.equal(variables.id, id);
      return { markNotificationRead: { success: true, notification: { id, isRead: true } } };
    });
    assert.equal((await client.markRead(id)).isRead, true);
  }
});

test("mark all affects the current user's whole feed rather than finance alone", async () => {
  const client = createCurrentNotificationClient(async (query) => {
    assert.match(query, /markAllMyNotificationsRead/); assert.doesNotMatch(query, /Finance/);
    return { markAllMyNotificationsRead: { success: true, updatedCount: 127, message: "Done" } };
  });
  assert.equal((await client.markAllRead()).count, 127);
});

test("request failures and malformed counts are not converted to zero", async () => {
  for (const value of [null, undefined, -1, "12", NaN]) {
    const client = createCurrentNotificationClient(async () => ({ myNotificationUnreadCount: { count: value } }));
    await assert.rejects(client.unreadCount(), /invalid notification count/);
  }
  const client = createCurrentNotificationClient(async () => { throw new Error("Network failed"); });
  await assert.rejects(client.unreadCount(), /Network failed/);
});

test("failed or mismatched read responses never report success", async () => {
  for (const payload of [{ success: false }, { success: true, notification: { id: "wrong", isRead: true } }, { success: true, notification: { id: "1", isRead: false } }]) {
    const client = createCurrentNotificationClient(async () => ({ markNotificationRead: payload }));
    await assert.rejects(client.markRead("1"), /Unable to mark/);
  }
});

test("cursor pages preserve the global unread count independently of the page size", async () => {
  const client = createCurrentNotificationClient(async (_, variables) => variables.after === null
    ? response({ unread: 80, items: [{ id: "first" }], cursor: "next", hasNextPage: true })
    : response({ unread: 80, items: [{ id: "second" }] }));
  const result = await client.list({ page: 2, pageSize: 1, status: "READ" });
  assert.equal(result.items[0].id, "second"); assert.equal(result.pageInfo.unreadCount, 80);
});

test("repeated cursors cannot loop while loading a numbered page", async () => {
  const client = createCurrentNotificationClient(async () => response({ cursor: "same", hasNextPage: true }));
  await assert.rejects(client.list({ page: 3 }), /did not advance/);
});

test("All notifications use the documented ALL status", async () => {
  for (const status of [null, "", "ALL"]) {
    const client = createCurrentNotificationClient(async (_, variables) => {
      assert.deepEqual(variables.filter, { status: "ALL" });
      return response({ items: [{ id: "visible" }] });
    });
    assert.equal((await client.list({ status })).items[0].id, "visible");
  }
});

test("search and type preserve the documented active feed status", async () => {
  const client = createCurrentNotificationClient(async (_, variables) => {
    assert.deepEqual(variables.filter, { status: "ALL", search: "order", type: "ORDER_UPDATED" });
    return response();
  });
  await client.list({ search: " order ", type: "ORDER_UPDATED" });
});

test("confirmed empty inbox with nonzero unread count is an inconsistency, not a filtered empty state", () => {
  const info = { totalItems: 0, unreadCount: 10 };
  assert.equal(hasNotificationFeedMismatch(info), true);
  assert.equal(hasNotificationFeedMismatch(info, { status: "UNREAD" }), true);
  for (const filters of [{ status: "READ" }, { status: "ARCHIVED" }, { search: "invoice" }, { type: "ORDER_UPDATED" }]) assert.equal(hasNotificationFeedMismatch(info, filters), false);
  assert.equal(hasNotificationFeedMismatch({ totalItems: 0, unreadCount: 0 }), false);
});


test("archive and restore persist through unified mutations", async () => {
 const calls=[];const client=createCurrentNotificationClient(async (query,variables)=>{calls.push(variables.id);return query.includes("unarchiveNotification")?{unarchiveNotification:{success:true,message:"Restored"}}:{archiveNotification:{success:true,message:"Archived"}};});
 assert.equal((await client.archive("56")).message,"Archived");assert.equal((await client.unarchive("56")).message,"Restored");assert.deepEqual(calls,["56","56"]);
});
test("archive and restore failures never report success",async()=>{
 const client=createCurrentNotificationClient(async()=>({archiveNotification:{success:false,message:"Denied"},unarchiveNotification:{success:false,message:"Denied"}}));
 await assert.rejects(client.archive("56"),/Denied/);await assert.rejects(client.unarchive("56"),/Denied/);
});
