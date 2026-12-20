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
 const body=$("rows");body.replaceChildren();
 const selections=[];
 for(const s of SKILLS){
  const stat=skills[s]??(s==="runecrafting"?skills.runecraft:undefined),xp=stat?.experience,level=stat?.level;
  const valid=typeof xp==="number"&&xp>=0;
  const left=valid?Math.max(0,MAX-xp):null;
  const all=Array.isArray(rates[s])?rates[s]:rates[s]?[rates[s]]:[];
  const eligible=all.filter(m=>level>=m.minLevel&&Number.isFinite(m.xpPerHour)&&m.xpPerHour>0&&Object.entries(m.minOtherLevels||{}).every(([skill,min])=>skills[skill]?.level>=min));
  const tr=document.createElement("tr");if(left===0)tr.className="complete";
  const cell=value=>{const td=document.createElement("td");td.textContent=value;tr.append(td);return td;};
  for(const v of [label(s),level??"—",valid?fmt(xp):"—",left===null?"—":fmt(left)])cell(v);
  const methodCell=cell(""),rateCell=cell("—"),timeCell=cell("—");
  const entry={s,left,eligible,choice:0,rateCell,timeCell};selections.push(entry);
  if(left===0){methodCell.textContent="Complete";timeCell.textContent="0h";}
  else if(left===null){methodCell.textContent="XP unavailable";}
  else if(!eligible.length){methodCell.textContent=all.length?"Requirements not met":"Not covered yet";}
  else {
   const detail=document.createElement("small");detail.className="method-detail";
   const updateDetail=()=>{
    const m=eligible[entry.choice];detail.replaceChildren();
    const description=[m.requirements,m.notes].filter(Boolean).join(" ");
    if(description)detail.append(document.createTextNode(description+" "));
    if(m.wikiSource){const a=document.createElement("a");a.href=m.wikiSource;a.target="_blank";a.rel="noopener noreferrer";a.textContent="Wiki";detail.append(a);}
    detail.hidden=!detail.textContent;
   };
   if(eligible.length>1){
    const select=document.createElement("select");select.setAttribute("aria-label",label(s)+" training method");select.className="method-select";
    eligible.forEach((m,i)=>{const option=document.createElement("option");option.value=String(i);option.textContent=m.method;select.append(option);});
    select.addEventListener("change",()=>{entry.choice=Number(select.value);updateDetail();recalculate();});
    methodCell.append(select);
   }else{const name=document.createElement("span");name.textContent=eligible[0].method;methodCell.append(name);}
   methodCell.append(detail);updateDetail();
  }
  body.append(tr);
 }
 function recalculate(){
  let total=0,missing=[],covered=0,maxed=0;
  for(const entry of selections){
   const {s,left,eligible,choice,rateCell,timeCell}=entry;
   if(left===0){maxed++;continue;}
   const m=eligible[choice];
   if(left===null||!m){missing.push(label(s));continue;}
   const h=left/m.xpPerHour;total+=h;covered++;rateCell.textContent=fmt(m.xpPerHour);timeCell.textContent=hours(h);
  }
  $("dhp").textContent=covered||!missing.length?hours(total)+(missing.length?"*":""):"—";
  $("coverage").textContent=missing.length?"Partial estimate · "+covered+" skills covered":maxed+"/24 skills maxed";
  $("tax").textContent=missing.length||ttm===null||ttm===0?"—":((total/ttm-1)*100).toFixed(0)+"%";
  $("notice").textContent=missing.length?"*Partial total only. No estimate for: "+missing.join(", ")+".":"All unfinished skills covered. Rates are provisional; Dad Tax is a comparison, not a guaranteed outcome.";
 }
 recalculate();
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