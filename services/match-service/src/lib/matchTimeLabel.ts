/** Human-readable deadlines use the tournament UI's Vietnam time, independent of container TZ. */
export function matchTimeLabel(value:number|string|Date):string {
 const date=value instanceof Date?value:new Date(value);
 return date.toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
}
