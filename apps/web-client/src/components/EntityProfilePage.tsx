import {useEffect,useState,type ReactNode} from 'react';
import {PlayerPublicProfile as EntityProfilePage} from './PlayerPublicProfile';
import {TeamPublicProfile} from './TeamPublicProfile';
import {PROFILE_OPEN_EVENT,profileHref,type ProfileTarget} from './ProfileLink';
import './sport-achievements.css';

function readTarget():ProfileTarget|null{const q=new URLSearchParams(window.location.search),kind=q.get('profile'),id=q.get('profileId');return id&&(kind==='players'||kind==='teams')?{kind,id,tab:q.get('profileTab')??undefined}:null}

export {EntityProfilePage};

/** A detail page inside the existing actor/guest shell, with a shareable URL.
 * Only read-only sporting data is rendered here. */
export function EntityProfileBoundary({children,canNavigate,onBlocked,routeKey}:{children:ReactNode;canNavigate:()=>boolean;onBlocked:()=>void;routeKey:string}){
 const [target,setTarget]=useState<ProfileTarget|null>(readTarget),[navigation,setNavigation]=useState(0);
 useEffect(()=>{setTarget(readTarget())},[routeKey]);
 useEffect(()=>{
  const open=(event:Event)=>{if(!canNavigate()){onBlocked();return;}const next=(event as CustomEvent<ProfileTarget>).detail;
   window.history.pushState({...window.history.state, returnFromProfile: next.kind === 'teams' || readTarget()?.kind === 'teams'},'',profileHref(next.kind,next.id,next.tab));setTarget(next);setNavigation(v=>v+1);window.scrollTo({top:0});};
  const pop=()=>{setTarget(readTarget());setNavigation(v=>v+1)};window.addEventListener(PROFILE_OPEN_EVENT,open);window.addEventListener('popstate',pop);
  return()=>{window.removeEventListener(PROFILE_OPEN_EVENT,open);window.removeEventListener('popstate',pop)};
 },[canNavigate,onBlocked]);
 const close=()=>{if(window.history.state?.returnFromProfile){window.history.back();return;}const url=new URL(window.location.href);for(const key of ['profile','profileId','profileTab'])url.searchParams.delete(key);if(target?.kind==='teams' && url.pathname==='/'){ url.searchParams.set('section','teams'); window.history.replaceState({...window.history.state,section:'teams'},'',url); window.dispatchEvent(new PopStateEvent('popstate',{state:window.history.state})); window.scrollTo(0,0); return; }window.history.pushState(window.history.state,'',url.pathname+url.search);setTarget(null)};
 const profileKey=target ? `${target.kind}:${target.id}:${navigation}` : '';
 return target?.kind==='teams' ? <TeamPublicProfile key={profileKey} teamId={target.id} initialTab={target.tab} onBack={close}/> : target ? <EntityProfilePage key={profileKey} target={target} onBack={close}/> : <>{children}</>;
}
