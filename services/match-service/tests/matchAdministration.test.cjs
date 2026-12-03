const test=require('node:test'),assert=require('node:assert/strict');
process.env.DATABASE_URL='postgresql://unused@127.0.0.1:1/admin_unit';process.env.SCHEDULING_DATABASE_URL=process.env.DATABASE_URL;process.env.DISCIPLINE_DATABASE_URL=process.env.DATABASE_URL;
const {administrationActions,actionPolicyReady,lineupNoShowForfeitPolicyReady,forfeitIncidentEligible}=require('../dist/repositories/matchAdministrationRepository');
test('administrative decisions respect match outcome and hold state',()=>{
 assert.deepEqual(administrationActions('IN_PROGRESS','FIRST_HALF',false),['SUSPEND','POSTPONE','CANCEL','RECOGNIZE','FORFEIT','REQUEST_EVIDENCE','DISMISS']);
 assert.deepEqual(administrationActions('POSTPONED','FIRST_HALF',false,'POSTPONED'),['CONTINUE','REPLAY','CANCEL','RECOGNIZE','FORFEIT','REQUEST_EVIDENCE','DISMISS']);
 assert.deepEqual(administrationActions('POSTPONED','FIRST_HALF',false,'REPLAY_REQUIRED'),['REQUEST_EVIDENCE','DISMISS']);
 assert.deepEqual(administrationActions('FINISHED','ENDED',false),['RECOGNIZE','REQUEST_EVIDENCE','DISMISS']);
 assert.deepEqual(administrationActions('VERIFIED','ENDED',true),['REQUEST_EVIDENCE','DISMISS']);
 assert.deepEqual(administrationActions('CANCELLED','NOT_STARTED',false),['REQUEST_EVIDENCE','DISMISS']);
});
test('administrative decisions stay unavailable until the published rules declare their own policy',()=>{
 const rules={rules:{values:{forfeitPolicy:null,forfeitWinnerScore:null,forfeitLoserScore:null,cancelledMatchPolicy:null,matchInterruptionPolicy:null,matchCancellationPolicy:null,resultRecognitionPolicy:null}},missing:{FINALIZE:['result authority']}};
 for(const action of ['POSTPONE','SUSPEND','CONTINUE','REPLAY','CANCEL','RECOGNIZE','FORFEIT'])assert.equal(actionPolicyReady(action,rules),false,action+' must not be inferred');
 rules.rules.values.matchInterruptionPolicy='Điều lệ mô tả thẩm quyền hoãn, tạm dừng, tiếp tục và đá lại.';
 rules.rules.values.matchCancellationPolicy='Điều lệ mô tả thẩm quyền hủy trận.';rules.rules.values.cancelledMatchPolicy='EXCLUDE_FROM_COMPETITION';
 rules.rules.values.resultRecognitionPolicy='Quy trình điều lệ công nhận kết quả hành chính.';rules.missing.FINALIZE=[];
 rules.rules.values.forfeitPolicy='WALKOVER';rules.rules.values.forfeitWinnerScore=2;rules.rules.values.forfeitLoserScore=0;
 for(const action of ['POSTPONE','SUSPEND','CONTINUE','REPLAY','CANCEL','RECOGNIZE','FORFEIT'])assert.equal(actionPolicyReady(action,rules),true,action+' is explicitly declared');
 assert.equal(actionPolicyReady('REQUEST_EVIDENCE',rules),true);
});
test('no-lineup forfeiture requires its own published, explicit 0–3 rule',()=>{
 const rules={supplement:null,rules:{values:{noLineupForfeitPolicy:null,forfeitPolicy:'WALKOVER',forfeitWinnerScore:3,forfeitLoserScore:0}},base:{rules:{forfeitPolicy:'WALKOVER',forfeitWinnerScore:3,forfeitLoserScore:0}}};
 assert.equal(lineupNoShowForfeitPolicyReady(rules),false);
 rules.supplement={status:'DRAFT'};rules.rules.values.noLineupForfeitPolicy='FORFEIT_0_3';
 assert.equal(lineupNoShowForfeitPolicyReady(rules),false);
 rules.supplement.status='PUBLISHED';
 assert.equal(lineupNoShowForfeitPolicyReady(rules),true);
 assert.equal(actionPolicyReady('FORFEIT',rules),true);
});
test('forfeit decisions require a matching incident category',()=>{
 for(const kind of ['LATE_ARRIVAL','TEAM_ABSENT','INSUFFICIENT_PLAYERS','LINEUP_NOT_SUBMITTED','WITHDRAWAL'])assert.equal(forfeitIncidentEligible(kind),true,kind);
 for(const kind of ['WEATHER','VENUE_UNSAFE','SECURITY','REGULATION_VIOLATION','OTHER'])assert.equal(forfeitIncidentEligible(kind),false,kind);
});
