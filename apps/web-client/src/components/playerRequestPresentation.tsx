import type { ReactNode } from 'react';
import { playerPositionLabel } from '../utils/playerSchedulePresentation';

export function requestProfileValue(key:string,value?:string|null) {
  if(!value)return 'Chưa cập nhật';
  if(key==='playingPosition')return playerPositionLabel(value);
  if(key==='gender')return ({MALE:'Nam',FEMALE:'Nữ',OTHER:'Khác'} as Record<string,string>)[value]??value;
  if(key==='dominantFoot')return ({LEFT:'Trái',RIGHT:'Phải',BOTH:'Hai chân'} as Record<string,string>)[value]??value;
  if(key==='heightCm')return `${value} cm`;
  if(key==='weightKg')return `${value} kg`;
  if(key==='birthDate'&&Number.isFinite(Date.parse(value)))return new Date(value).toLocaleDateString('vi-VN');
  return value;
}

export function requestDate(value?: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return 'Chưa ghi nhận';
  return new Date(value).toLocaleString('vi-VN', {dateStyle:'short', timeStyle:'short'});
}
export function matchesRequestSearch(query: string, ...values: Array<string | null | undefined>) {
  const normalize = (value:string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLocaleLowerCase('vi').trim();
  return !query.trim() || values.some(value => value && normalize(value).includes(normalize(query)));
}
export function RequestStatus({status,children}:{status:string;children:ReactNode}) {
  return <span className={`pr-status pr-status-${status.toLowerCase()}`}>{children}</span>;
}
export function RequestTimeline({events}:{events:Array<{label:string;at?:string|null;description?:string|null}>}) {
  return <ol className="pr-timeline" aria-label="Các mốc đã ghi nhận">{events.map((event,index)=><li key={index}><div><strong>{event.label}</strong>{event.at?<time dateTime={event.at}>{requestDate(event.at)}</time>:null}</div>{event.description?<p>{event.description}</p>:null}</li>)}</ol>;
}
