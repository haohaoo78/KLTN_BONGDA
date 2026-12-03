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
};
async function main(){const name=process.argv[2],step=steps[name];if(!step)throw Error('Unknown acceptance step. Allowed: '+Object.keys(steps).join(', '));
 if(step.mutates&&!process.argv.includes('--execute'))throw Error('This case changes the four authorized tournaments; explicit --execute is required.');
 await require(step.module).main();}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
