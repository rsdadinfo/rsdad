"use strict";
const MAX=13034431;
const SKILLS="attack defence strength hitpoints ranged prayer magic cooking woodcutting fletching fishing firemaking crafting smithing mining herblore agility thieving slayer farming runecrafting hunter construction sailing".split(" ");
const $=id=>document.getElementById(id), fmt=n=>Math.round(n).toLocaleString("en-GB"), hours=n=>n.toLocaleString("en-GB",{maximumFractionDigits:1})+"h";
const label=s=>s==="runecrafting"?"Runecraft":s[0].toUpperCase()+s.slice(1);
function show(p,rates){
 const skills=p.latestSnapshot?.data?.skills;
 if(!skills)throw Error("No tracked XP snapshot. Update your profile on Wise Old Man first.");
 $("name").textContent=p.displayName||p.username;
 $("account").textContent=(p.type||"Unknown account").replaceAll("_"," ")+" · Latest tracked profile";
 $("snapshot").textContent="Snapshot: "+new Date(p.latestSnapshot.createdAt).toLocaleString("en-GB");
 const ttm=typeof p.ttm==="number"&&p.ttm>=0?p.ttm:null;
 $("ehp").textContent=ttm===null?"Unavailable":hours(ttm);
 let total=0,missing=[],covered=0,maxed=0;
 const body=$("rows");body.replaceChildren();
 for(const s of SKILLS){
  const stat=skills[s]??(s==="runecrafting"?skills.runecraft:undefined),xp=stat?.experience,level=stat?.level,m=rates[s];
  const valid=typeof xp==="number"&&xp>=0;
  const left=valid?Math.max(0,MAX-xp):null;
  let method="Not covered yet",rate="—",time="—";
  if(left===0){maxed++;method="Complete";time="0h";}
  else if(left!==null&&m&&level>=m.minLevel&&m.xpPerHour>0){const h=left/m.xpPerHour;total+=h;covered++;method=m.method;rate=fmt(m.xpPerHour);time=hours(h);}
  else{missing.push(label(s));if(!valid)method="XP unavailable";else if(m)method="Requires level "+m.minLevel;}
  const tr=document.createElement("tr");if(left===0)tr.className="complete";
  for(const value of [label(s),level??"—",valid?fmt(xp):"—",left===null?"—":fmt(left),method,rate,time]){const td=document.createElement("td");td.textContent=value;tr.append(td);}
  body.append(tr);
 }
 $("dhp").textContent=hours(total)+(missing.length?"*":"");
 $("coverage").textContent=missing.length?"Partial estimate · "+covered+" skills covered":maxed+"/24 skills maxed";
 $("tax").textContent=missing.length||ttm===null||ttm===0?"—":((total/ttm-1)*100).toFixed(0)+"%";
 $("notice").textContent=missing.length?"*Partial total only. No estimate for: "+missing.join(", ")+".":"All unfinished skills covered. Rates are provisional; Dad Tax is a comparison, not a guaranteed outcome.";
 $("results").hidden=false;
}
$("lookup").addEventListener("submit",async e=>{
 e.preventDefault();const name=$("username").value.trim();if(!name)return;
 const button=e.currentTarget.querySelector("button");button.disabled=true;$("results").hidden=true;$("status").textContent="Looking up player…";
 try{
 const [res,config]=await Promise.all([fetch("https://api.wiseoldman.net/v2/players/"+encodeURIComponent(name)),fetch("data/training-methods.json")]);
 if(res.status===404)throw Error("Player not found. Track the account on Wise Old Man first.");
 if(res.status===429)throw Error("Wise Old Man rate limit reached. Try again later.");
 if(!res.ok||!config.ok)throw Error("Unable to load player or training rates.");
 show(await res.json(),await config.json());$("status").textContent="";
 }catch(err){$("status").textContent=err.message+" You can update your profile at wiseoldman.net.";}
 finally{button.disabled=false;}
});