/** A spreadsheet-safe UTF-8 CSV of the currently filtered, authorized records. */
export function reportCsv(rows:Array<Array<string|number|null|undefined>>):string{
 const cell=(v:string|number|null|undefined)=>{let text=String(v??'');if(/^[\s\uFEFF]*[=+\-@]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';};
 return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
}
export function downloadReportCsv(filename:string,rows:Array<Array<string|number|null|undefined>>){
 const url=URL.createObjectURL(new Blob([reportCsv(rows)],{type:'text/csv;charset=utf-8;'})),a=document.createElement('a');
 a.href=url;a.download=filename;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function printAdministrationReport(){
 const source=document.querySelector('.step7-queue');if(!source)return;
 const root=document.createElement('div');root.id='step7-print-root';root.append(source.cloneNode(true));document.body.append(root);
 const clean=()=>{document.body.classList.remove('step7-printing');root.remove();};document.body.classList.add('step7-printing');window.addEventListener('afterprint',clean,{once:true});
 try{window.print();}finally{clean();window.removeEventListener('afterprint',clean);}
}
