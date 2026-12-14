import assert from "node:assert/strict";
import test from "node:test";
import { createRockslopeCsv } from "../lib/export/rockslope-csv.ts";

const asset={
  designation:"SL/SD/P1/P11/EB/ML/-/-/3.750/15",
  asset_code:"SL", route_code:"SD", route_name:"Senai - Desaru",
  section_code:"P1", subsection_code:"P11", bound_code:"EB", bound_name:"East",
  locality_code:"ML", locality_name:"Mainline", ramp_id:"-", feature_code:"-",
  feature_name:"-", km:3.75, slope_number:15,
};

test("exports one row per slope with inspection fields and no photo data",()=>{
  const csv=createRockslopeCsv({
    assets:[asset],
    inspections:[{slope_designation:asset.designation,status:"completed",rx:4,updated_at:"2026-12-15T08:00:00.000Z",form_data:{inspectedBy:"Dr Rini",stabilisation:["Rock Bolts","Mesh"]}}],
    formFields:["inspectedBy","stabilisation"],
  });
  const [header,row]=csv.split("\r\n");
  assert.match(header,/asset_designation/);
  assert.match(header,/inspection_inspected_by/);
  assert.match(row,/High risk/);
  assert.match(row,/Rock Bolts; Mesh/);
  assert.doesNotMatch(header,/image|photo/i);
});

test("quotes commas, quotes, and line breaks",()=>{
  const csv=createRockslopeCsv({assets:[asset],inspections:[{slope_designation:asset.designation,form_data:{remarks:'Loose blocks, "urgent"\nMonitor'}}],formFields:["remarks"]});
  assert.match(csv,/"Loose blocks, ""urgent""\nMonitor"/);
});

test("prevents spreadsheet formula execution",()=>{
  const csv=createRockslopeCsv({assets:[asset],inspections:[{slope_designation:asset.designation,form_data:{remarks:"=HYPERLINK(\"https://example.com\")"}}],formFields:["remarks"]});
  assert.match(csv,/'=HYPERLINK/);
});
