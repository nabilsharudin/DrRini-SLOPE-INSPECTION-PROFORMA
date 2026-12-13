import { getSupabaseBrowserClient } from "./client";

export type SlopeAssetRecord = {
  designation: string;
  route_code: string;
  route_name: string;
  section_code: string;
  subsection_code: string;
  bound_code: string;
  bound_name: string;
  locality_code: string;
  locality_name: string;
  ramp_id: string | null;
  feature_code: string | null;
  feature_name: string | null;
  km: number;
  slope_number: number;
};

export type StoredInspection = {
  slope_designation: string;
  form_data: Record<string, string | string[]>;
  rx: number;
  status: "draft" | "completed";
  image_paths: string[];
  image_urls: string[];
  updated_at: string;
};

export type InspectionPhoto = { name: string; file?: File; storagePath?: string };

function requireClient() {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase environment variables are not configured.");
  return supabase;
}

export async function loadRockslopeWorkspace() {
  const supabase = requireClient();
  const [assetsResult, inspectionsResult] = await Promise.all([
    supabase.from("slope_assets").select("designation,route_code,route_name,section_code,subsection_code,bound_code,bound_name,locality_code,locality_name,ramp_id,feature_code,feature_name,km,slope_number").order("km"),
    supabase.from("inspections").select("slope_designation,form_data,rx,status,image_paths,updated_at").order("updated_at", { ascending: false }),
  ]);
  if (assetsResult.error) throw assetsResult.error;
  if (inspectionsResult.error) throw inspectionsResult.error;
  const inspections = ((inspectionsResult.data ?? []) as Omit<StoredInspection, "image_urls">[]).map(inspection=>({
    ...inspection,
    image_urls: inspection.image_paths.map(path=>supabase.storage.from("inspection-photos").getPublicUrl(path).data.publicUrl),
  }));
  return {
    assets: (assetsResult.data ?? []) as SlopeAssetRecord[],
    inspections,
  };
}

function safeFileName(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "photo.jpg";
}

function safeFolderName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "slope";
}

async function uploadPhotos(slopeDesignation:string,photos:InspectionPhoto[]){
  const supabase=requireClient();
  const uploadBatch=crypto.randomUUID();
  const imagePaths:string[]=photos.flatMap(photo=>photo.storagePath?[photo.storagePath]:[]);
  for(const [index,photo] of photos.entries()){
    if(!photo.file)continue;
    const path=`${safeFolderName(slopeDesignation)}/${uploadBatch}/${String(index+1).padStart(2,"0")}-${safeFileName(photo.name)}`;
    const {error}=await supabase.storage.from("inspection-photos").upload(path,photo.file,{cacheControl:"3600",upsert:false});
    if(error)throw error;
    imagePaths.push(path);
  }
  return imagePaths;
}

export async function persistDraft(input: { slopeDesignation: string; formData: Record<string, string | string[]>; rx: number; photos: InspectionPhoto[] }) {
  const supabase = requireClient();
  const imagePaths=await uploadPhotos(input.slopeDesignation,input.photos);
  const payload:Record<string,unknown>={slope_designation:input.slopeDesignation,form_data:input.formData,rx:input.rx,status:"draft",updated_at:new Date().toISOString()};
  if(imagePaths.length)payload.image_paths=imagePaths;
  const { error } = await supabase.from("inspections").upsert(payload, { onConflict: "slope_designation" });
  if (error) throw error;
  return {imagePaths,imageUrls:imagePaths.map(path=>supabase.storage.from("inspection-photos").getPublicUrl(path).data.publicUrl)};
}

export async function persistInspection(input: { slopeDesignation: string; formData: Record<string, string | string[]>; rx: number; photos: InspectionPhoto[] }) {
  const supabase = requireClient();
  const imagePaths=await uploadPhotos(input.slopeDesignation,input.photos);

  const { error } = await supabase.from("inspections").upsert({
    slope_designation: input.slopeDesignation,
    form_data: input.formData,
    rx: input.rx,
    status: "completed",
    image_paths: imagePaths,
    updated_at: new Date().toISOString(),
  }, { onConflict: "slope_designation" });
  if (error) throw error;
  return {imagePaths,imageUrls:imagePaths.map(path=>supabase.storage.from("inspection-photos").getPublicUrl(path).data.publicUrl)};
}
