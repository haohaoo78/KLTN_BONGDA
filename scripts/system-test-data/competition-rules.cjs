"use strict";
function assertPreparedRules(tournament,supplement,expected){
 const fail=message=>{throw Error('[official-demo/rules] '+message);};
 if(!tournament.rules?.publishedVersion||!tournament.rules.publishedAt)fail('Base regulation is not published');
 if(supplement?.status!=='PUBLISHED'||!supplement.publishedAt||supplement.baseRegulationVersion!==tournament.rules.publishedVersion)fail('Published supplement does not match base regulation');
 if(supplement.tournamentId!==tournament.id)fail('Supplement belongs to another tournament');
 const snapshot=supplement.baseSnapshot;
 if(snapshot?.regulationVersion!==tournament.rules.publishedVersion||snapshot.competitionFormat!==tournament.competitionFormat||snapshot.footballFormat!==tournament.footballFormat)fail('Supplement has an incompatible captured base');
 for(const [key,value]of Object.entries(expected.values))if(supplement.rules?.values?.[key]!==value)fail('Missing or inconsistent rule: '+key);
 if(supplement.rules?.lawCode!==expected.lawCode)fail('Rulebook does not match the declared competition');
 if(tournament.rules.matchDurationMinutes!==expected.values.periods*expected.values.periodMinutes)fail('Period duration disagrees with base regulation');
 return {regulationVersion:tournament.rules.publishedVersion,supplementId:supplement.id,supplementRevision:supplement.revision,competitionFormat:tournament.competitionFormat,checkedKeys:Object.keys(expected.values)};
}
module.exports={assertPreparedRules};
