"use strict";
const fs=require('node:fs/promises');
const retryable=new Set(['UNKNOWN','EBUSY','EPERM','EACCES','ETXTBSY']);
async function writeDocumentFile(file,text,options={}){
 const io=options.fs??fs,wait=options.wait??(ms=>new Promise(resolve=>setTimeout(resolve,ms)));
 const temp=file+`.writing-${process.pid}`;
 try{
  for(let attempt=0;;attempt++){
   try{await io.writeFile(temp,text,'utf8');await io.rename(temp,file);return;}
   catch(error){if(!retryable.has(error.code)||attempt>=6)throw error;await wait(Math.min(250*2**attempt,4000));}
  }
 }finally{await io.unlink(temp).catch(()=>{});}
}
module.exports={writeDocumentFile};
