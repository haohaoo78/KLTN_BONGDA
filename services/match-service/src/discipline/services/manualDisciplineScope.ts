import type {EffectiveMatchRules} from '@sfl/shared';
import {AppError} from '../../lib/errors';
/** Freeze the published scope; it is never selected or widened by client input. */
export function manualDisciplineScope(rules:EffectiveMatchRules,stage:string|null){
 const scope=rules.rules.values.disciplineScope;
 if(!['STAGE','TOURNAMENT'].includes(String(scope))||scope==='STAGE'&&!stage)throw new AppError(409,'Điều lệ chưa xác định phạm vi thi hành án có cấu trúc.','DISCIPLINE_RULES_UNDEFINED');
 return {scopeStage:scope==='STAGE'?stage:null,ruleSnapshot:{scope,baseVersion:rules.base.regulationVersion,supplementId:rules.supplement?.id??null,concurrentSanctions:rules.rules.values.concurrentSanctions??null,starts:rules.rules.values.suspensionStarts??null}};
}
