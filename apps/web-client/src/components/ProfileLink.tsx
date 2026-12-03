import type {ReactNode} from 'react';
export const PROFILE_OPEN_EVENT='sanco:open-profile';
export type ProfileTarget={kind:'players'|'teams';id:string;tab?:string};
export function profileHref(kind:ProfileTarget['kind'],id:string,tab?:string){
 const url=new URL(typeof window==='undefined'?'http://localhost/':window.location.href);
 url.searchParams.set('profile',kind);url.searchParams.set('profileId',id);if(tab)url.searchParams.set('profileTab',tab);else url.searchParams.delete('profileTab');
 return url.pathname+url.search;
}
export function ProfileLink({kind,id,tab,children,className=''}:{kind:ProfileTarget['kind'];id:string|null|undefined;tab?:string;children:ReactNode;className?:string}){
 if(!id)return <>{children}</>;
 return <a className={`sport-profile-link ${className}`} href={profileHref(kind,id,tab)} onClick={event=>{
  event.stopPropagation();if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();window.dispatchEvent(new CustomEvent(PROFILE_OPEN_EVENT,{detail:{kind,id,tab}}));
 }}>{children}</a>;
}
