"use strict";
// Fixed, bounded entry point: no arbitrary modules, shell commands, seed or reset.
const steps={
 baseline:{module:'./baseline.cjs'},
 'publication-check':{module:'./publication-check.cjs'},
 'final-workspaces':{module:'./final-workspaces.cjs'},
 'final-squads':{module:'./final-squads.cjs',mutates:true},
 'final-preparation':{module:'./final-preparation.cjs',mutates:true},
 'final-correction':{module:'./final-correction.cjs',mutates:true},
 'final-ready':{module:'./final-ready.cjs',mutates:true},
 'final-clock-first':{module:'./final-clock-first.cjs',mutates:true},
 'final-clock-second':{module:'./final-clock-second.cjs',mutates:true},
 'final-report':{module:'./final-report.cjs',mutates:true},
 'final-complaint':{module:'./final-complaint.cjs',mutates:true},
 'final-incident':{module:'./final-incident.cjs',mutates:true},
 'final-completion':{module:'./final-completion.cjs',mutates:true},
 'prepare-remaining':{module:'./prepare-remaining.cjs',mutates:true},
 'rules-recheck':{module:'./rules-recheck.cjs',mutates:true},
 'rr-context':{module:'./rr-context.cjs'},
 'rr-crews-context':{module:'./rr-crews-context.cjs'},
 'rr-crew-permissions':{module:'./rr-crew-permissions.cjs',mutates:true},
 'rr-crew-prepare':{module:'./rr-crew-prepare.cjs',mutates:true},
 'rr-crew-live':{module:'./rr-crew-live.cjs',mutates:true},
 'rr-crew-finish':{module:'./rr-crew-finish.cjs',mutates:true},
 'rr-fourth-ui-prepare':{module:'./rr-fourth-ui-prepare.cjs',mutates:true},
 'rr-ui-report-audit':{module:'./rr-ui-report-audit.cjs'},
 'rr-correction-audit':{module:'./rr-correction-audit.cjs'},
 'rr-complaint-audit':{module:'./rr-complaint-audit.cjs'},
 'rr-accepted-appeal':{module:'./rr-accepted-appeal.cjs',mutates:true},
 'rr-halftime-guard':{module:'./rr-halftime-guard.cjs',mutates:true},
};
async function main(){const name=process.argv[2],step=steps[name];if(!step)throw Error('Unknown acceptance step. Allowed: '+Object.keys(steps).join(', '));
 if(step.mutates&&!process.argv.includes('--execute'))throw Error('This case changes the four authorized tournaments; explicit --execute is required.');
 await require(step.module).main();}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
