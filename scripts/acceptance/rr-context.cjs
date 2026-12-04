"use strict";
const path=require('node:path'),fs=require('node:fs/promises');
const {createContext}=require('../system-test-data/runtime.cjs');
async function main(){const root=path.resolve(__dirname,'../..'),c=await createContext(root,{runId:'20261203162011685',resume:true});try{
 const tid=c.state.tournaments.TEST02.id,context=await c.api('btc','GET',`/tournaments/${tid}/schedules/context`);
 await fs.writeFile(path.join(root,'output/acceptance-20261204/C04-C05-TEST02-schedule-context.json'),JSON.stringify(context,null,2));
 console.log(JSON.stringify({fixtureCount:context.fixtures?.length,scheduleCount:context.schedules?.length,groupTiming:context.resources?.groupTiming,knockoutTiming:context.resources?.knockoutTiming,minimumRest:context.resources?.minimumTeamRestMinutes,sampleSchedule:context.schedules?.[0],sampleFixture:context.fixtures?.[0]},null,2));
}finally{await c.closePools();}}
module.exports={main};
