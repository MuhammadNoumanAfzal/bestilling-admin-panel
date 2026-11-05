export function selectNotificationAlert({items,knownIds,primed,unreadCount,previousUnreadCount,allowToast}) {
 if (!allowToast || !items.length) return null;
 const unseen=items.filter(item=>!knownIds.has(item.id));
 if (!primed) return unreadCount>0 ? unseen[0] || items[0] : null;
 if (unseen.length) return unseen.find(item=>/SUPPORT|TICKET/i.test(item.type || item.entityType || "")) || unseen[0];
 return unreadCount>previousUnreadCount ? items[0] : null;
}
