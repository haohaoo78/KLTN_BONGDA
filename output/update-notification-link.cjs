const fs=require('node:fs'),p='apps/web-client/src/components/NotificationsPanel.tsx';
let source=fs.readFileSync(p,'utf8');
source=source.replace('<p>{detail.body}</p>','<p>{detail.body}</p>{relatedMatchPath(detail)?<a className="text-button" href={relatedMatchPath(detail)!}>Xem trận liên quan</a>:null}');
fs.writeFileSync(p,source);
