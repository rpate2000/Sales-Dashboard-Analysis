"use strict";
const data=window.SALES,$=id=>document.getElementById(id);
const num=new Intl.NumberFormat("en-US");
const curr=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2});
const compact=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",notation:"compact",maximumFractionDigits:2});
const money=c=>curr.format(c/100),short=c=>compact.format(c/100);
const sig=(n,fn=money)=>n>0?"+"+fn(n):fn(n);
const net=v=>v[1]-v[2]-v[3],margin=v=>net(v)-v[4]+v[5];
const rate=v=>net(v)?margin(v)/net(v)*100:null;
const diff=(a,b)=>a?(b/a-1)*100:null;
const pct=(x,addSign=false)=>x===null?"N/A":(addSign&&x>0?"+":"")+x.toFixed(2)+"%";
const pp=x=>(x>0?"+":"")+x.toFixed(2)+" pp";
const drivers=[
 ["Volume","Changes only total units, keeping baseline distribution and unit economics. Higher unit sales at the old contribution rate do not guarantee higher margin rate."],
 ["Sales mix","Redistributes current units across region, channel, and category using baseline cell economics. This is a mix effect, not evidence that one channel caused more demand."],
 ["List price","Changes list-value rates for the current mix. This records booked list amounts, before markdowns and returns."],
 ["Markdown","Changes discounts per unit in the current mix. Review promo depth and offer design before assuming extra units offset the discount."],
 ["Refunds","Changes refunded cash per sold unit. Later refunds help explain why the early close can overstate growth in retained dollars."],
 ["Landed cost","Changes acquisition cost per unit at current quantities. Model excludes fixed overhead and channel fees."],
 ["Cost recovery","Changes recovered inventory value on recognized returns. Refunded revenue and recovered cost are separate accounting lines."]
];
let sel=3;
const selected=()=>document.querySelector('input[name=lag]:checked').value;
const key=()=>$("channel").value+":"+$("category").value;
function cell(text,tag="span",css=""){const e=document.createElement(tag);e.textContent=text;if(css)e.className=css;return e}
function pairs(el,rows){
 el.replaceChildren(...rows.map(([k,v])=>{const d=cell("","div");d.append(cell(k),cell(v,"b"));return d}));
}
function annotate(){
 const [title,note]=drivers[sel];
 const container=$("driver-note");container.replaceChildren(cell(title+": ","b"),document.createTextNode(note));
 for(const b of $("chart").querySelectorAll("button"))b.setAttribute("aria-pressed",Number(b.dataset.index)===sel);
}
function chart(a,b,steps){
 const start=margin(a),end=margin(b);
 const cumulative=steps.reduce((acc,x)=>[...acc,acc[acc.length-1]+x],[start]);
 const max=Math.max(1,...cumulative),min=Math.min(0,...cumulative),span=max-min;
 const positions=(u,v)=>[100*(Math.min(u,v)-min)/span,100*Math.abs(u-v)/span];
 const row=(label,x,y,amount,book,index)=>{
  const el=cell("",book?"div":"button","bridge-row "+(book?"bookend":amount<0?"loss":"gain"));
  if(!book){el.type="button";el.dataset.index=index;el.addEventListener("click",()=>{sel=index;annotate()});}
  const track=cell("","span","track"),bar=cell("","i","bar");track.setAttribute("aria-hidden","true");
  const [left,width]=positions(x,y);
  bar.style.setProperty("--start",left+"%");bar.style.setProperty("--width",width+"%");track.append(bar);
  el.append(cell(label),track,cell(book?short(amount):sig(amount,short),"span","amt "+(amount<0?"loss":"gain")));
  if(!book)el.title=label+": "+sig(amount);
  return el;
 };
 $("chart").replaceChildren(row("Baseline margin",0,start,start,true),...steps.map((s,i)=>row(drivers[i][0],cumulative[i],cumulative[i+1],s,false,i)),row("Current margin",0,end,end,true));
 annotate();
}
function render(){
 const scope=key(),cut=selected(), value=data.summaries[cut][scope];
 if(!value)return;
 const [a,b,steps]=value,ma=margin(a),mb=margin(b),na=net(a),nb=net(b), ra=rate(a),rb=rate(b);
 $("net").textContent=short(nb);$("net-change").textContent=pct(diff(na,nb),true)+" vs baseline";
 $("margin").textContent=short(mb);$("margin-change").textContent=sig(mb-ma,short)+" vs baseline";
 $("rate").textContent=pct(rb);$("rate-change").textContent=ra===null||rb===null?"Not comparable":pp(rb-ra)+" vs baseline";
 const ranked=steps.map((s,i)=>[s,i]).sort((a,b)=>a[0]-b[0])[0];
 $("takeaway").textContent=(nb>=na?"Net sales rose ":"Net sales fell ")+short(Math.abs(nb-na))+
  ", while margin "+(mb>=ma?"rose ":"fell ")+short(Math.abs(mb-ma))+
  (rb!==null&&ra!==null&&rb<ra?". Margin rate diluted despite the change in margin dollars.":".")+
  (ranked[0]<0?" The largest drag was "+drivers[ranked[1]][0].toLowerCase()+" ("+sig(ranked[0],short)+").":"");
 chart(a,b,steps);
 const e=data.summaries["7"][scope], l=data.summaries["30"][scope];
 pairs($("lag-compare"),[["Comparison cohort · +7d",money(margin(e[1]))],["Comparison cohort · +30d",money(margin(l[1]))],["Extra cash refunds recognized",money(l[1][3]-e[1][3])]]);
 $("timing-note").textContent="Aged reporting changes measured margin growth by "+sig((margin(l[1])-margin(l[0]))-(margin(e[1])-margin(e[0])))+" versus the early close. Cost recovery offsets only part of the extra refund expense.";
 renderScenario();
}
for(let j=0;j<data.channels.length;j++)$("channel").append(new Option(data.channels[j],j));
for(let j=0;j<data.categories.length;j++)$("category").append(new Option(data.categories[j],j));
$("line-count").textContent=num.format(data.lines);$("refund-count").textContent=num.format(data.refunds);
const [strata,matched,eligible,unadjusted,no,yes]=data.matched;
if (strata) {
 pairs($("promotion"),[["Promoted · standardized",money(yes)],["Non-promoted · standardized",money(no)],["Gap · standardized",sig(yes-no)],["Gap · unadjusted",sig(unadjusted)]]);
 $("promotion-note").textContent=num.format(strata)+" common cells, covering "+num.format(matched)+" of "+num.format(eligible)+" comparison-period lines. No randomized offers or basket-level customer history: the adjusted gap is still not a causal lift estimate.";
} else {
 $("promotion-note").textContent="No sufficiently supported common cells in this generated fixture.";
}
for(const el of [$("channel"),$("category"),...document.querySelectorAll('input[name=lag]')])el.addEventListener("change",render);
$("download").addEventListener("click",()=>{
 const cut=selected(),[a,b,steps]=data.summaries[cut][key()];
 const s=[["scope", $("channel").selectedOptions[0].textContent+" / "+$("category").selectedOptions[0].textContent],["cutoff_days",cut],
  ["baseline_margin_cents",margin(a)],...steps.map((v,i)=>[data.steps[i],v]),["comparison_margin_cents",margin(b)]];
 const csv=s.map(([a,b])=>a+","+b).join("\r\n")+"\r\n";
 const u=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
 const anchor=cell("","a");anchor.href=u;anchor.download="sales-margin-bridge.csv";anchor.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
});
const scenarioPresets={
 quality:[15,0,0],fees:[0,0,150],balanced:[15,3,150],baseline:[0,0,0]
};
const sliderIds=["refund-reduction","supplier-rebate","channel-fee"];
const scopeLabel=()=>$("channel").selectedOptions[0].textContent+" / "+$("category").selectedOptions[0].textContent;
const scenarioValues=()=>sliderIds.map(id=>Number($(id).value));
function scenarioOutcome(){
 const [refund,rebate,fee]=scenarioValues();
 const cur=data.summaries[selected()][key()][1];
 return window.SalesScenario.model(cur,{refundBps:refund*100,rebateBps:rebate*100,feeBps:fee});
}
function renderScenario(){
 const [refund,rebate,fee]=scenarioValues(), s=scenarioOutcome();
 $("refund-out").value=refund+"%";$("rebate-out").value=rebate+"%";$("fee-out").value=fee+" bps ("+(fee/100).toFixed(2)+"%)";
 $("scenario-scope").textContent="Scenario based on the comparison cohort · "+scopeLabel()+" · +"+selected()+"-day snapshot.";
 $("scenario-total").textContent=money(s.adjusted);
 $("scenario-delta").textContent=s.delta===0?"No change against the observed margin":sig(s.delta)+" vs observed gross margin";
 $("scenario-rate").textContent=s.sales?"Adjusted contribution rate: "+pct(100*s.adjusted/s.sales)+" on "+money(s.sales)+" projected net sales.":"Adjusted contribution rate not available.";
 pairs($("scenario-bridge"),[
  ["Observed gross margin",money(s.baselineMargin)],["Avoided refunded cash",sig(s.avoidedRefund)],
  ["Foregone cost recovery",sig(-s.foregoneRecovery)],["Supplier rebate",sig(s.rebate)],["Additional selling fee",sig(-s.fee)]
 ]);
 for(const b of document.querySelectorAll("[data-preset]")) b.setAttribute("aria-pressed",
   scenarioValues().every((v,i)=>v===scenarioPresets[b.dataset.preset][i]));
}
for(const id of sliderIds)$(id).addEventListener("input",renderScenario);
for(const b of document.querySelectorAll("[data-preset]"))b.addEventListener("click",()=>{
 scenarioPresets[b.dataset.preset].forEach((x,i)=>$(sliderIds[i]).value=x);renderScenario();
});
$("export-scenario").addEventListener("click",()=>{
 const s=scenarioOutcome();
 const rows=[["scope",scopeLabel()],["cutoff_days",selected()],["input_avoided_refund_bps",s.assumptions.refundBps],
  ["input_supplier_rebate_bps",s.assumptions.rebateBps],["input_additional_selling_fee_bps",s.assumptions.feeBps],
  ["observed_margin_cents",s.baselineMargin],["avoided_refunds_cents",s.avoidedRefund],["foregone_recovery_cents",-s.foregoneRecovery],
  ["supplier_rebate_cents",s.rebate],["additional_fee_cents",-s.fee],["adjusted_contribution_cents",s.adjusted],["projected_net_sales_cents",s.sales]];
 const csv=rows.map(([a,b])=>a+","+b).join("\r\n")+"\r\n";
 const u=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
 const anchor=cell("","a");anchor.href=u;anchor.download="sales-planning-scenario.csv";anchor.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
});
render();
