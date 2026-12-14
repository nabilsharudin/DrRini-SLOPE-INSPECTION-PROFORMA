"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Activity, AlertTriangle, ArrowLeft, Camera, Check, ChevronRight, ClipboardCheck,
  Download, Eye, FileDown, FileSpreadsheet, FileText, Filter, ImagePlus, MapPin, Mountain, Navigation,
  PanelRightOpen, Plus, RotateCcw, Ruler, Save, Search, SlidersHorizontal, Wrench, X,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { loadRockslopeWorkspace, persistDraft, persistInspection, type SlopeAssetRecord, type StoredInspection } from "@/lib/supabase/repository";
import { exportRockslopeDocx } from "@/lib/export/rockslope-docx";
import { downloadRockslopeCsv, type CsvAsset, type CsvInspection } from "@/lib/export/rockslope-csv";
import { calculateRisk, riskMatrix, riskMeta } from "@/lib/risk";

type FormState = Record<string, string | string[]>;
type InspectionImage = {name:string;url:string;file?:File;storagePath?:string};
type InventoryRow = {
  id:string; name:string; route:string; km:string; surface:string; risk:number|null;
  frequency:string; last:string; due:boolean; routeCode:string; section:string;
  subSection:string; bound:string; locality:string; ramp:string; feature:string;
  slopeNumber:string; designation:string;
};

const steps = ["Identification & Location","Geometry & Risk Matrix","Condition & Failure Modes","Damage & Response Plan"];
const slopeRecords = [
  "SL/SD/P1/P11/EB/IC/2/BSE/1.600/2",
  "SL/SD/P1/P11/EB/ML/-/-/3.750/15",
  "SL/SD/P1/P11/WB/ML/-/-/3.600/14",
  "SL/PGC/P3/P31/SB/ML/-/-/4.750/12",
  "SL/PGC/P3/P31/NB/ML/-/-/5.300/13",
  "SL/SD/P1/P11/EB/ML/-/-/14.400/93",
  "SL/SD/P1/P11/EB/ML/-/-/15.140/103",
  "SL/SD/P1/P11/EB/ML/-/-/16.800/117",
  "SL/SD/P1/P11/WB/ML/-/-/16.900/120",
  "SL/SD/P1/P11/WB/ML/-/-/17.150/121",
  "SL/SD/P1/P11/WB/ML/-/-/17.300/122",
  "SL/SD/P1/P11/EB/ML/-/-/21.4/141",
  "SL/SD/P2/P21/WB/ML/-/-/32.675/86",
  "SL/SD/P2/P21/EB/ML/-/-/32.680/85",
  "SL/SD/P4/P41/EB/ML/-/-/50.020/41",
  "SL/SD/P4/P42/EB/ML/-/-/56.3/81",
  "SL/SD/P4/P42/WB/ML/-/-/56.3/74",
  "SL/SD/P4/P43/EB/ML/-/-/62.600/123",
  "SL/SD/P4/P43/WB/ML/-/-/62.6/116",
] as const;
const routeNames: Record<string,string> = {SD:"Senai - Desaru",PGC:"PGC"};
const boundNames: Record<string,string> = {EB:"East",WB:"West",SB:"South",NB:"North"};
const localityNames: Record<string,string> = {IC:"Interchange",ML:"Mainline"};
const featureNames: Record<string,string> = {BSE:"Bandar Senai IC","-":"-"};
const initialRows: InventoryRow[] = slopeRecords.map(designation=>{
  const [,routeCode,section,subSection,boundCode,localityCode,ramp,featureCode,km,slopeNumber]=designation.split("/");
  const route=routeNames[routeCode]??routeCode;
  const bound=boundNames[boundCode]??boundCode;
  const locality=localityNames[localityCode]??localityCode;
  const feature=featureNames[featureCode]??featureCode;
  const site=feature!=="-"?feature:locality;
  return {id:designation,name:`${site} · ${bound}bound · Slope ${slopeNumber}`,route,km,surface:"Rockslope",risk:null,frequency:"Not set",last:"Not inspected",due:false,routeCode,section,subSection,bound,locality,ramp,feature,slopeNumber,designation};
});

function inventoryRowFromSupabase(asset:SlopeAssetRecord,risk:number|null,last:string):InventoryRow{
  const feature=asset.feature_name??"-";
  const site=feature!=="-"?feature:asset.locality_name;
  const km=Number(asset.km).toFixed(3);
  return {id:asset.designation,name:`${site} · ${asset.bound_name}bound · Slope ${asset.slope_number}`,route:asset.route_name,km,surface:"Rockslope",risk,frequency:risk?`${riskMeta[risk-1].frequency} mo`:"Not set",last,due:risk!==null&&risk>=4,routeCode:asset.route_code,section:asset.section_code,subSection:asset.subsection_code,bound:asset.bound_name,locality:asset.locality_name,ramp:asset.ramp_id??"-",feature,slopeNumber:String(asset.slope_number),designation:asset.designation};
}
function csvAssetFromInventoryRow(row:InventoryRow):CsvAsset{
  const [assetCode,routeCode,sectionCode,subsectionCode,boundCode,localityCode,rampId,featureCode]=row.designation.split("/");
  return {designation:row.designation,asset_code:assetCode,route_code:routeCode,route_name:row.route,section_code:sectionCode,subsection_code:subsectionCode,bound_code:boundCode,bound_name:row.bound,locality_code:localityCode,locality_name:row.locality,ramp_id:rampId,feature_code:featureCode,feature_name:row.feature,km:row.km,slope_number:row.slopeNumber};
}
const initialForm: FormState = {
  inspectedBy:"", date:new Date().toISOString().slice(0,10), time:"", meridiem:"AM", weather:"Sunny",
  number:"", haqs:"", slopeNumber:"", slopeId:"", slopeName:"", llmId:"", llmRef:"", latitude:"", longitude:"", gpsAccuracy:"",
  section:"P1", bound:"East", locality:"Mainline", surface:"Rockslope / Exposed Rock", slopeType:"Cut", subSection:"P11", route:"Senai - Desaru", feature:"Bandar Senai IC", ramp:"-", startKm:"", endKm:"", designation:"", geologicalNotes:"",
  berms:"1", bermType:"", height:"", length:"", angle:"", area:"", crossSection:"Straight", topography:"Middle", rl:"1", rf:"1",
  surfaceCondition:"Good", drainageCondition:"Good", distress:"None", verticalMovement:"No", horizontalMovement:"No", slips:"No", erosion:"No", water:"No", drainBlockage:"No", vegetationHeight:"", stabilisation:[], overallCondition:"1", failureMode:"Toppling",
  updateDate:"", damageDate:"", mitigation:"", repairMethod:"", repairCompletion:"", remarks:"", lastRating:"", nextRating:"", actualRating:"", mitigationDue:"", responseTime:"", worksDue:"", worksCompleted:"",
};

function Field({label,name,value,onChange,type="text",placeholder,wide=false}: {label:string;name:string;value:string;onChange:(name:string,value:string)=>void;type?:string;placeholder?:string;wide?:boolean}) {
  return <label className={wide?"md:col-span-2":""}><span className="field-label">{label}</span><input className={`field-input ${["number","date","time"].includes(type)?"num":""}`} name={name} value={value} onChange={e=>onChange(name,e.target.value)} type={type} placeholder={placeholder}/></label>;
}
function SelectField({label,name,value,onChange,options}: {label:string;name:string;value:string;onChange:(name:string,value:string)=>void;options:string[]}) {
  return <label><span className="field-label">{label}</span><select className="field-input" name={name} value={value} onChange={e=>onChange(name,e.target.value)}>{options.map(o=><option key={o}>{o}</option>)}</select></label>;
}
function SlopeSelectField({value,rows,onChange}: {value:string;rows:InventoryRow[];onChange:(designation:string)=>void}) {
  return <label className="md:col-span-3"><span className="field-label">Slope ID <span className="text-red-700" aria-hidden="true">*</span></span><select className="field-input num" name="slopeId" value={value} required aria-required="true" onChange={e=>onChange(e.target.value)}><option value="">Select an official slope ID</option>{rows.map(row=><option key={row.id} value={row.id}>{row.id}</option>)}</select><span className="mt-1.5 block text-xs text-slate-500">Choose from the {rows.length} registered SDEB slopes. Saved work for that slope will reopen automatically.</span></label>;
}
function Segmented({label,name,value,options,onChange,compact=false}: {label:string;name:string;value:string;options:string[];onChange:(name:string,value:string)=>void;compact?:boolean}) {
  return <fieldset><legend className="field-label">{label}</legend><div className="flex flex-wrap gap-1.5">{options.map(o=><button key={o} type="button" aria-pressed={value===o} onClick={()=>onChange(name,o)} className={`${compact?"px-2.5 text-xs":"px-3 text-sm"} h-9 rounded-md border transition-colors ${value===o?"border-teal-600 bg-teal-50 font-medium text-teal-900":"border-slate-200 bg-white font-medium text-slate-600 hover:border-slate-400 hover:bg-slate-50"}`}>{o}</button>)}</div></fieldset>;
}
function Section({title,description,icon:_icon,children}: {title:string;description?:string;icon:ReactNode;children:ReactNode}) {
  return <section className="panel sheet-section"><div className="section-heading"><h2>{title}</h2>{description&&<p>{description}</p>}</div><div className="section-body">{children}</div></section>;
}
function RiskBadge({score}: {score:number|null}) { if(score===null)return <span className="inline-flex rounded border border-slate-300 bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">Not rated</span>; const meta=riskMeta[score-1]; return <span className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-semibold num ${meta.cls}`}><span>RX {score}</span><span>{meta.label}</span></span>; }

function ProfileGraphic({type}: {type:"concave"|"straight"|"convex"}) {
  const paths={concave:"M8 20 C42 22 55 58 112 60",straight:"M8 18 L112 61",convex:"M8 20 C66 20 90 35 112 61"};
  return <svg viewBox="0 0 120 72" className="h-16 w-full" aria-hidden="true"><path d={`${paths[type]} L112 68 L8 68 Z`} fill="var(--schematic-fill)"/><path d={paths[type]} fill="none" stroke="var(--schematic-ink)" strokeWidth="2.5"/><path d="M8 68H112" stroke="var(--schematic-line)"/></svg>;
}
function FailureGraphic({type}: {type:string}) {
  if(type==="Toppling") return <svg viewBox="0 0 120 70" className="h-16 w-full" aria-hidden="true"><path d="M8 61L48 16h25l-8 45Z" fill="var(--schematic-fill)" stroke="var(--schematic-muted)"/><path d="M62 19l18 34" stroke="var(--schematic-warning)" strokeWidth="4"/><path d="M78 50l15 8" stroke="var(--schematic-warning)" strokeWidth="4"/></svg>;
  return <svg viewBox="0 0 120 70" className="h-16 w-full" aria-hidden="true"><path d="M8 61L55 14l57 47Z" fill="var(--schematic-fill)" stroke="var(--schematic-muted)"/><path d="M38 48c17-18 33-18 51 2" fill="none" stroke="var(--schematic-accent)" strokeWidth="3"/><path d="M86 45l6 8-10 1" fill="var(--schematic-accent)"/></svg>;
}

function useAccessibleDialog(onClose:()=>void){
  const dialogRef=useRef<HTMLDivElement>(null);
  const closeRef=useRef(onClose);
  useEffect(()=>{closeRef.current=onClose},[onClose]);
  useEffect(()=>{
    const dialog=dialogRef.current;
    if(!dialog)return;
    const previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const previousOverflow=document.body.style.overflow;
    const focusableSelector='button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusable=()=>Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector));
    const onKeyDown=(event:KeyboardEvent)=>{
      if(event.key==="Escape"){event.preventDefault();closeRef.current();return}
      if(event.key!=="Tab")return;
      const items=focusable();
      if(!items.length){event.preventDefault();dialog.focus();return}
      const first=items[0],last=items[items.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
    };
    document.body.style.overflow="hidden";
    document.addEventListener("keydown",onKeyDown);
    requestAnimationFrame(()=>{(focusable()[0]??dialog).focus()});
    return()=>{document.removeEventListener("keydown",onKeyDown);document.body.style.overflow=previousOverflow;previousFocus?.focus()};
  },[]);
  return dialogRef;
}

export default function Page() {
  const [view,setView]=useState<"inventory"|"inspection">("inventory");
  const [step,setStep]=useState(0);
  const [form,setForm]=useState<FormState>(initialForm);
  const [rows,setRows]=useState(initialRows);
  const [query,setQuery]=useState("");
  const [filter,setFilter]=useState<"all"|"risk"|"due">("all");
  const [drawer,setDrawer]=useState(false);
  const [preview,setPreview]=useState(false);
  const [images,setImages]=useState<InspectionImage[]>([]);
  const [gpsStatus,setGpsStatus]=useState("Not captured");
  const [saved,setSaved]=useState(false);
  const [wordExporting,setWordExporting]=useState(false);
  const [wordExportError,setWordExportError]=useState("");
  const [csvExporting,setCsvExporting]=useState(false);
  const [csvExportError,setCsvExportError]=useState("");
  const [syncStatus,setSyncStatus]=useState<"local"|"connecting"|"synced"|"saving"|"error">(isSupabaseConfigured()?"connecting":"local");
  const [syncError,setSyncError]=useState("");
  const [savedForms,setSavedForms]=useState<Record<string,FormState>>({});
  const [savedImages,setSavedImages]=useState<Record<string,InspectionImage[]>>({});
  const fileRef=useRef<HTMLInputElement>(null);
  const value=(name:string)=>String(form[name]??"");
  const set=(name:string,next:string)=>{setForm(current=>({...current,[name]:next}));setSaved(false)};
  const replaceImages=(next:InspectionImage[])=>setImages(current=>{for(const image of current)if(image.url.startsWith("blob:"))URL.revokeObjectURL(image.url);return next});
  const rx=calculateRisk(Number(value("rl")),Number(value("rf")));
  const risk=riskMeta[rx-1];
  const filteredRows=useMemo(()=>rows.filter(row=>{
    const matches=`${row.id} ${row.name}`.toLowerCase().includes(query.toLowerCase());
    return matches&&(filter==="all"||(filter==="risk"&&row.risk!==null&&row.risk>=4)||(filter==="due"&&row.due));
  }),[rows,query,filter]);
  const trackedFields=["inspectedBy","date","time","weather","slopeNumber","slopeId","slopeName","latitude","longitude","section","bound","locality","surface","slopeType","subSection","route","feature","ramp","startKm","endKm","berms","bermType","height","length","angle","area","crossSection","topography","rl","rf","surfaceCondition","drainageCondition","distress","verticalMovement","horizontalMovement","slips","erosion","water","drainBlockage","stabilisation","overallCondition","repairMethod"];
  const loggedFields=trackedFields.filter(name=>Array.isArray(form[name])?(form[name] as string[]).length>0:String(form[name]??"").trim()!=="").length;
  const saveDraft=async()=>{
    const id=value("slopeId");
    if(!id||!rows.some(row=>row.id===id)){setSaved(false);setSyncError("Select an official slope ID before saving this draft.");return}
    localStorage.setItem(`sdeb-rockslope-draft:${id}`,JSON.stringify(form));setSaved(true);
    if(!isSupabaseConfigured()||!id)return;
    setSyncStatus("saving");setSyncError("");
    try{const result=await persistDraft({slopeDesignation:id,formData:form,rx,photos:images});const cloudPhotos=result.photos.map(photo=>({...photo}));replaceImages(cloudPhotos);setSavedForms(current=>({...current,[id]:form}));setSavedImages(current=>({...current,[id]:cloudPhotos}));setSyncStatus("synced")}
    catch(error){setSyncStatus("error");setSyncError(error instanceof Error?error.message:"Draft could not be saved.")}
  };
  const inspectRow=(row:InventoryRow)=>{
    const storedForm=savedForms[row.id];
    setForm({...initialForm,...storedForm,slopeId:row.id,slopeName:storedForm?.slopeName??row.name,route:row.route,section:row.section,subSection:row.subSection,bound:row.bound,locality:row.locality,ramp:row.ramp,feature:row.feature,startKm:row.km,endKm:row.km,slopeNumber:row.slopeNumber,designation:row.designation});
    replaceImages(savedImages[row.id]??[]);setStep(0);setView("inspection");
  };
  const selectSlope=(designation:string)=>{
    setSyncError("");setSaved(false);
    if(!designation){setForm(current=>({...initialForm,inspectedBy:current.inspectedBy,date:current.date,time:current.time,meridiem:current.meridiem,weather:current.weather}));replaceImages([]);return}
    const row=rows.find(item=>item.id===designation);
    if(!row){setSyncError("That slope ID is not in the official inventory.");return}
    let localDraft:FormState|undefined;
    try{const stored=localStorage.getItem(`sdeb-rockslope-draft:${designation}`);if(stored)localDraft=JSON.parse(stored) as FormState}catch{localStorage.removeItem(`sdeb-rockslope-draft:${designation}`)}
    const storedForm=savedForms[designation]??localDraft;
    setForm(current=>({...initialForm,inspectedBy:current.inspectedBy,date:current.date,time:current.time,meridiem:current.meridiem,weather:current.weather,...storedForm,slopeId:row.id,slopeName:storedForm?.slopeName??row.name,route:row.route,section:row.section,subSection:row.subSection,bound:row.bound,locality:row.locality,ramp:row.ramp,feature:row.feature,startKm:row.km,endKm:row.km,slopeNumber:row.slopeNumber,designation:row.designation}));
    replaceImages(savedImages[designation]??[]);
  };

  const acquireGps=()=>{
    if(!navigator.geolocation){setGpsStatus("GPS unavailable");return}
    setGpsStatus("Acquiring high-accuracy position...");
    let best=Infinity; const watch=navigator.geolocation.watchPosition(position=>{
      if(position.coords.accuracy<best){best=position.coords.accuracy;setForm(current=>({...current,latitude:position.coords.latitude.toFixed(6),longitude:position.coords.longitude.toFixed(6),gpsAccuracy:Math.round(position.coords.accuracy).toString()}));setGpsStatus(`Best accuracy +/-${Math.round(position.coords.accuracy)} m`)}
      if(position.coords.accuracy<=10)navigator.geolocation.clearWatch(watch);
    },()=>setGpsStatus("Location blocked - enter coordinates manually"),{enableHighAccuracy:true,maximumAge:0,timeout:15000});
    setTimeout(()=>navigator.geolocation.clearWatch(watch),30000);
  };
  const toggleMulti=(name:string,item:string)=>setForm(current=>{const list=(current[name] as string[])||[];return {...current,[name]:list.includes(item)?list.filter(v=>v!==item):[...list.filter(v=>v!=="None"),item]}});
  useEffect(()=>{
    if(!isSupabaseConfigured())return;
    let cancelled=false;
    loadRockslopeWorkspace().then(({assets,inspections})=>{
      if(cancelled)return;
      const latest=new Map<string,StoredInspection>();
      for(const inspection of inspections)if(!latest.has(inspection.slope_designation))latest.set(inspection.slope_designation,inspection);
      setSavedForms(Object.fromEntries(inspections.map(inspection=>[inspection.slope_designation,inspection.form_data])));
      setSavedImages(Object.fromEntries(inspections.map(inspection=>[inspection.slope_designation,inspection.image_urls.map((url,index)=>({name:inspection.image_paths[index]?.split("/").pop()??`Photo ${index+1}`,url,storagePath:inspection.image_paths[index]}))])));
      if(assets.length)setRows(assets.map(asset=>{const inspection=latest.get(asset.designation);const last=inspection?(inspection.status==="draft"?"Draft saved":new Date(inspection.updated_at).toLocaleDateString("en-MY",{day:"2-digit",month:"short",year:"numeric"})):"Not inspected";return inventoryRowFromSupabase(asset,inspection?.rx??null,last)}));
      setSyncStatus("synced");setSyncError("");
    }).catch(error=>{if(cancelled)return;setSyncStatus("error");setSyncError(error instanceof Error?error.message:"Unable to connect to Supabase.")});
    return()=>{cancelled=true};
  },[]);
  const addImages=(files:FileList|null)=>{if(!files)return;setImages(current=>[...current,...Array.from(files).slice(0,6-current.length).map(file=>({name:file.name,url:URL.createObjectURL(file),file}))])};
  const exportWord=async()=>{
    setWordExporting(true);setWordExportError("");
    try{await exportRockslopeDocx({form,images,rx})}
    catch(error){setWordExportError(error instanceof Error?error.message:"The Word report could not be generated.")}
    finally{setWordExporting(false)}
  };
  const exportCsv=async()=>{
    setCsvExporting(true);setCsvExportError("");
    try{
      let assets:CsvAsset[];
      let inspections:CsvInspection[];
      if(isSupabaseConfigured())({assets,inspections}=await loadRockslopeWorkspace());
      else{
        assets=rows.map(csvAssetFromInventoryRow);
        inspections=Object.entries(savedForms).map(([slopeDesignation,formData])=>{const row=rows.find(item=>item.id===slopeDesignation);return {slope_designation:slopeDesignation,form_data:formData,rx:row?.risk,status:row?.last==="Draft saved"?"draft":"completed",updated_at:null}});
      }
      downloadRockslopeCsv({assets,inspections,formFields:Object.keys(initialForm)});
    }catch(error){setCsvExportError(error instanceof Error?error.message:"The CSV export could not be generated. Check the connection and try again.")}
    finally{setCsvExporting(false)}
  };
  const startInspection=()=>{localStorage.removeItem("sdeb-rockslope-draft");setForm(initialForm);replaceImages([]);setSyncError("");setSaved(false);setStep(0);setView("inspection")};
  const finishInspection=async()=>{
    const id=value("slopeId");
    setSyncError("");
    if(!id||!rows.some(row=>row.id===id)){setSyncError("Select an official slope ID before completing this inspection.");setPreview(false);setStep(0);return}
    if(isSupabaseConfigured()){
      setSyncStatus("saving");
      try{const result=await persistInspection({slopeDesignation:id,formData:form,rx,photos:images});setSavedImages(current=>({...current,[id]:result.photos.map(photo=>({...photo}))}))}
      catch(error){setSyncStatus("error");setSyncError(error instanceof Error?error.message:"Inspection could not be saved.");return}
      setSyncStatus("synced");setSavedForms(current=>({...current,[id]:form}));
    }
    const updated: InventoryRow = {id,name:value("slopeName")||"Unnamed rockslope",route:value("route"),km:value("startKm")||"-",surface:value("surface"),risk:rx,frequency:`${risk.frequency} mo`,last:new Date().toLocaleDateString("en-MY",{day:"2-digit",month:"short",year:"numeric"}),due:rx>=4,routeCode:"",section:value("section"),subSection:value("subSection"),bound:value("bound"),locality:value("locality"),ramp:value("ramp"),feature:value("feature"),slopeNumber:value("slopeNumber"),designation:value("designation")||id};
    setRows(current=>[updated,...current.filter(row=>row.id!==id)]);
    localStorage.removeItem(`sdeb-rockslope-draft:${id}`);replaceImages([]);setPreview(false);setView("inventory");
  };

  if(view==="inventory") return <main className="app-shell min-h-screen bg-slate-50">
    <TopNav/>
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="inventory-heading flex flex-col justify-between gap-5 border-b border-slate-300 pb-7 md:flex-row md:items-end">
        <div><h1 className="text-4xl font-semibold tracking-tight text-slate-950">Rockslope register</h1><p className="mt-3 max-w-2xl text-sm text-slate-600">Inspection status, chainage and field condition for exposed rock assets on the SDEB network.</p><div className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-[11px] font-semibold text-slate-700 num"><span>SENAI - DESARU EXPRESSWAY</span><span>WGS84 FIELD POSITION</span><span>{rows.length} ASSETS</span><span>{syncStatus==="synced"?"SUPABASE CONNECTED":syncStatus==="connecting"?"CONNECTING TO SUPABASE":syncStatus==="error"?"SUPABASE UNAVAILABLE":"LOCAL MVP MODE"}</span></div>{(syncError||csvExportError)&&<p role="alert" className="mt-2 text-xs text-red-700">{csvExportError||syncError}</p>}</div>
        <div className="flex flex-col gap-2 sm:flex-row"><button disabled={csvExporting} onClick={exportCsv} className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"><FileSpreadsheet size={17}/>{csvExporting?"Preparing CSV…":"Export all CSV"}</button><button onClick={startInspection} className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800"><Plus size={17}/>New rockslope inspection</button></div>
      </div>
      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full max-w-md"><Search size={16} className="absolute left-3 top-3 text-slate-500"/><input value={query} onChange={e=>setQuery(e.target.value)} className="field-input" style={{paddingLeft:"2.35rem"}} placeholder="Search designation, site or slope number"/></div>
        <div className="flex gap-1 rounded-md border border-slate-200 bg-white p-1">{([['all','All'],['risk','High / very high risk'],['due','Due soon']] as const).map(([key,label])=><button key={key} onClick={()=>setFilter(key)} className={`min-h-11 rounded px-3 py-2 text-xs font-semibold ${filter===key?"bg-slate-900 text-white":"text-slate-500 hover:bg-slate-50"}`}>{label}</button>)}</div>
      </div>
      <div className="mt-4 overflow-hidden border-y border-slate-300 bg-white md:hidden"><ul className="divide-y divide-slate-200">{filteredRows.map(row=><li key={row.id} className="p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="break-all text-xs font-semibold num text-slate-950">{row.id}</p><p className="mt-1.5 text-sm text-slate-700">{row.name}</p></div><RiskBadge score={row.risk}/></div><dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs"><div><dt className="text-slate-500">Route</dt><dd className="mt-0.5 font-semibold text-slate-700">{row.route}</dd></div><div><dt className="text-slate-500">KM</dt><dd className="mt-0.5 font-semibold num text-slate-700">{row.km}</dd></div><div><dt className="text-slate-500">Section</dt><dd className="mt-0.5 font-semibold num text-slate-700">{row.section} / {row.subSection}</dd></div><div><dt className="text-slate-500">Status</dt><dd className="mt-0.5 font-semibold text-slate-700">{row.last}</dd></div></dl><button onClick={()=>inspectRow(row)} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-md border border-teal-700 text-sm font-semibold text-teal-800">Inspect this slope <ChevronRight size={15}/></button></li>)}</ul>{filteredRows.length===0&&<div className="px-5 py-12 text-center text-sm text-slate-500">No rockslope records match this filter.</div>}</div>
      <div className="panel mt-4 hidden overflow-x-auto md:block"><table className="w-full min-w-[1180px] border-collapse text-left"><thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700"><tr>{["Official designation","Slope / location","Route","KM","Section","Bound","Risk","Last inspected",""].map(h=><th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{filteredRows.map(row=><tr key={row.id} className="bg-white hover:bg-slate-50/70"><td className="max-w-[285px] px-4 py-4 text-xs font-semibold num text-slate-900">{row.id}</td><td className="px-4 py-4 text-sm text-slate-700">{row.name}</td><td className="px-4 py-4 text-sm text-slate-600">{row.route}</td><td className="px-4 py-4 text-sm num text-slate-600">{row.km}</td><td className="px-4 py-4 text-sm num text-slate-600">{row.section} / {row.subSection}</td><td className="px-4 py-4 text-sm text-slate-600">{row.bound}bound</td><td className="px-4 py-4"><RiskBadge score={row.risk}/></td><td className="px-4 py-4 text-sm num text-slate-600">{row.last}</td><td className="px-4 py-4 text-right"><button onClick={()=>inspectRow(row)} className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-teal-700">Inspect <ChevronRight size={14}/></button></td></tr>)}</tbody></table>{filteredRows.length===0&&<div className="py-16 text-center text-sm text-slate-500">No rockslope records match this filter.</div>}</div>
      <p className="mt-3 text-xs text-slate-600"><strong>Code key:</strong> SD Senai-Desaru · EB/WB/NB/SB travel bound · ML mainline · IC interchange · BSE Bandar Senai IC. Risk and inspection dates remain unset until a field inspection is completed.</p>
    </div>
  </main>;

  return <main className="workbench min-h-screen bg-slate-50 text-slate-900">
    <header className="workbench-header sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-none lg:px-5">
      <div className="flex min-w-0 items-center gap-1 text-sm sm:gap-2"><button aria-label="Back to rockslope inventory" onClick={()=>setView("inventory")} className="inline-flex h-9 items-center gap-2 rounded-md px-2 font-semibold text-slate-700 hover:bg-slate-100"><ArrowLeft size={16}/><span className="hidden sm:inline">SDEB</span></button><span className="hidden text-slate-300 sm:inline">/</span><span className="hidden text-slate-600 sm:inline">Rockslope Inventory</span><code className="max-w-[32vw] truncate rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 sm:ml-1 sm:max-w-[42vw]">{value("slopeId")||"NEW SLOPE"}</code><span title={syncError||undefined} className={`hidden text-xs font-semibold lg:inline ${syncStatus==="error"?"text-red-700":"text-slate-500"}`}>{syncStatus==="synced"?"Cloud synced":syncStatus==="saving"?"Saving…":syncStatus==="connecting"?"Connecting…":syncStatus==="error"?"Sync error":"Local mode"}</span></div><div className="flex shrink-0 items-center gap-1 sm:gap-2"><button aria-label="Save draft" title="Save draft" onClick={saveDraft} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Save size={14}/><span className="hidden sm:inline">{saved?"Draft saved":"Save draft"}</span></button><button aria-label="Export Word document" title="Export Word document" disabled={wordExporting} onClick={exportWord} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"><FileDown size={14}/><span className="hidden sm:inline">{wordExporting?"Preparing Word…":"Export Word"}</span></button><button aria-label="Export Proforma PDF" title="Export Proforma PDF" onClick={()=>setPreview(true)} className="inline-flex h-9 items-center gap-2 rounded-md bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"><FileText size={14}/><span className="hidden sm:inline">Export Proforma PDF</span></button></div>
      <div className="mx-auto flex max-w-[1200px] items-stretch overflow-x-auto px-4 sm:px-6">{steps.map((label,index)=><button key={label} onClick={()=>setStep(index)} className={`group flex min-w-[190px] flex-1 items-center gap-3 border-b-2 px-2 py-3 text-left ${index===step?"border-teal-700 bg-teal-50/60":"border-slate-200"}`}><span className={`text-xs font-bold num ${index===step?"text-teal-800":index<step?"text-teal-700":"text-slate-400"}`}>{index<step?<Check size={14}/>:`0${index+1}`}</span><span className={`text-xs font-semibold ${index===step?"text-slate-950":"text-slate-500"}`}>{label}</span></button>)}</div>
    </header>
    <div className="workbench-grid"><aside className="step-sidebar border-r border-slate-200 bg-white" aria-label="Inspection steps"><nav className="step-navigation">{steps.map((label,index)=><button key={label} onClick={()=>setStep(index)} aria-current={index===step?"step":undefined} className={`step-link ${index===step?"is-active":""}`}><span className="num text-xs font-semibold">0{index+1}</span><span>{label}</span>{index<step&&<Check size={14} className="ml-auto text-teal-700"/>}</button>)}</nav><div className="sidebar-progress"><div className="flex items-center justify-between text-xs"><span className="font-semibold text-slate-700">Field completion</span><span className="num text-slate-500">{loggedFields}/42</span></div><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-slate-700" style={{width:`${Math.round(loggedFields/42*100)}%`}}/></div><p className="mt-2 text-xs text-slate-500">Fields logged on this device</p></div></aside><section className="form-pane min-w-0 bg-slate-50"><div className="mx-auto max-w-3xl px-4 py-7 sm:px-6">
      <div className="mb-8 flex items-start justify-between gap-5 border-b border-slate-300 pb-5"><div><h1 className="text-3xl font-semibold tracking-tight text-slate-950">{steps[step]}</h1><p className="mt-2 text-xs font-semibold text-teal-800 num">FIELD SECTION {step+1} OF 4</p></div><div className="flex gap-2"><button onClick={saveDraft} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"><Save size={14}/>{saved?"Draft saved":"Save draft"}</button><button onClick={()=>{setForm(initialForm);replaceImages([]);setSyncError("");setSaved(false)}} className="inline-flex h-9 items-center gap-2 rounded-md px-3 text-xs font-semibold text-slate-500"><RotateCcw size={14}/>Reset</button></div></div>
      {(syncError||wordExportError)&&<div role="alert" className="mb-5 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800"><AlertTriangle className="mt-0.5 shrink-0" size={16}/><span>{wordExportError||syncError}</span></div>}

      <div className="space-y-5">
        {step===0&&<StepOne form={form} value={value} set={set} rows={rows} selectSlope={selectSlope} gpsStatus={gpsStatus} acquireGps={acquireGps}/>}
        {step===1&&<StepTwo value={value} set={set} rx={rx}/>} 
        {step===2&&<StepThree form={form} value={value} set={set} toggleMulti={toggleMulti}/>} 
        {step===3&&<StepFour value={value} set={set} images={images} fileRef={fileRef} addImages={addImages} rx={rx}/>} 
      </div>
    </div>
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white px-4 py-3"><div className="mx-auto flex max-w-3xl items-center justify-between gap-3"><button disabled={step===0} onClick={()=>setStep(s=>Math.max(0,s-1))} className="inline-flex h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-30"><ArrowLeft size={15}/>Previous step</button><span className="hidden text-xs text-slate-500 sm:block">{saved?"Draft saved locally":"Changes stored when you save"}</span>{step<3?<button onClick={()=>setStep(s=>s+1)} className="inline-flex h-10 items-center gap-2 rounded-md border border-teal-700 bg-white px-4 text-sm font-semibold text-teal-800 hover:bg-teal-50">Continue to next step <ChevronRight size={15}/></button>:<button onClick={()=>setPreview(true)} className="inline-flex h-10 items-center gap-2 rounded-md border border-teal-700 bg-white px-4 text-sm font-semibold text-teal-800 hover:bg-teal-50">Review proforma <ChevronRight size={15}/></button>}</div></div>
    </section><TelemetryPanel step={step} value={value} rx={rx} onReference={()=>setDrawer(true)}/></div>
    {drawer&&<ReferenceDrawer onClose={()=>setDrawer(false)}/>} 
    {preview&&<PreviewModal form={form} value={value} images={images} rx={rx} onClose={()=>setPreview(false)} onFinish={finishInspection} onExportWord={exportWord} saving={syncStatus==="saving"} wordExporting={wordExporting} saveError={syncError} wordError={wordExportError}/>}
  </main>;
}

function TopNav(){return <header className="survey-masthead"><div className="mx-auto flex h-16 max-w-[1440px] items-center px-4 sm:px-6 lg:px-8"><div className="sdeb-mark mr-4" aria-hidden="true"><i/><i/><i/></div><strong className="text-sm tracking-tight text-white">SDEB</strong><span className="mx-3 h-5 w-px bg-white/25"/><span className="text-sm text-slate-300">Rockslope field register</span><span className="ml-auto text-xs font-semibold text-slate-300 num">SDEB / RS / 2026</span></div></header>}

function TelemetryPanel({step,value,rx,onReference}:{step:number;value:(n:string)=>string;rx:number;onReference:()=>void}){
  const risk=riskMeta[rx-1];
  const summary=[["Route",value("route")],["Section",`${value("section")} / ${value("subSection")}`],["KM",[value("startKm"),value("endKm")].filter(Boolean).join(" - ")||"Not set"],["Inspector",value("inspectedBy")||"Not set"]];
  return <aside className="telemetry-pane border-l border-slate-200 bg-white"><div className="telemetry-inner">
    <section className="telemetry-section"><div className="micro-header">Live RX risk</div><div className="mt-4 flex items-start justify-between gap-4"><div><div className="flex items-baseline gap-2"><strong className="num text-3xl tracking-tight text-slate-950">{value("rl")} × {value("rf")} = {rx}</strong></div><p className="mt-1 text-xs text-slate-500">RL × RF = RX</p></div><RiskBadge score={rx}/></div><div className="mt-4 border-t border-slate-200 pt-3"><p className="text-xs text-slate-500">Required inspection frequency</p><p className="num mt-1 text-lg font-semibold text-slate-950">{risk.frequency} months</p></div></section>
    <section className="telemetry-section"><div className="flex items-center justify-between gap-3"><div className="micro-header">Engineering schematic</div><span className="text-xs text-slate-500">Step 0{step+1}</span></div><div className="schematic-stage"><DynamicSchematic step={step} value={value}/></div><button onClick={onReference} className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-md border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"><PanelRightOpen size={14}/>Open full field reference</button></section>
    <section className="telemetry-section"><div className="micro-header">Quick summary</div><dl className="mt-2 divide-y divide-slate-200">{summary.map(([label,data])=><div key={label} className="grid grid-cols-[82px_1fr] gap-3 py-3"><dt className="text-xs text-slate-500">{label}</dt><dd className={`text-right text-xs font-semibold text-slate-800 ${label==="KM"?"num":""}`}>{data}</dd></div>)}</dl></section>
  </div></aside>;
}

function DynamicSchematic({step,value}:{step:number;value:(n:string)=>string}){
  if(step===0)return <div className="w-full text-center"><svg viewBox="0 0 260 150" className="mx-auto h-36 w-full" aria-label="WGS84 field position schematic"><path d="M18 118C62 91 89 107 126 79s74-31 116-55" fill="none" stroke="var(--schematic-fill)" strokeWidth="12" strokeLinecap="round"/><path d="M18 118C62 91 89 107 126 79s74-31 116-55" fill="none" stroke="var(--schematic-muted)" strokeWidth="2" strokeDasharray="8 7"/><circle cx="126" cy="79" r="18" fill="var(--schematic-accent-soft)" stroke="var(--schematic-accent)" strokeWidth="2"/><circle cx="126" cy="79" r="5" fill="var(--schematic-accent)"/><path d="M102 127h48M108 137h36" stroke="var(--schematic-line)" strokeWidth="2"/></svg><p className="text-xs font-semibold text-slate-700">{value("latitude")&&value("longitude")?`${value("latitude")}, ${value("longitude")}`:"Capture GPS to position the slope"}</p></div>;
  if(step===1){const cut=value("slopeType")!=="Embankment";const profile=(value("crossSection")||"Straight").toLowerCase() as "concave"|"straight"|"convex";return <div><svg viewBox="0 0 260 125" className="h-28 w-full" aria-label={`${value("slopeType")} slope schematic`}><path d="M12 100H248" stroke="var(--schematic-ink)" strokeWidth="3"/><path d={cut?"M18 100H82L150 28H238":"M18 28H90L164 100H242"} fill="var(--schematic-surface)" stroke="var(--schematic-muted)" strokeWidth="3"/><path d="M92 100h80" stroke="var(--schematic-accent)" strokeWidth="6"/><text x="132" y="116" textAnchor="middle" fontSize="10" fill="var(--schematic-muted)">CARRIAGEWAY</text></svg><div className="mt-2 border-t border-slate-200 pt-2"><ProfileGraphic type={profile}/></div><p className="mt-1 text-center text-xs font-semibold text-slate-700">{value("slopeType")} · {value("crossSection")} profile</p></div>}
  if(step===2)return <div><FailureGraphic type={value("failureMode")}/><div className="mt-3 border-t border-slate-200 pt-3"><p className="text-center text-xs font-semibold text-slate-800">{value("failureMode")}</p><p className="mt-1 text-center text-xs text-slate-500">Observed failure mechanism</p></div></div>;
  return <div><svg viewBox="0 0 260 140" className="h-36 w-full" aria-label="Damage response timeline"><path d="M30 72H230" stroke="var(--schematic-fill)" strokeWidth="3"/><circle cx="42" cy="72" r="8" fill="var(--schematic-accent)"/><circle cx="130" cy="72" r="8" fill="white" stroke="var(--schematic-muted)" strokeWidth="2"/><circle cx="218" cy="72" r="8" fill="white" stroke="var(--schematic-muted)" strokeWidth="2"/><text x="42" y="101" textAnchor="middle" fontSize="10" fill="var(--schematic-muted)">INSPECT</text><text x="130" y="101" textAnchor="middle" fontSize="10" fill="var(--schematic-muted)">MITIGATE</text><text x="218" y="101" textAnchor="middle" fontSize="10" fill="var(--schematic-muted)">CLOSE</text></svg><p className="text-center text-xs font-semibold text-slate-700">Inspection response sequence</p></div>;
}

function StepOne({form,value,set,rows,selectSlope,gpsStatus,acquireGps}:{form:FormState;value:(n:string)=>string;set:(n:string,v:string)=>void;rows:InventoryRow[];selectSlope:(designation:string)=>void;gpsStatus:string;acquireGps:()=>void}){
  const lat=Number(value("latitude")),lon=Number(value("longitude")); const hasMap=Number.isFinite(lat)&&Number.isFinite(lon)&&value("latitude")!=="";
  const bbox=hasMap?`${lon-.008}%2C${lat-.006}%2C${lon+.008}%2C${lat+.006}`:"";
  return <><Section title="Inspection metadata" description="Field visit details recorded with the inspection." icon={<ClipboardCheck size={18}/>}><div className="grid gap-4 md:grid-cols-4"><Field label="Inspected By" name="inspectedBy" value={value("inspectedBy")} onChange={set}/><Field label="Date" name="date" value={value("date")} onChange={set} type="date"/><Field label="Time" name="time" value={value("time")} onChange={set} type="time"/><Segmented label="Period" name="meridiem" value={value("meridiem")} options={["AM","PM"]} onChange={set} compact/></div><div className="mt-5"><Segmented label="Weather" name="weather" value={value("weather")} options={["Sunny","Cloudy","Light Rain","Heavy Rain"]} onChange={set}/></div></Section>
  <Section title="Slope identification" description="Select one official asset before recording the inspection." icon={<Mountain size={18}/>}><div className="grid gap-4 md:grid-cols-3"><SlopeSelectField value={value("slopeId")} rows={rows} onChange={selectSlope}/><Field label="Number" name="number" value={value("number")} onChange={set}/><Field label="HAQS Ref. Number" name="haqs" value={value("haqs")} onChange={set}/><Field label="Slope Number" name="slopeNumber" value={value("slopeNumber")} onChange={set}/><Field label="Slope Name" name="slopeName" value={value("slopeName")} onChange={set}/><Field label="LLM ID" name="llmId" value={value("llmId")} onChange={set}/><Field label="LLM Ref. Number" name="llmRef" value={value("llmRef")} onChange={set}/></div></Section>
  <Section title="WGS84 field position" description="Acquire a fresh device position; manual entry remains available." icon={<Navigation size={18}/>}><div className="grid overflow-hidden rounded-md border border-slate-200 lg:grid-cols-[1fr_340px]"><div className="p-5"><div className="mb-4 flex items-center justify-between gap-3"><div><p className="text-sm font-semibold">GPS position</p><p className="mt-1 text-xs text-slate-500">{gpsStatus}</p></div><button onClick={acquireGps} className="rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold">Acquire GPS</button></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Latitude (WGS84)" name="latitude" value={value("latitude")} onChange={set}/><Field label="Longitude (WGS84)" name="longitude" value={value("longitude")} onChange={set}/></div>{value("gpsAccuracy")&&<p className="mt-3 text-xs font-medium text-teal-700 num">Reported accuracy: +/-{value("gpsAccuracy")} m</p>}</div><div className="min-h-56 border-t border-slate-200 bg-slate-100 lg:border-l lg:border-t-0">{hasMap?<iframe title="Captured slope location" loading="lazy" className="h-full min-h-56 w-full" src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`}/>:<div className="grid h-full min-h-56 place-items-center text-center text-xs text-slate-400"><span><MapPin className="mx-auto mb-2"/>Map appears after coordinates are captured</span></div>}</div></div></Section>
  <Section title="Location & classification" icon={<MapPin size={18}/>}><div className="grid gap-6 lg:grid-cols-2"><Segmented label="Section" name="section" value={value("section")} options={["P1","P2","P3","P4"]} onChange={set}/><Segmented label="Bound" name="bound" value={value("bound")} options={["East","West","North","South"]} onChange={set}/><Segmented label="Locality of Feature" name="locality" value={value("locality")} options={["Mainline","Interchange","Toll plaza","Toll"]} onChange={set}/><Segmented label="Surface Type" name="surface" value={value("surface")} options={["Rockslope / Exposed Rock","Vegetated","Hydro Seeding"]} onChange={set}/><Segmented label="Slope Type" name="slopeType" value={value("slopeType")} options={["Cut","Embankment"]} onChange={set}/><Segmented label="Sub-Section" name="subSection" value={value("subSection")} options={["P11","P21","P31","P32","P41","P42","P43"]} onChange={set}/><Segmented label="Route" name="route" value={value("route")} options={["Senai - Desaru","PGC","Link - Road"]} onChange={set}/><SelectField label="Feature Name" name="feature" value={value("feature")} onChange={set} options={["Bandar Senai IC","Ulu Tiram IC","Ulu Tiram Toll Plaza","Senai Toll Plaza","Cahaya Baru Toll Plaza","PGC IC","Cahaya Baru","-"]}/><SelectField label="Ramp ID" name="ramp" value={value("ramp")} onChange={set} options={["-","1","2","3","4","5","6","7","8"]}/></div><div className="mt-6 grid gap-4 md:grid-cols-3"><Field label="Start KM" name="startKm" value={value("startKm")} onChange={set}/><Field label="End KM" name="endKm" value={value("endKm")} onChange={set}/><Field label="Slope Designation" name="designation" value={value("designation")} onChange={set}/></div>{value("surface")==="Rockslope / Exposed Rock"&&<label className="mt-5 block"><span className="field-label">Rock face / geological notes</span><textarea className="field-input min-h-24" value={value("geologicalNotes")} onChange={e=>set("geologicalNotes",e.target.value)} placeholder="Lithology, joint sets, discontinuities, weathering grade..."/></label>}</Section></>;
}

function StepTwo({value,set,rx}:{value:(n:string)=>string;set:(n:string,v:string)=>void;rx:number}){
  return <><Section title="Slope geometry" description="Dimensions and berm arrangement measured in the field." icon={<Ruler size={18}/>}><div className="grid gap-4 md:grid-cols-3"><Segmented label="Number of Berm" name="berms" value={value("berms")} options={["1","2","3","4","5","Other"]} onChange={set}/><Field label="Type of Berm" name="bermType" value={value("bermType")} onChange={set}/><Field label="Slope Height (m)" name="height" value={value("height")} onChange={set} type="number"/><Field label="Slope Length (m)" name="length" value={value("length")} onChange={set} type="number"/><Field label="Slope Angle (deg)" name="angle" value={value("angle")} onChange={set} type="number"/><Field label="Slope Area (sqkm)" name="area" value={value("area")} onChange={set} type="number"/></div></Section>
  <Section title="Slope profile" description="Select the diagram that best matches the observed face." icon={<SlidersHorizontal size={18}/>}><p className="field-label">Cross-section</p><div className="grid gap-3 sm:grid-cols-3">{(["Concave","Straight","Convex"] as const).map(type=><button key={type} onClick={()=>set("crossSection",type)} className={`rounded-md border p-3 ${value("crossSection")===type?"border-teal-700 ring-2 ring-teal-700/10":"border-slate-200"}`}><ProfileGraphic type={type.toLowerCase() as "concave"|"straight"|"convex"}/><span className="text-sm font-semibold">{type}</span></button>)}</div><div className="mt-6"><Segmented label="Topographic position" name="topography" value={value("topography")} options={["Top","Middle","Base","Basin","Sideling embankment"]} onChange={set}/></div></Section>
  <Section title="SDEB risk matrix" description="RL x RF automatically determines overall slope risk and inspection frequency." icon={<Activity size={18}/>}><div className="grid gap-7 lg:grid-cols-[270px_1fr]"><div className="space-y-5"><Segmented label="RL - Risk to road users & traffic" name="rl" value={value("rl")} options={["1","2","3","4","5"]} onChange={set}/><Segmented label="RF - Relative risk of failure" name="rf" value={value("rf")} options={["1","2","3","4","5"]} onChange={set}/><div className={`rounded-md p-4 ${riskMeta[rx-1].cls}`}><p className="text-xs font-semibold opacity-80">Calculated overall risk</p><div className="mt-2 flex items-end justify-between"><strong className="text-4xl num">RX {rx}</strong><span className="text-sm font-semibold">{riskMeta[rx-1].label}</span></div><p className="mt-3 border-t border-white/30 pt-3 text-xs">Inspection frequency: {riskMeta[rx-1].frequency} months</p></div></div><RiskMatrix rl={Number(value("rl"))} rf={Number(value("rf"))}/></div></Section></>;
}
function RiskMatrix({rl,rf}:{rl:number;rf:number}){return <div className="overflow-x-auto"><div className="min-w-[470px]"><div className="mb-2 pl-16 text-center text-xs font-semibold text-slate-500">RL - Risk to road users & traffic</div><div className="grid grid-cols-[52px_repeat(5,1fr)] gap-1"><div/><>{[1,2,3,4,5].map(n=><div key={n} className="py-2 text-center text-xs font-bold num">{n}</div>)}</>{[1,2,3,4,5].map(r=><div key={`row-${r}`} className="contents"><div className="grid place-items-center text-xs font-bold num">RF {r}</div>{[1,2,3,4,5].map(c=>{const score=riskMatrix[r-1][c-1];return <div key={`${r}-${c}`} className={`grid h-14 place-items-center rounded-sm text-sm font-bold num ${riskMeta[score-1].cls} ${rf===r&&rl===c?"ring-4 ring-slate-950 ring-offset-2":""}`}>{score}</div>})}</div>)}</div></div></div>}

function StepThree({form,value,set,toggleMulti}:{form:FormState;value:(n:string)=>string;set:(n:string,v:string)=>void;toggleMulti:(n:string,v:string)=>void}){
  const protections=["None","Normal Filled","Gabion","Rock Filled","Soil Nailing & Guniting","Horizontal Drain","Rockfall Netting / Mesh","Rock Bolts / Anchors"];
  return <><Section title="Condition observations" description="Surface, drainage and rockslope-specific distress indicators." icon={<AlertTriangle size={18}/>}><div className="grid gap-6 lg:grid-cols-2"><Segmented label="Surface Condition" name="surfaceCondition" value={value("surfaceCondition")} options={["Good","Fair","Average","Poor"]} onChange={set}/><Segmented label="Drainage Condition" name="drainageCondition" value={value("drainageCondition")} options={["Good","Fair","Average"]} onChange={set}/><Segmented label="Distress Condition" name="distress" value={value("distress")} options={["None","Erosion","Loose Blocks / Ravelling","Joint / Fracture Opening"]} onChange={set}/><Field label="Grass / Vegetation Height" name="vegetationHeight" value={value("vegetationHeight")} onChange={set}/></div><div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[["Vertical Movement","verticalMovement"],["Horizontal Movement","horizontalMovement"],["Slips / Slides","slips"],["Erosion / Scour","erosion"],["Spring / Water Marks","water"],["Drain Blockage","drainBlockage"]].map(([label,name])=><Segmented key={name} label={label} name={name} value={value(name)} options={["Yes","No"]} onChange={set} compact/>)}</div></Section>
  <Section title="Existing stabilisation works" description="Select every treatment visible at the inspection site." icon={<Wrench size={18}/>}><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{protections.map(item=>{const active=((form.stabilisation as string[])||[]).includes(item);return <button key={item} onClick={()=>toggleMulti("stabilisation",item)} className={`flex items-center gap-2 rounded-md border p-3 text-left text-sm font-medium ${active?"border-teal-700 bg-teal-50 text-teal-800":"border-slate-200 bg-white text-slate-600"}`}><span className={`grid h-4 w-4 place-items-center rounded-sm border ${active?"border-teal-700 bg-teal-700 text-white":"border-slate-300"}`}>{active&&<Check size={11}/>}</span>{item}</button>})}</div><div className="mt-6"><Segmented label="Overall Condition (Cx)" name="overallCondition" value={value("overallCondition")} options={["1","2","3","Other"]} onChange={set}/></div></Section>
  <Section title="Failure mode" description="Select the mechanism that best matches the observed rockslope movement." icon={<Eye size={18}/>}><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{["Rotational slide","Translational slide","Toppling","Debris flow"].map(type=><button type="button" key={type} onClick={()=>set("failureMode",type)} aria-pressed={value("failureMode")===type} className={`rounded-md border p-3 text-left ${value("failureMode")===type?"border-teal-600 bg-teal-50 text-teal-900":"border-slate-200 bg-white text-slate-700 hover:border-slate-300"}`}><FailureGraphic type={type}/><span className="mt-2 block text-center text-xs font-semibold">{type}</span></button>)}</div></Section></>;
}

function StepFour({value,set,images,fileRef,addImages,rx}:{value:(n:string)=>string;set:(n:string,v:string)=>void;images:InspectionImage[];fileRef:React.RefObject<HTMLInputElement|null>;addImages:(f:FileList|null)=>void;rx:number}){
  return <><Section title="Damage & maintenance" description="Evidence, mitigation and proposed repair actions." icon={<Camera size={18}/>}><div className="grid gap-4 md:grid-cols-3"><Field label="Slope Update Date" name="updateDate" value={value("updateDate")} onChange={set} type="date"/><Field label="Slope Damage Date" name="damageDate" value={value("damageDate")} onChange={set} type="date"/><Field label="Expected Repair Completion" name="repairCompletion" value={value("repairCompletion")} onChange={set} type="date"/></div><div className="mt-5"><input ref={fileRef} type="file" multiple accept="image/*" className="hidden" onChange={e=>addImages(e.target.files)}/><button onClick={()=>fileRef.current?.click()} className="flex min-h-36 w-full flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50 text-slate-500 hover:border-teal-600 hover:text-teal-700"><ImagePlus size={24}/><strong className="mt-2 text-sm">Add slope damage images</strong><span className="mt-1 text-xs">Camera or files - up to 6</span></button>{images.length>0&&<div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">{images.map((image,index)=><figure key={image.url} className="overflow-hidden rounded-md border border-slate-200 bg-white"><img src={image.url} alt={`Slope damage photograph ${index+1}: ${image.name}`} loading="lazy" decoding="async" width={640} height={480} className="aspect-[4/3] w-full object-cover"/><figcaption className="truncate px-3 py-2 text-xs text-slate-500">{image.name}</figcaption></figure>)}</div>}</div><div className="mt-5 grid gap-4"><TextArea label="Slope Mitigation" name="mitigation" value={value("mitigation")} set={set}/><TextArea label="Proposed Repair Method" name="repairMethod" value={value("repairMethod")} set={set}/><TextArea label="Remarks" name="remarks" value={value("remarks")} set={set}/></div></Section>
  <Section title="Inspection & response management" description="Risk response dates aligned to the calculated RX class." icon={<ClipboardCheck size={18}/>}><div className="mb-5 flex flex-wrap items-center gap-3 rounded-md border border-slate-200 bg-slate-50 p-4"><RiskBadge score={rx}/><span className="text-sm text-slate-500">Inspection frequency</span><strong className="text-sm num">{riskMeta[rx-1].frequency} months</strong></div><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"><Field label="Date last Condition Rating Completed" name="lastRating" value={value("lastRating")} onChange={set} type="date"/><Field label="Date next Condition Rating Due" name="nextRating" value={value("nextRating")} onChange={set} type="date"/><Field label="Date Condition Rating Actually Completed" name="actualRating" value={value("actualRating")} onChange={set} type="date"/><Field label="Risk Mitigation Plan Due" name="mitigationDue" value={value("mitigationDue")} onChange={set} type="date"/><Field label="Required Response Time" name="responseTime" value={value("responseTime")} onChange={set}/><Field label="Rectification Works Due Date" name="worksDue" value={value("worksDue")} onChange={set} type="date"/><Field label="Actual Date Rectification Works Completed" name="worksCompleted" value={value("worksCompleted")} onChange={set} type="date"/></div></Section></>;
}
function TextArea({label,name,value,set}:{label:string;name:string;value:string;set:(n:string,v:string)=>void}){return <label><span className="field-label">{label}</span><textarea className="field-input min-h-24" value={value} onChange={e=>set(name,e.target.value)}/></label>}

function ReferenceDrawer({onClose}:{onClose:()=>void}){const dialogRef=useAccessibleDialog(onClose);return <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/25" onMouseDown={onClose}><aside ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="field-reference-title" tabIndex={-1} onMouseDown={e=>e.stopPropagation()} className="h-full w-full max-w-xl overflow-y-auto border-l border-slate-200 bg-white p-5 shadow-none"><div className="flex items-start justify-between border-b border-slate-200 pb-4"><div><p className="text-xs font-semibold text-teal-700">FIELD REFERENCE</p><h2 id="field-reference-title" className="mt-1 text-xl font-semibold tracking-tight">Rockslope schematics</h2></div><button aria-label="Close field reference" onClick={onClose} className="rounded-md border border-slate-200 p-2"><X size={17}/></button></div><div className="space-y-7 py-6"><div><h3 className="text-sm font-semibold">Cut vs. embankment slope</h3><div className="mt-3 grid grid-cols-2 gap-3">{["Cut slope","Embankment"].map((name,i)=><div key={name} className="rounded-md border border-slate-200 p-3"><svg viewBox="0 0 150 80" className="h-24 w-full" aria-hidden="true"><path d={i===0?"M8 68h50l25-30h22l32-28":"M8 15h45l30 30h22l32 23"} fill="none" stroke="var(--schematic-ink)" strokeWidth="3"/><path d="M8 68h130" stroke="var(--schematic-accent)" strokeWidth="5"/><text x="74" y="76" textAnchor="middle" fontSize="9">ROAD</text></svg><p className="text-center text-xs font-semibold">{name}</p></div>)}</div></div><div><h3 className="text-sm font-semibold">Cross-section profiles</h3><div className="mt-3 grid grid-cols-3 gap-2">{(["concave","straight","convex"] as const).map(type=><div key={type} className="rounded border border-slate-200 p-2"><ProfileGraphic type={type}/><p className="text-center text-xs capitalize">{type}</p></div>)}</div></div><div><h3 className="text-sm font-semibold">Common failure types</h3><div className="mt-3 grid grid-cols-2 gap-3">{["Rotational slide","Translational / wedge slide","Toppling","Debris flow"].map(type=><div key={type} className="rounded border border-slate-200 p-3"><FailureGraphic type={type}/><p className="text-center text-xs font-medium">{type}</p></div>)}</div></div><div><h3 className="text-sm font-semibold">Erosion face condition</h3><div className="mt-3 grid grid-cols-3 gap-2">{["Sheet","Rill","Gully"].map((type,i)=><div key={type} className="rounded border border-slate-200 p-3"><svg viewBox="0 0 100 70" className="h-16 w-full" aria-hidden="true"><path d="M10 15L90 35L70 63L8 45Z" fill="var(--schematic-fill)" stroke="var(--schematic-muted)"/><path d={i===0?"M22 27L70 40":i===1?"M28 24L43 51M48 30L58 55":"M50 26C42 38 68 44 54 58"} stroke="var(--schematic-warning)" strokeWidth={i===2?5:2} fill="none"/></svg><p className="text-center text-xs">{type} erosion</p></div>)}</div></div></div></aside></div>}

function PreviewModal({form,value,images,rx,onClose,onFinish,onExportWord,saving,wordExporting,saveError,wordError}:{form:FormState;value:(n:string)=>string;images:InspectionImage[];rx:number;onClose:()=>void;onFinish:()=>void|Promise<void>;onExportWord:()=>void|Promise<void>;saving:boolean;wordExporting:boolean;saveError:string;wordError:string}){
  const dialogRef=useAccessibleDialog(onClose);
  const coordinates=[value('latitude'),value('longitude')].filter(Boolean).join(', ');
  const dimensions=[value('height')&&`${value('height')} m high`,value('length')&&`${value('length')} m long`,value('angle')&&`${value('angle')} deg`].filter(Boolean).join(' / ');
  const facts=[['Inspected by',value('inspectedBy')],['Inspection date',value('date')],['Slope ID',value('slopeId')],['Slope name',value('slopeName')],['Coordinates',coordinates],['Route / section',`${value('route')} / ${value('section')}`],['Surface type',value('surface')],['Dimensions',dimensions],['Cross-section',value('crossSection')],['Surface condition',value('surfaceCondition')],['Distress',value('distress')],['Stabilisation',(form.stabilisation as string[]).join(', ')],['Proposed repair',value('repairMethod')]];
  return <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="report-preview-title" tabIndex={-1} className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-3 sm:p-6"><div className="preview-chrome mx-auto mb-4 flex max-w-[900px] items-center justify-between text-white"><div><p className="text-xs font-semibold opacity-70">REPORT PREVIEW</p><h2 id="report-preview-title" className="text-lg font-semibold">SDEB rockslope proforma</h2></div><button aria-label="Close report preview" onClick={onClose} className="rounded-md border border-white/30 p-2"><X size={18}/></button></div>{(saveError||wordError)&&<div className="preview-chrome mx-auto mb-4 max-w-[900px] rounded-md border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-800">{wordError?`Word export failed: ${wordError}`:`Supabase save failed: ${saveError}`}</div>}<article className="print-report mx-auto max-w-[900px] bg-white p-8 text-slate-950 sm:p-12"><header className="flex items-start justify-between border-b-4 border-slate-950 pb-6"><div><p className="text-xs font-bold text-teal-700">SENAI-DESARU EXPRESSWAY BERHAD</p><h1 className="mt-2 text-2xl font-bold tracking-tight">ROCKSLOPE INSPECTION PROFORMA</h1></div><div className="text-right text-xs"><strong>{value('slopeId')||'NEW RECORD'}</strong><p className="mt-1 text-slate-500">Field inspection</p></div></header><div className={`my-6 flex items-center justify-between rounded-md p-5 ${riskMeta[rx-1].cls}`}><div><p className="text-xs opacity-80">Overall slope risk</p><strong className="text-xl">{riskMeta[rx-1].label}</strong></div><strong className="text-4xl num">RX {rx}</strong></div>{['Identification & location','Geometry & risk','Condition & failure','Damage & response'].map((title,index)=><section key={title} className="print-section mb-6"><h2 className="border-l-4 border-teal-700 bg-slate-100 px-3 py-2 text-sm font-bold">0{index+1} {title}</h2><div className="mt-3 grid grid-cols-2 border-l border-t border-slate-200">{facts.slice(index===0?0:index===1?7:index===2?9:12,index===0?7:index===1?9:index===2?12:13).map(([label,data])=><div key={label} className="min-h-16 border-b border-r border-slate-200 p-3"><p className="text-[10px] text-slate-500">{label}</p><strong className="mt-1 block text-xs">{data||'Not recorded'}</strong></div>)}</div></section>)}{images.length>0&&<section className="print-section"><h2 className="border-l-4 border-teal-700 bg-slate-100 px-3 py-2 text-sm font-bold">Site photographs</h2><div className="print-photos mt-3 grid grid-cols-2 gap-3">{images.map((image,index)=><figure key={image.url} className="border border-slate-200"><img src={image.url} className="aspect-[4/3] w-full object-cover" alt={`Slope inspection photograph ${index+1}: ${image.name}`} loading="lazy" decoding="async" width={800} height={600}/><figcaption className="p-2 text-[10px]">Photo {index+1} - {image.name}</figcaption></figure>)}</div></section>}<footer className="mt-8 flex justify-between border-t border-slate-200 pt-3 text-[9px] text-slate-500"><span>SDEB Rockslope Inventory & Inspection</span><span>{new Date().toLocaleString('en-MY')}</span></footer></article><div className="preview-chrome mx-auto mt-4 flex max-w-[900px] flex-wrap justify-end gap-2"><button onClick={onClose} className="rounded-md border border-white/30 px-4 py-2.5 text-sm font-semibold text-white">Back to inspection</button><button disabled={wordExporting} onClick={onExportWord} className="inline-flex items-center gap-2 rounded-md border border-white/30 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60"><FileDown size={16}/>{wordExporting?"Preparing Word…":"Download Word (.docx)"}</button><button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-md border border-white/30 px-4 py-2.5 text-sm font-semibold text-white"><Download size={16}/>Print / save PDF</button><button disabled={saving} onClick={onFinish} className="inline-flex items-center gap-2 rounded-md bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60"><Check size={16}/>{saving?"Saving to Supabase…":"Complete inspection"}</button></div></div>}
