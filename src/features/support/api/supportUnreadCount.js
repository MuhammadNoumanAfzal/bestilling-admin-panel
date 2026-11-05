export async function countUnreadSupportMessages(fetchPage) {
 let page=1,total=0;const seen=new Set();
 while(true) {
  const result=await fetchPage(page);
  if(!Array.isArray(result?.items)||!result.pageInfo)throw Error("Unable to load support unread count.");
  let added=0;
  for(const item of result.items){if(!item?.id||seen.has(String(item.id)))continue;seen.add(String(item.id));added++;
   const value=Number(item.unreadAdminCount);if(!Number.isSafeInteger(value)||value<0)throw Error("Invalid support unread count.");total+=value;
  }
  if(!result.pageInfo.hasNextPage)return total;
  if(!added)throw Error("Support pagination did not advance.");
  page++;
 }
}
