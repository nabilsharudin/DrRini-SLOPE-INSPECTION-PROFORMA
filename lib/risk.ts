export const riskMatrix = [
  [1,1,2,2,3],
  [1,2,3,3,4],
  [2,2,3,4,4],
  [2,3,4,4,5],
  [3,3,4,5,5],
] as const;

export const riskMeta = [
  {label:"Zero risk", frequency:"18-24", cls:"bg-green-800 text-white"},
  {label:"Low risk", frequency:"18-24", cls:"bg-sky-800 text-white"},
  {label:"Moderate risk", frequency:"12", cls:"bg-yellow-800 text-white"},
  {label:"High risk", frequency:"6", cls:"bg-orange-800 text-white"},
  {label:"Very high risk", frequency:"6", cls:"bg-red-700 text-white"},
] as const;

export function calculateRisk(rl:number,rf:number){
  const safeRl=Number.isInteger(rl)&&rl>=1&&rl<=5?rl:1;
  const safeRf=Number.isInteger(rf)&&rf>=1&&rf<=5?rf:1;
  return riskMatrix[safeRf-1][safeRl-1];
}
