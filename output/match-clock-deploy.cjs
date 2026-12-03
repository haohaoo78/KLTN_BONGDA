const fs=require('node:fs/promises'),path=require('node:path'),{execFileSync}=require('node:child_process'),crypto=require('node:crypto');
const {createContext}=require('../scripts/system-test-data/runtime.cjs');
const hash=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const runtimeEnv=container=>[...container.Config.Env].sort();
async function rows(ctx){const r=await ctx.sql('sfl_match',`SELECT m.id,m.status,c.phase,c.elapsed_seconds,c.total_elapsed_seconds,c.elapsed_milliseconds,c.total_elapsed_milliseconds,c.is_running,c.started_at,c.version,c.added_time_seconds,c.interruption_kind,(SELECT COUNT(*)::int FROM match_events e WHERE e.match_id=m.id AND e.voided_at IS NULL) AS event_count,(SELECT COUNT(*)::int FROM lineups l WHERE l.match_id=m.id) AS lineup_count FROM matches m LEFT JOIN match_clock_states c ON c.match_id=m.id WHERE m.tournament_id=$1 ORDER BY m.id`,[ctx.state.tournaments.TEST04.id]);return r.rows??r;}
(async()=>{const ctx=await createContext(process.cwd(),{runId:'20261203035233710',resume:true});try{
 const names=['auth-service','organization-service','tournament-service','match-service','notification-service','api-gateway','postgres','redis','web-client'],before={};
 const inspect=async id=>JSON.parse(await ctx.docker(['inspect',id],{sensitive:true}))[0];
 for(const name of names){const id=(await ctx.docker(['compose','ps','-q',name])).trim();if(!id)throw Error(`Required Docker service is not running: ${name}`);before[name]=await inspect(id);}
 const beforeRows=await rows(ctx),activeBefore=beforeRows.filter(row=>row.status==='IN_PROGRESS'),pin=`sfl/match-clock-recovery:${Date.now()}`;
 await ctx.docker(['image','tag',before['match-service'].Image,pin],{sensitive:true});
 const webPin=`sfl/match-clock-web-recovery:${Date.now()}`;await ctx.docker(['image','tag',before['web-client'].Image,webPin],{sensitive:true});
 const bootstrap=execFileSync(process.execPath,['scripts/system-test-data/bootstrap.cjs'],{cwd:ctx.root,encoding:'utf8',windowsHide:true}).split(/\r?\n/).find(line=>line.startsWith('BOOTSTRAP_CONFIG '))?.slice(17);
 if(!bootstrap||bootstrap==='NONE')throw Error('The current Docker runtime environment snapshot is required.');
 const args=['compose','-f','docker-compose.yml','-f',bootstrap,'--profile','apps'];
 ctx.log('Building the match-service and web-client images.');
 await ctx.docker([...args,'build','match-service','web-client'],{sensitive:true,timeout:1800000});
 ctx.log('Applying the versioned Match database migration.');
 await ctx.docker([...args,'run','--rm','--no-deps','--pull','never','match-migrate'],{sensitive:true,timeout:600000});
 const migration=await ctx.sql('sfl_match',"SELECT version,name FROM sfl_schema_migrations WHERE version=2009");
 if(!(migration.rows??migration).length)throw Error('Match migration 2009 did not commit.');
 ctx.log('Recreating only match-service and web-client.');
 await ctx.docker([...args,'up','-d','--no-build','--no-deps','--pull','never','--force-recreate','--wait','match-service','web-client'],{sensitive:true,timeout:180000});
 const after={};for(const name of names)after[name]=await inspect(before[name].Name.slice(1));
 for(const name of names){if(hash(runtimeEnv(after[name]))!==hash(runtimeEnv(before[name])))throw Error(`Unexpected runtime configuration change: ${name}`);if(!['match-service','web-client'].includes(name)&&(after[name].Id!==before[name].Id||after[name].Image!==before[name].Image))throw Error(`Unexpected container replacement: ${name}`);}
 const afterRows=await rows(ctx),clockPublic=await ctx.api(null,'GET',`/matches/${activeBefore[0]?.id??beforeRows[0]?.id}/live-state`).catch(()=>null);
 const liveList=await ctx.api(null,'GET','/matches/live').catch(()=>null);
 const evidence={deployed:true,verifiedAt:new Date().toISOString(),recreated:['match-service','web-client'],runtimeEnvironmentsUnchanged:true,otherContainersUnchanged:names.filter(name=>!['match-service','web-client'].includes(name)).every(name=>before[name].Id===after[name].Id),migration:{version:2009,name:(migration.rows??migration)[0].name},test04RowsBefore:beforeRows,test04RowsAfter:afterRows,test04RowsUnchanged:hash(beforeRows)===hash(afterRows),activeMatchId:activeBefore[0]?.id??null,publicClockStatus:clockPublic?.match?.status??null,publicClockFields:clockPublic?.clock?{phase:clockPublic.clock.phase,elapsedSeconds:clockPublic.clock.elapsedSeconds,totalElapsedSeconds:clockPublic.clock.totalElapsedSeconds,displayElapsedSeconds:clockPublic.clock.displayElapsedSeconds,periodBaseSeconds:clockPublic.clock.periodBaseSeconds,nominalPeriodSeconds:clockPublic.clock.nominalPeriodSeconds,addedTimeDeclaredAt:clockPublic.clock.addedTimeDeclaredAt,interruption:clockPublic.clock.interruption,interruptionSummary:clockPublic.clock.interruptionSummary,connectedEventCursor:clockPublic.realtimeCursor}:null,liveListFields:liveList?.items?.find(item=>item.id===activeBefore[0]?.id)?Object.fromEntries(['id','status','clockPhase','elapsedSeconds','clockDisplaySeconds','clockBreakRemainingSeconds','addedTimeSeconds','addedTimeDeclared','interruptionReason'].map(key=>[key,liveList.items.find(item=>item.id===activeBefore[0]?.id)[key]])):null};
 const dir=path.join(ctx.root,'output/match-clock');await fs.mkdir(dir,{recursive:true});await fs.writeFile(path.join(dir,'deploy.json'),JSON.stringify(evidence,null,2));console.log(JSON.stringify({deployed:evidence.deployed,migration:evidence.migration,recreated:evidence.recreated,otherContainersUnchanged:evidence.otherContainersUnchanged,test04RowsUnchanged:evidence.test04RowsUnchanged,activeMatchId:evidence.activeMatchId,clockPhase:evidence.publicClockFields?.phase}));
}finally{await ctx.closePools();}})().catch(error=>{console.error(error.message);process.exitCode=1;});
