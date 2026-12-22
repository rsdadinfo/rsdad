"use strict";
const MAX=13034431;
const LEVEL_XP=[0,0];
let points=0;
for(let level=1;level<99;level++){points+=Math.floor(level+300*Math.pow(2,level/7));LEVEL_XP[level+1]=Math.floor(points/4);}
const levelForXP=xp=>{let level=1;while(level<99&&xp>=LEVEL_XP[level+1])level++;return level;};
// Sum the XP in each future rate bracket, rather than extrapolating the initial rate.
function trainingHours(xp,target,method){
 const end=LEVEL_XP[target];
 if(xp>=end||method.passive)return 0;
 const startLevel=Math.max(levelForXP(xp),method.minLevel);
 const tiers=(method.rateTiers||[]).filter(t=>Number.isInteger(t.minLevel)&&t.minLevel>=1&&t.minLevel<=99&&Number.isFinite(t.xpPerHour)&&t.xpPerHour>0).sort((a,b)=>a.minLevel-b.minLevel);
 let rate=tiers.filter(t=>t.minLevel<=startLevel).at(-1)?.xpPerHour??method.xpPerHour;
 let cursor=xp,total=0;
 // For a locked method, apply its first available rate to pre-unlock XP as a planning assumption.
 for(const tier of tiers){
  if(tier.minLevel<=startLevel)continue;
  const boundary=LEVEL_XP[tier.minLevel];
  if(boundary>=end)break;
  total+=(boundary-cursor)/rate;
  cursor=boundary;rate=tier.xpPerHour;
 }
 return total+(end-cursor)/rate;
}
// A plus indicates a faster rate will be used before the selected target.
function startingRateLabel(xp,target,method){
 const startLevel=Math.max(levelForXP(xp),method.minLevel);
 const faster=(method.rateTiers||[]).some(t=>t.minLevel>startLevel&&t.minLevel<target&&Number.isFinite(t.xpPerHour)&&t.xpPerHour>method.xpPerHour);
 return Math.round(method.xpPerHour).toLocaleString("en-GB")+(faster?"+":"");
}
const SKILLS="attack defence strength hitpoints ranged prayer magic cooking woodcutting fletching fishing firemaking crafting smithing mining herblore agility thieving slayer farming runecrafting hunter construction sailing".split(" ");
const $=id=>document.getElementById(id), fmt=n=>Math.round(n).toLocaleString("en-GB"), hours=n=>n.toLocaleString("en-GB",{maximumFractionDigits:1})+"h";
const label=s=>s==="runecrafting"?"Runecraft":s[0].toUpperCase()+s.slice(1);
function normalizeSkill(stat){
 const rawXP=stat?.experience;
 if(Number.isFinite(rawXP)&&rawXP>=0)return {xp:rawXP,assumed:false};
 const reported=stat?.level;
 const level=Number.isInteger(reported)&&reported>=1?Math.min(99,reported):1;
 return {xp:LEVEL_XP[level],assumed:true};
}
// One shared fixed-position information bubble, outside the scrollable table.
const methodTip=document.createElement("div");
methodTip.id="method-tooltip";methodTip.className="method-tooltip";methodTip.setAttribute("role","tooltip");methodTip.hidden=true;document.body.append(methodTip);
let activeInfo=null,tipPinned=false;
function closeMethodTip(){
 if(activeInfo){activeInfo.setAttribute("aria-expanded","false");activeInfo.removeAttribute("aria-describedby");}
 activeInfo=null;tipPinned=false;methodTip.hidden=true;
}
function openMethodTip(button,description,pinned=false){
 if(activeInfo&&activeInfo!==button)closeMethodTip();
 activeInfo=button;tipPinned=pinned;methodTip.textContent=description;methodTip.hidden=false;
 button.setAttribute("aria-expanded","true");button.setAttribute("aria-describedby",methodTip.id);
 const r=button.getBoundingClientRect(),gap=8,w=methodTip.offsetWidth,h=methodTip.offsetHeight;
 methodTip.style.left=Math.max(gap,Math.min(r.left+r.width/2-w/2,window.innerWidth-w-gap))+"px";
 methodTip.style.top=Math.max(gap,Math.min(r.bottom+gap+h<=window.innerHeight?r.bottom+gap:r.top-h-gap,window.innerHeight-h-gap))+"px";
}
document.addEventListener("pointerdown",e=>{if(activeInfo&&!activeInfo.contains(e.target)&&!methodTip.contains(e.target))closeMethodTip();});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&activeInfo){closeMethodTip();e.preventDefault();}});
window.addEventListener("resize",closeMethodTip);
window.addEventListener("scroll",closeMethodTip,true);


// Column headings share the method information bubble.
for(const [id,description] of [["target-heading","Targets start at 99. Choose any level from your current level to 99. Set it to your current level to skip the skill."],["rate-heading","Starting XP rate. Hover or tap the + for future rate information. Dad Hours include those increases. Custom rates are fixed. Locked methods start at their unlock rate."],["hours-heading","Estimated hours to your target using your selected method, including faster rates as you level up. Locked methods assume the first available rate before unlocking."]]){
 const heading=$(id);
 heading.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"&&!(activeInfo===heading&&tipPinned))openMethodTip(heading,description);});
 heading.addEventListener("pointerleave",()=>{if(activeInfo===heading&&!tipPinned&&!heading.matches(":focus-visible"))closeMethodTip();});
 heading.addEventListener("focus",()=>{if(heading.matches(":focus-visible"))openMethodTip(heading,description);});
 heading.addEventListener("blur",()=>{if(activeInfo===heading)closeMethodTip();});
 heading.addEventListener("click",()=>{if(activeInfo===heading&&tipPinned)closeMethodTip();else openMethodTip(heading,description,true);});
}

// A styled listbox keeps locked text red even on browsers that ignore native option colours.
const methodMenu=document.createElement("div");
methodMenu.id="method-menu";methodMenu.className="method-menu";methodMenu.setAttribute("role","listbox");methodMenu.hidden=true;document.body.append(methodMenu);
let menuTrigger=null;
function closeMethodMenu(restore=false){
 if(menuTrigger){menuTrigger.setAttribute("aria-expanded","false");if(restore)menuTrigger.focus();}
 menuTrigger=null;methodMenu.hidden=true;methodMenu.replaceChildren();
}
function openMethodMenu(trigger,choices,choice,onSelect){
 closeMethodTip();closeMethodMenu();menuTrigger=trigger;trigger.setAttribute("aria-expanded","true");
 methodMenu.setAttribute("aria-label",trigger.getAttribute("aria-label")||"Training methods");
 const options=choices.map((c,i)=>{
  const option=document.createElement("button");option.type="button";option.className="method-option"+(c.locked?" locked-option":"");option.setAttribute("role","option");option.setAttribute("aria-selected",String(i===choice));option.textContent=c.method.method+(c.locked?" (Locked: "+c.unmet.join(", ")+")":"");option.tabIndex=-1;
  option.addEventListener("click",()=>{onSelect(i);closeMethodMenu(true);});
  methodMenu.append(option);return option;
 });
 methodMenu.hidden=false;
 const r=trigger.getBoundingClientRect(),gap=8,w=Math.min(Math.max(r.width,270),window.innerWidth-16);
 methodMenu.style.width=w+"px";methodMenu.style.left=Math.max(gap,Math.min(r.left,window.innerWidth-w-gap))+"px";
 const below=window.innerHeight-r.bottom-gap,above=r.top-gap;
 const down=below>=Math.min(220,methodMenu.scrollHeight)||below>=above;
 methodMenu.style.maxHeight=Math.max(48,Math.min(320,down?below:above))+"px";
 methodMenu.style.top=(down?r.bottom+4:Math.max(gap,r.top-methodMenu.offsetHeight-4))+"px";
 const initial=options[choice]||options[0];initial?.focus();initial?.scrollIntoView({block:"nearest"});
 methodMenu.onkeydown=e=>{const i=options.indexOf(document.activeElement);let next;
  if(e.key==="ArrowDown")next=(i+1)%options.length;
  else if(e.key==="ArrowUp")next=(i-1+options.length)%options.length;
  else if(e.key==="Home")next=0;else if(e.key==="End")next=options.length-1;
  else if(e.key==="Escape"){e.preventDefault();closeMethodMenu(true);return;}
  else if(e.key==="Tab"){closeMethodMenu(true);return;}else return;
  e.preventDefault();options[next].focus();options[next].scrollIntoView({block:"nearest"});
 };
}
document.addEventListener("pointerdown",e=>{if(menuTrigger&&!menuTrigger.contains(e.target)&&!methodMenu.contains(e.target))closeMethodMenu();});
window.addEventListener("resize",()=>closeMethodMenu());
window.addEventListener("scroll",e=>{if(!methodMenu.contains(e.target)&&e.target!==methodMenu)closeMethodMenu();},true);

function show(p,rates){
 closeMethodTip();closeMethodMenu();
 const skills=p.latestSnapshot?.data?.skills;
 if(!skills)throw Error("No XP snapshot available. Try again later.");
 $("name").textContent=p.displayName||p.username;
 $("account").textContent=(p.type||"Unknown account").replaceAll("_"," ")+" · Wise Old Man";
 $("snapshot").textContent="Last checked: "+new Date(p.updatedAt||p.latestSnapshot.createdAt).toLocaleString("en-GB");
 const ttm=typeof p.ttm==="number"&&p.ttm>=0?p.ttm:null;
 $("ehp").textContent=ttm===null?"Unavailable":hours(ttm);
 const body=$("rows");body.replaceChildren();
 const selections=[];
 const customToggle=$("custom-rates");customToggle.checked=false;
 for(const s of SKILLS){
  const stat=skills[s]??(s==="runecrafting"?skills.runecraft:undefined);
  const {xp,assumed}=normalizeSkill(stat);
  const valid=Number.isFinite(xp)&&xp>=0;
  const current=valid?levelForXP(xp):null;
  const level=current;
  const target=current===null?null:99;
  const left=valid?Math.max(0,LEVEL_XP[target]-xp):null;
  const all=Array.isArray(rates[s])?rates[s]:rates[s]?[rates[s]]:[];
  const choices=all.filter(m=>m.passive===true||(Number.isFinite(m.xpPerHour)&&m.xpPerHour>0)).map(m=>{
   const unmet=[];
   if(level<m.minLevel)unmet.push(label(s)+" "+m.minLevel);
   for(const [skill,min] of Object.entries(m.minOtherLevels||{})){
    const other=skills[skill]??(skill==="runecrafting"?skills.runecraft:undefined);
    if(levelForXP(normalizeSkill(other).xp)<min)unmet.push(label(skill)+" "+min);
   }
   const tier=(m.rateTiers||[]).filter(t=>t.minLevel<=Math.max(level,m.minLevel)).at(-1);
   const chosenRate=tier?{...m,xpPerHour:tier.xpPerHour}:m;
   return {method:chosenRate,unmet,locked:unmet.length>0};
  });
  const defaultChoice=choices.findIndex(c=>!c.locked);
  const tr=document.createElement("tr");if(current===99)tr.className="complete";
  const cell=value=>{const td=document.createElement("td");td.textContent=value;tr.append(td);return td;};
  for(const v of [label(s),current??"—",valid?fmt(xp)+(assumed?" (assumed)":""):"—"])cell(v);
  const targetCell=cell(""),xpCell=cell(left===null?"—":fmt(left));
  const methodCell=cell(""),rateCell=cell("—"),timeCell=cell("—");
  const rateWrap=document.createElement("span");rateWrap.className="rate-wrap";
  const rateValue=document.createElement("span");rateValue.textContent="—";
  const ratePlus=document.createElement("button");ratePlus.type="button";ratePlus.className="rate-plus";ratePlus.textContent="+";ratePlus.hidden=true;
  ratePlus.setAttribute("aria-label",label(s)+" — future XP rate increases");ratePlus.setAttribute("aria-expanded","false");
  let rateDescription="";
  ratePlus.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"&&rateDescription&&!(activeInfo===ratePlus&&tipPinned))openMethodTip(ratePlus,rateDescription);});
  ratePlus.addEventListener("pointerleave",()=>{if(activeInfo===ratePlus&&!tipPinned&&!ratePlus.matches(":focus-visible"))closeMethodTip();});
  ratePlus.addEventListener("focus",()=>{if(rateDescription&&ratePlus.matches(":focus-visible"))openMethodTip(ratePlus,rateDescription);});
  ratePlus.addEventListener("blur",()=>{if(activeInfo===ratePlus)closeMethodTip();});
  ratePlus.addEventListener("click",()=>{if(activeInfo===ratePlus&&tipPinned)closeMethodTip();else if(rateDescription)openMethodTip(ratePlus,rateDescription,true);});
  const rateInput=document.createElement("input");rateInput.type="number";rateInput.min="1";rateInput.step="1";rateInput.inputMode="numeric";rateInput.className="custom-rate-input";rateInput.hidden=true;
  rateInput.setAttribute("aria-label",label(s)+" custom XP per hour");
  rateWrap.append(rateValue,rateInput,ratePlus);rateCell.replaceChildren(rateWrap);
  const updateRate=(target,m,override,keepInput=false)=>{
   if(activeInfo===ratePlus)closeMethodTip();
   const editable=customToggle.checked&&current!==99&&!!m&&!m.passive;
   const value=current===99||!m||m.passive?"—":override!==undefined?fmt(override):startingRateLabel(xp,target,m);
   const increasing=value.endsWith("+");rateValue.textContent=increasing?value.slice(0,-1):value;
   rateValue.hidden=editable;rateInput.hidden=!editable;
   rateInput.classList.toggle("is-custom",override!==undefined);
   if(!keepInput){rateInput.value=editable?String(override??m.xpPerHour):"";rateInput.removeAttribute("aria-invalid");}
   rateCell.classList.toggle("custom-rate",override!==undefined);
   ratePlus.hidden=!increasing;rateDescription="";
   if(increasing){
    const next=(m.rateTiers||[]).find(t=>t.minLevel>Math.max(current,m.minLevel)&&t.minLevel<target&&t.xpPerHour>m.xpPerHour);
    rateDescription="XP/h increases as you level up. Dad Hours already include the higher rates."+(next?" Next: level "+next.minLevel+" — "+fmt(next.xpPerHour)+" XP/h.":"");
   }
  };
  const entry={s,xp,current,target,assumed,choices,choice:defaultChoice,xpCell,rateCell,timeCell,input:null,updateRate,customRates:new Map()};selections.push(entry);
  rateInput.addEventListener("input",()=>{
   const m=choices[entry.choice]?.method;
   if(!customToggle.checked||!m||m.passive||current===99)return;
   const raw=rateInput.value,n=Number(raw);
   if(raw===""||n===m.xpPerHour){entry.customRates.delete(entry.choice);rateInput.removeAttribute("aria-invalid");}
   else if(Number.isSafeInteger(n)&&n>0){entry.customRates.set(entry.choice,n);rateInput.removeAttribute("aria-invalid");}
   else {rateInput.setAttribute("aria-invalid","true");return;}
   recalculate(entry);
  });
  rateInput.addEventListener("blur",()=>recalculate());
  if(current!==null&&current<99){
   const input=document.createElement("input");input.type="number";input.min=String(current);input.max="99";input.step="1";input.value=String(target);input.className="goal-input";input.setAttribute("aria-label",label(s)+" target level");
   entry.input=input;targetCell.append(input);
   input.addEventListener("input",()=>{const n=input.valueAsNumber;if(Number.isInteger(n)&&n>=current&&n<=99){entry.target=n;recalculate();}});
   input.addEventListener("change",()=>{const n=input.valueAsNumber;entry.target=Number.isFinite(n)?Math.max(current,Math.min(99,Math.round(n))):entry.target;input.value=String(entry.target);recalculate();});
  }else{targetCell.textContent=current===99?"99":"—";}
  if(current===99){methodCell.textContent="Complete";timeCell.textContent="0h";}
  else if(left===null){methodCell.textContent="XP unavailable";}
  else if(!choices.length){methodCell.textContent="Not covered yet";}
  else {
   const methodWrap=document.createElement("div");methodWrap.className="method-wrap";methodCell.append(methodWrap);
   const info=document.createElement("button");info.type="button";info.className="method-info";info.textContent="i";info.setAttribute("aria-expanded","false");
   let description="";
   const updateDetail=()=>{
    if(activeInfo===info)closeMethodTip();
    const selected=choices[entry.choice],m=selected?.method;
    description=m?[selected.locked?"Locked — requires "+selected.unmet.join(", ")+". Pre-unlock XP uses the first available rate; extra unlock time is excluded.":"",m.requirements,m.notes,m.rateTiers?.length?"Standard rates can increase with level; custom rates are fixed.":""].filter(Boolean).join(" "):"";
    info.hidden=!description;info.setAttribute("aria-label",m?"Information about "+m.method:"Method information");
   };
   info.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"&&description&&!(activeInfo===info&&tipPinned))openMethodTip(info,description);});
   info.addEventListener("pointerleave",()=>{if(activeInfo===info&&!tipPinned&&!info.matches(":focus-visible"))closeMethodTip();});
   info.addEventListener("focus",()=>{if(info.matches(":focus-visible")&&description)openMethodTip(info,description);});
   info.addEventListener("blur",()=>{if(activeInfo===info)closeMethodTip();});
   info.addEventListener("click",()=>{if(activeInfo===info&&tipPinned)closeMethodTip();else if(description)openMethodTip(info,description,true);});
   if(choices.length>1||defaultChoice<0){
    const select=document.createElement("button");select.type="button";select.setAttribute("aria-label",label(s)+" training method");select.setAttribute("aria-haspopup","listbox");select.setAttribute("aria-expanded","false");select.setAttribute("aria-controls",methodMenu.id);select.className="method-select method-trigger";
    const markLocked=()=>{const c=choices[entry.choice];select.textContent=c?c.method.method+(c.locked?" (Locked: "+c.unmet.join(", ")+")":""):"No unlocked methods";select.classList.toggle("is-locked",!c||c.locked);};
    markLocked();
    const onSelect=i=>{entry.choice=i;markLocked();updateDetail();recalculate();};
    const toggle=()=>{if(menuTrigger===select)closeMethodMenu(true);else openMethodMenu(select,choices,entry.choice,onSelect);};
    select.addEventListener("click",toggle);
    select.addEventListener("keydown",e=>{if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();if(menuTrigger!==select)openMethodMenu(select,choices,entry.choice,onSelect);}});
    methodWrap.append(select);
   }else{const name=document.createElement("span");name.textContent=choices[0].method.method;methodWrap.append(name);}
   methodWrap.append(info);updateDetail();
  }
  body.append(tr);
 }
 const maxed=selections.filter(e=>e.current===99).length;
 $("maxed-count").textContent=maxed+" / "+SKILLS.length;
 $("maxed-progress").max=SKILLS.length;$("maxed-progress").value=maxed;
 $("maxed-percent").textContent=(maxed/SKILLS.length*100).toLocaleString("en-GB",{maximumFractionDigits:1})+"% of skills at level 99";
 function recalculate(editingEntry=null){
  let total=0,missing=[],planned=[],covered=0,goals=0,goalXP=0,customCount=0;
  const allMax=selections.every(e=>e.target===99);
  for(const entry of selections){
   const {s,xp,current,target,choices,choice,xpCell,rateCell,timeCell}=entry;
   if(current===null){missing.push(label(s));continue;}
   const left=Math.max(0,LEVEL_XP[target]-xp);
   xpCell.textContent=fmt(left);
   const selected=choices[choice],m=selected?.method;
   const override=customToggle.checked?entry.customRates.get(choice):undefined;
   entry.updateRate(target,m,override,editingEntry===entry);
   if(override!==undefined&&left>0)customCount++;
   rateCell.classList.toggle("locked-rate",Boolean(selected?.locked));
   timeCell.classList.toggle("locked-rate",Boolean(selected?.locked&&left>0));
   if(left===0){timeCell.textContent="0h";continue;}
   goals++;goalXP+=left;
   if(!m){missing.push(label(s));timeCell.textContent="—";continue;}
   if(selected.locked)planned.push(label(s));
   if(m.passive){covered++;timeCell.textContent="0h (passive)";continue;}
   const h=override!==undefined?left/override:trainingHours(xp,target,m);total+=h;covered++;timeCell.textContent=hours(h);
  }
  $("goal-summary").textContent=(allMax?"Max all":selections.every(e=>e.current===null||e.target===e.current)?"Current levels":selections.every(e=>e.current===null||e.target===Math.min(99,e.current+1))?"Next level goals":"Custom goals")+" · "+fmt(goalXP)+" known XP remaining";
  $("dhp").textContent=covered||!missing.length?hours(total)+(missing.length||planned.length?"*":""):"—";
  $("coverage").textContent=missing.length?"Partial estimate · "+covered+" goals covered":goals?goals+" skill goals"+(planned.length?" · Includes locked methods":""):"All selected goals reached";
  const maxPlan=selections.every(e=>e.current===null||e.target===99);
  $("tax").textContent=!maxPlan||missing.length||ttm===null||ttm===0?"—":((total/ttm-1)*100).toFixed(0)+"%"+(planned.length?"*":"");
  $("tax-note").textContent=!maxPlan?"Select Max all (99) to compare":missing.length?"Awaiting estimates for: "+missing.join(", "):ttm===null?"Wise Old Man time to max unavailable":ttm===0?"Already maxed — no comparison needed":"Extra time vs efficient maxing"+(planned.length?" · Planned methods":"");
  const weekly=Math.max(1,Math.min(40,Number($("weekly-hours").value)||15));
  $("weekly-value").textContent=weekly+"h";
  const destination=allMax?"max":"your goals";
  const duration=n=>n.toLocaleString("en-GB",{maximumFractionDigits:1});
  const weeks=total/weekly;
  $("road-weeks").textContent=missing.length?"Estimate unavailable":total===0?(goals?"0 additional hours":allMax?"Maxed!":"Goals reached!"):((weeks<0.1?"Less than 0.1":duration(weeks))+" "+(weeks===1?"week":"weeks")+" to "+destination+(planned.length?"*":""));
  $("road-months").textContent=missing.length||total===0?"":(weeks/4.345<0.1?"Less than 0.1 months":"Approximately "+duration(weeks/4.345)+" months");
  $("road-note").textContent=missing.length?"Select methods for all remaining goals to estimate a timeframe.":goals?"Based on "+hours(total)+" of estimated Dad Hours"+(planned.length?" · Includes locked methods*":"")+".":allMax?"All 24 skills at level 99.":"All selected targets reached.";
  const assumedSkills=selections.filter(e=>e.assumed).map(e=>label(e.s));
  const passiveGoal=selections.some(e=>e.choices[e.choice]?.method.passive&&!e.choices[e.choice]?.locked&&e.xp<LEVEL_XP[e.target]);
  $("notice").textContent=(missing.length?"*Partial total only. No estimate for: "+missing.join(", ")+".":"All selected goals covered. Rates are provisional and account for faster training at higher levels where applicable (e.g. ZMI and shipwreck salvaging).")+(customCount?" "+customCount+" selected "+(customCount===1?"goal uses a custom fixed XP rate.":"goals use custom fixed XP rates."):"")+(planned.length?" *Includes locked methods: "+planned.join(", ")+". Pre-unlock XP uses the first available or custom rate; extra time to unlock these methods is not included.":"")+(assumedSkills.length?" XP assumed for: "+assumedSkills.join(", ")+". Missing XP defaults to level 1 (0 XP), or the minimum XP for a reported level.":"")+(passiveGoal?" Hitpoints assumes zero extra hours through combat; check that your other goals provide enough XP.":"");
 }
 function setTargets(mode){
  for(const e of selections){if(e.current===null)continue;e.target=mode==="max"?99:mode==="current"?e.current:Math.min(99,e.current+1);if(e.input)e.input.value=String(e.target);}
  recalculate();
 }
 $("next-goals").onclick=()=>setTargets("next");
 $("max-goals").onclick=()=>setTargets("max");
 $("current-goals").onclick=()=>setTargets("current");
 customToggle.onchange=()=>{if(!customToggle.checked){for(const e of selections)e.customRates.clear();}recalculate();};
 $("weekly-hours").oninput=()=>recalculate();
 recalculate();
 $("results").hidden=false;
}
// Avoid unnecessary updates of recently checked profiles, as requested by WOM.
const REFRESH_AGE=60*60*1000;
const hasSnapshot=p=>Boolean(p?.latestSnapshot?.data?.skills);
const isRecent=p=>{const age=Date.now()-Date.parse(p?.updatedAt||p?.latestSnapshot?.createdAt);return hasSnapshot(p)&&age>=0&&age<REFRESH_AGE;};
function womError(status){
 if(status===404)return "Player not found in the Hiscores. Check the username.";
 if(status===429)return "Wise Old Man is rate limiting requests. Try again later.";
 if(status===403)return "Wise Old Man does not permit access to this profile.";
 return "Wise Old Man or the Hiscores are temporarily unavailable.";
}
async function loadPlayer(name){
 const url="https://api.wiseoldman.net/v2/players/"+encodeURIComponent(name);
 const res=await fetch(url,{cache:"no-store"});
 if(!res.ok&&res.status!==404)throw Error(womError(res.status));
 const cached=res.ok?await res.json():null;
 if(cached?.annotations?.some(a=>a.type==="opt_out"))throw Error(womError(403));
 if(isRecent(cached))return {player:cached,warning:""};
 $("status").textContent="Checking the OSRS Hiscores through Wise Old Man…";
 try{
  const update=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"}});
  if(update.status===403) return {blocked:true};
  if(!update.ok)throw Error(womError(update.status));
  const player=await update.json();
  if(player?.annotations?.some(a=>a.type==="opt_out"))return {blocked:true};
  if(!hasSnapshot(player))throw Error("No XP snapshot returned.");
  return {player,warning:""};
 }catch(err){
  if(hasSnapshot(cached))return {player:cached,warning:"Could not refresh stats. Showing the last saved profile; check the date below."};
  throw err;
 }
}
// Share the last successful player lookup between tools in this browser tab.
const activityProfileKey="rsdad.activity.profile.v1";
function saveActivityProfile(p,warning){
 try{sessionStorage.setItem(activityProfileKey,JSON.stringify({player:{username:p.username,displayName:p.displayName,type:p.type??null,ttm:p.ttm??null,updatedAt:p.updatedAt,latestSnapshot:{createdAt:p.latestSnapshot.createdAt,data:{skills:p.latestSnapshot.data.skills}}},warning,savedAt:Date.now()}));}catch{}
}
function readActivityProfile(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(activityProfileKey)||"null");
  if(saved?.player&&hasSnapshot(saved.player)&&Date.now()-saved.savedAt<REFRESH_AGE)return saved;
 }catch{}
 return null;
}
async function loadRates(){
 const config=await fetch("data/training-methods.json",{cache:"no-cache"});
 if(!config.ok)throw Error("Unable to load training rates.");
 return config.json();
}
async function displayPlayer(name,saved=null){
 const button=$("lookup").querySelector("button");
 if(button.disabled)return;
 button.disabled=true;$("results").hidden=true;$("status").textContent=saved?"Restoring player…":"Looking up player…";
 try{
  const rates=await loadRates();
  // Older cached profiles did not contain the account type or time-to-max.
  // Retrieve these once rather than showing an incomplete calculator.
  const complete=saved&&Object.hasOwn(saved.player,"type")&&Object.hasOwn(saved.player,"ttm");
  const result=complete?{player:saved.player,warning:saved.warning||""}:await loadPlayer(name);
  if(result.blocked)throw Error(womError(403));
  const {player,warning}=result;
  $("username").value=player.displayName||player.username||name;
  show(player,rates);
  if(!complete)saveActivityProfile(player,warning);
  $("status").textContent=warning;
  if(!saved&&window.matchMedia?.("(max-width:620px)").matches){(warning?$("status"):$("results")).scrollIntoView({block:"start",behavior:"auto"});}
 }catch(err){$("status").textContent=err.message;}
 finally{button.disabled=false;}
}
$("lookup").addEventListener("submit",e=>{
 e.preventDefault();const name=$("username").value.trim();if(name)return displayPlayer(name);
});
const restoredProfile=readActivityProfile();
if(restoredProfile){
 const name=restoredProfile.player.displayName||restoredProfile.player.username||"";
 if(name){$("username").value=name;displayPlayer(name,restoredProfile);}
}
