import {useEffect,useState} from 'react';
import {apiFetch} from '../api/client';
import {ProfileLink} from './ProfileLink';
export function MyAchievementLink(){
 const [playerId,setPlayerId]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let active=true;apiFetch<{playerId:string|null}>('/players/my-sport-profile').then(r=>{if(active)setPlayerId(r.playerId??'')}).catch(()=>{if(active)setError('Chưa tải được liên kết hồ sơ thi đấu.')});return()=>{active=false}},[]);
 return playerId?<p><ProfileLink kind="players" id={playerId} tab="achievements" className="button button-secondary">Xem thành tích cá nhân</ProfileLink></p>:error?<p role="alert">{error}</p>:<p className="form-help">Hồ sơ thành tích sẽ xuất hiện khi có hồ sơ cầu thủ trong đội bóng.</p>;
}
