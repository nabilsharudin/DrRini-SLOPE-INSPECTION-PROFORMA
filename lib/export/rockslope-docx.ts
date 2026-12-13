export type RockslopeExportForm = Record<string, string | string[]>;

export type RockslopeExportImage = {
  name: string;
  url: string;
};

type ExportInput = {
  form: RockslopeExportForm;
  images: RockslopeExportImage[];
  rx: number;
};

const riskMeta = [
  { label: "Zero risk", frequency: "18–24 months" },
  { label: "Low risk", frequency: "18–24 months" },
  { label: "Moderate risk", frequency: "12 months" },
  { label: "High risk", frequency: "6 months" },
  { label: "Very high risk", frequency: "6 months" },
];

function cleanFilePart(value: string) {
  return value.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "") || "new-record";
}

function fieldValue(form: RockslopeExportForm, name: string) {
  const raw = form[name];
  if (Array.isArray(raw)) return raw.length ? raw.join(", ") : "Not recorded";
  return raw?.trim() || "Not recorded";
}

function imageType(blob: Blob, name: string): "jpg" | "png" | "gif" | "bmp" | null {
  const mime = blob.type.toLowerCase();
  const extension = name.toLowerCase().split(".").pop();
  if (mime.includes("jpeg") || extension === "jpg" || extension === "jpeg") return "jpg";
  if (mime.includes("png") || extension === "png") return "png";
  if (mime.includes("gif") || extension === "gif") return "gif";
  if (mime.includes("bmp") || extension === "bmp") return "bmp";
  return null;
}

async function imageTransformation(blob: Blob) {
  if (typeof createImageBitmap !== "function") return { width: 520, height: 390 };
  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(520 / bitmap.width, 390 / bitmap.height);
    const transformation = {
      width: Math.max(1, Math.round(bitmap.width * scale)),
      height: Math.max(1, Math.round(bitmap.height * scale)),
    };
    bitmap.close();
    return transformation;
  } catch {
    return { width: 520, height: 390 };
  }
}

export async function createRockslopeDocx({ form, images, rx }: ExportInput) {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Footer,
    HeadingLevel,
    ImageRun,
    Packer,
    PageNumber,
    PageOrientation,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = await import("docx");

  const value = (name: string) => fieldValue(form, name);
  const risk = riskMeta[Math.min(Math.max(rx, 1), 5) - 1];
  const coordinates = [value("latitude"), value("longitude")]
    .filter((item) => item !== "Not recorded")
    .join(", ") || "Not recorded";
  const inspectionTime = value("time") === "Not recorded"
    ? "Not recorded"
    : `${value("time")} ${value("meridiem") === "Not recorded" ? "" : value("meridiem")}`.trim();

  const sections: Array<{ title: string; fields: Array<[string, string]> }> = [
    {
      title: "Identification and location",
      fields: [
        ["Inspected by", value("inspectedBy")],
        ["Inspection date", value("date")],
        ["Inspection time", inspectionTime],
        ["Weather", value("weather")],
        ["Slope ID", value("slopeId")],
        ["Slope name", value("slopeName")],
        ["Slope number", value("slopeNumber")],
        ["Number", value("number")],
        ["HAQS reference number", value("haqs")],
        ["LLM ID", value("llmId")],
        ["LLM reference number", value("llmRef")],
        ["WGS84 coordinates", coordinates],
        ["GPS reported accuracy", value("gpsAccuracy") === "Not recorded" ? "Not recorded" : `±${value("gpsAccuracy")} m`],
        ["Route", value("route")],
        ["Section and sub-section", `${value("section")} / ${value("subSection")}`],
        ["Bound", value("bound")],
        ["Locality", value("locality")],
        ["Feature", value("feature")],
        ["Ramp ID", value("ramp")],
        ["Start–end KM", `${value("startKm")} – ${value("endKm")}`],
        ["Surface type", value("surface")],
        ["Slope type", value("slopeType")],
        ["Slope designation", value("designation")],
        ["Geological notes", value("geologicalNotes")],
      ],
    },
    {
      title: "Geometry and risk matrix",
      fields: [
        ["Number of berms", value("berms")],
        ["Berm type", value("bermType")],
        ["Slope height", value("height") === "Not recorded" ? "Not recorded" : `${value("height")} m`],
        ["Slope length", value("length") === "Not recorded" ? "Not recorded" : `${value("length")} m`],
        ["Slope angle", value("angle") === "Not recorded" ? "Not recorded" : `${value("angle")}°`],
        ["Slope area", value("area") === "Not recorded" ? "Not recorded" : `${value("area")} km²`],
        ["Cross-section", value("crossSection")],
        ["Topographic position", value("topography")],
        ["RL, risk to road users and traffic", value("rl")],
        ["RF, relative risk of failure", value("rf")],
        ["RX, overall slope risk", `${rx} — ${risk.label}`],
        ["Required inspection frequency", risk.frequency],
      ],
    },
    {
      title: "Condition and failure modes",
      fields: [
        ["Surface condition", value("surfaceCondition")],
        ["Drainage condition", value("drainageCondition")],
        ["Distress condition", value("distress")],
        ["Grass or vegetation height", value("vegetationHeight")],
        ["Vertical movement", value("verticalMovement")],
        ["Horizontal movement", value("horizontalMovement")],
        ["Slips or slides", value("slips")],
        ["Erosion or scour", value("erosion")],
        ["Spring or water marks", value("water")],
        ["Drain blockage", value("drainBlockage")],
        ["Existing stabilisation works", value("stabilisation")],
        ["Overall condition", value("overallCondition")],
        ["Failure mode", value("failureMode")],
      ],
    },
    {
      title: "Damage and response plan",
      fields: [
        ["Slope update date", value("updateDate")],
        ["Slope damage date", value("damageDate")],
        ["Slope mitigation", value("mitigation")],
        ["Proposed repair method", value("repairMethod")],
        ["Expected repair completion", value("repairCompletion")],
        ["Remarks", value("remarks")],
        ["Last condition rating completed", value("lastRating")],
        ["Next condition rating due", value("nextRating")],
        ["Condition rating actually completed", value("actualRating")],
        ["Risk mitigation plan due", value("mitigationDue")],
        ["Required response time", value("responseTime")],
        ["Rectification works due", value("worksDue")],
        ["Rectification works completed", value("worksCompleted")],
      ],
    },
  ];

  const border = { style: BorderStyle.SINGLE, size: 1, color: "D9D9D9" };
  const fieldTable = (fields: Array<[string, string]>) => new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
    rows: fields.map(([label, data]) => new TableRow({
      children: [
        new TableCell({
          width: { size: 34, type: WidthType.PERCENTAGE },
          shading: { type: ShadingType.CLEAR, fill: "F1F5F9" },
          margins: { top: 90, bottom: 90, left: 120, right: 120 },
          children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, size: 20 })] })],
        }),
        new TableCell({
          width: { size: 66, type: WidthType.PERCENTAGE },
          margins: { top: 90, bottom: 90, left: 120, right: 120 },
          children: [new Paragraph({ children: [new TextRun({ text: data, size: 20 })] })],
        }),
      ],
    })),
  });

  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [
    new Paragraph({ text: "SENAI–DESARU EXPRESSWAY BERHAD", alignment: AlignmentType.CENTER, spacing: { after: 80 } }),
    new Paragraph({ text: "ROCKSLOPE INSPECTION PROFORMA", heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 280 },
      children: [new TextRun({ text: value("slopeId"), bold: true }), new TextRun({ text: `\nOverall risk: RX ${rx}, ${risk.label}. Inspection frequency: ${risk.frequency}.` })],
    }),
  ];

  for (const section of sections) {
    children.push(
      new Paragraph({ text: section.title, heading: HeadingLevel.HEADING_1, keepNext: true }),
      fieldTable(section.fields),
      new Paragraph({ text: "", spacing: { after: 160 } }),
    );
  }

  if (images.length) {
    children.push(new Paragraph({ text: "Site photographs", heading: HeadingLevel.HEADING_1, pageBreakBefore: true, keepNext: true }));
    for (const [index, image] of images.entries()) {
      try {
        const response = await fetch(image.url);
        if (!response.ok) throw new Error(`Image request failed with ${response.status}.`);
        const blob = await response.blob();
        const type = imageType(blob, image.name);
        if (!type) throw new Error("Unsupported image format.");
        const transformation = await imageTransformation(blob);
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            keepNext: true,
            children: [new ImageRun({
              type,
              data: new Uint8Array(await blob.arrayBuffer()),
              transformation,
              altText: { name: image.name, title: `Site photograph ${index + 1}`, description: `Rockslope inspection photograph ${index + 1}: ${image.name}` },
            })],
          }),
          new Paragraph({ text: `Figure ${index + 1}. ${image.name}`, alignment: AlignmentType.CENTER, spacing: { after: 220 }, keepNext: false }),
        );
      } catch {
        children.push(new Paragraph({ text: `Figure ${index + 1}. ${image.name} — image could not be embedded.`, spacing: { after: 120 } }));
      }
    }
  }

  const generatedAt = new Intl.DateTimeFormat("en-MY", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
  const document = new Document({
    creator: "SDEB Rockslope Inventory & Inspection",
    title: `Rockslope Inspection Proforma — ${value("slopeId")}`,
    description: "SDEB rockslope field inspection report",
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 24, color: "0F172A" },
          paragraph: { spacing: { line: 276, after: 120 } },
        },
      },
      paragraphStyles: [
        {
          id: "Title",
          name: "Title",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: "Times New Roman", size: 36, bold: true, color: "0F172A" },
          paragraph: { spacing: { before: 0, after: 160 }, keepNext: true },
        },
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: "Times New Roman", size: 28, bold: true, color: "0F172A" },
          paragraph: { spacing: { before: 240, after: 100 }, keepNext: true },
        },
      ],
    },
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838, orientation: PageOrientation.PORTRAIT },
          margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 },
        },
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: `Generated ${generatedAt}    Page `, size: 18, color: "64748B" }), new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "64748B" })],
          })],
        }),
      },
      children,
    }],
  });

  const blob = await Packer.toBlob(document);
  const filename = `SDEB-Rockslope-${cleanFilePart(value("slopeId"))}.docx`;
  return { blob, filename };
}

export async function exportRockslopeDocx(input: ExportInput) {
  const { blob, filename } = await createRockslopeDocx(input);
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  window.document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return filename;
}
