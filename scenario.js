/* Explicit planning scenario. All input money and results are integer cents. */
(function(root){
"use strict";
const part=(base,bps)=>Math.round(base*bps/10000);
const clamp=(value,max)=>Math.min(max,Math.max(0,Math.round(Number(value)||0)));
function model(v,assumptions){
 const refundBps=clamp(assumptions.refundBps,5000);
 const rebateBps=clamp(assumptions.rebateBps,1500);
 const feeBps=clamp(assumptions.feeBps,500);
 const baselineNet=v[1]-v[2]-v[3];
 const baselineMargin=baselineNet-v[4]+v[5];
 const avoidedRefund=part(v[3],refundBps);
 const foregoneRecovery=part(v[5],refundBps);
 const sales=baselineNet+avoidedRefund;
 const projectedRecovery=v[5]-foregoneRecovery;
 const netCogs=v[4]-projectedRecovery;
 const rebate=part(netCogs,rebateBps);
 const fee=part(sales,feeBps);
 const adjusted=baselineMargin+avoidedRefund-foregoneRecovery+rebate-fee;
 return {baselineNet,baselineMargin,avoidedRefund,foregoneRecovery,rebate,fee,sales,projectedRecovery,netCogs,adjusted,delta:adjusted-baselineMargin,
  assumptions:{refundBps,rebateBps,feeBps}};
}
if(typeof module!=="undefined"&&module.exports)module.exports={model};
else root.SalesScenario={model};
})(globalThis);
