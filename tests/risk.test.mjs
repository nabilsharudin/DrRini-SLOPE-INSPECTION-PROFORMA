import assert from "node:assert/strict";
import test from "node:test";
import { calculateRisk, riskMatrix, riskMeta } from "../lib/risk.ts";

test("returns every official SDEB risk-matrix cell",()=>{
  for(let rf=1;rf<=5;rf+=1){
    for(let rl=1;rl<=5;rl+=1){
      assert.equal(calculateRisk(rl,rf),riskMatrix[rf-1][rl-1]);
    }
  }
});

test("falls back safely when a rating is outside 1 to 5",()=>{
  assert.equal(calculateRisk(0,2),riskMatrix[1][0]);
  assert.equal(calculateRisk(3,9),riskMatrix[0][2]);
  assert.equal(calculateRisk(Number.NaN,Number.NaN),1);
});

test("defines a label and frequency for all five RX classes",()=>{
  assert.equal(riskMeta.length,5);
  for(const risk of riskMeta){
    assert.ok(risk.label.length>0);
    assert.match(risk.frequency,/^(6|12|18-24)$/);
  }
});
