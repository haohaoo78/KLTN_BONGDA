"use strict";
// PostgreSQL DATE is a calendar value. node-postgres parses it as local midnight;
// UTC ISO conversion can therefore move it to the preceding calendar date.
function postgresDateOnly(value){
 if(value instanceof Date){if(!Number.isFinite(value.getTime()))throw Error("Invalid PostgreSQL calendar date");return`${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,"0")}-${String(value.getDate()).padStart(2,"0")}`;}
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error("Expected PostgreSQL DATE text (YYYY-MM-DD)");return value;
}
// A timestamp is an instant; schedule calendar dates use the competition zone.
function hoChiMinhDate(value){
 const date=value instanceof Date?value:new Date(value);if(!Number.isFinite(date.getTime()))throw Error("Invalid competition timestamp");
 const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date).map(p=>[p.type,p.value]));
 return`${parts.year}-${parts.month}-${parts.day}`;
}
module.exports={postgresDateOnly,hoChiMinhDate};
