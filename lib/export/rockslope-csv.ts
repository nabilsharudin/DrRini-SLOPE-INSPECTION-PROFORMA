import { riskMeta } from "../risk.ts";

export type CsvAsset = {
  designation: string;
  asset_code?: string | null;
  route_code?: string | null;
  route_name?: string | null;
  section_code?: string | null;
  subsection_code?: string | null;
  bound_code?: string | null;
  bound_name?: string | null;
  locality_code?: string | null;
  locality_name?: string | null;
  ramp_id?: string | null;
  feature_code?: string | null;
  feature_name?: string | null;
  km?: number | string | null;
  slope_number?: number | string | null;
};

export type CsvInspection = {
  slope_designation: string;
  form_data: Record<string, string | string[]>;
  rx?: number | null;
  status?: string | null;
  updated_at?: string | null;
};

type CsvInput = {
  assets: CsvAsset[];
  inspections: CsvInspection[];
  formFields?: string[];
};

const assetColumns = [
  "designation", "asset_code", "route_code", "route_name", "section_code",
  "subsection_code", "bound_code", "bound_name", "locality_code", "locality_name",
  "ramp_id", "feature_code", "feature_name", "km", "slope_number",
] as const;

function snakeCase(value:string){
  return value.replace(/([a-z0-9])([A-Z])/g,"$1_$2").replace(/[^a-zA-Z0-9]+/g,"_").replace(/^_+|_+$/g,"").toLowerCase();
}

function safeSpreadsheetValue(value:unknown){
  const text=Array.isArray(value)?value.join("; "):value===null||value===undefined?"":String(value);
  if(/^[=+@\t\r]/.test(text)||(/^-(?!$)/.test(text)&&!/^-[0-9]+(?:\.[0-9]+)?$/.test(text)))return `'${text}`;
  return text;
}

function csvCell(value:unknown){
  const text=safeSpreadsheetValue(value);
  return /[",\r\n]/.test(text)?`"${text.replace(/"/g,'""')}"`:text;
}

export function createRockslopeCsv({assets,inspections,formFields=[]}:CsvInput){
  const inspectionBySlope=new Map(inspections.map(inspection=>[inspection.slope_designation,inspection]));
  const dynamicFields=new Set(formFields);
  for(const inspection of inspections)for(const field of Object.keys(inspection.form_data))dynamicFields.add(field);
  const orderedFields=[...dynamicFields];
  const headers=[
    ...assetColumns.map(column=>`asset_${column}`),
    "inspection_status", "inspection_rx", "inspection_risk_class",
    "inspection_frequency_months", "inspection_updated_at",
    ...orderedFields.map(field=>`inspection_${snakeCase(field)}`),
  ];
  const assetByDesignation=new Map(assets.map(asset=>[asset.designation,asset]));
  const designations=[...assets.map(asset=>asset.designation),...inspections.map(inspection=>inspection.slope_designation).filter(id=>!assetByDesignation.has(id))];
  const rows=designations.map(designation=>{
    const asset=assetByDesignation.get(designation);
    const inspection=inspectionBySlope.get(designation);
    const risk=inspection?.rx&&inspection.rx>=1&&inspection.rx<=5?riskMeta[inspection.rx-1]:null;
    return [
      ...assetColumns.map(column=>column==="designation"?designation:asset?.[column]),
      inspection?.status, inspection?.rx, risk?.label, risk?.frequency, inspection?.updated_at,
      ...orderedFields.map(field=>inspection?.form_data[field]),
    ];
  });
  return [headers,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n");
}

export function downloadRockslopeCsv(input:CsvInput){
  const csv=`\uFEFF${createRockslopeCsv(input)}`;
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const anchor=document.createElement("a");
  anchor.href=url;
  anchor.download=`sdeb-rockslope-inspections-${new Date().toISOString().slice(0,10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
