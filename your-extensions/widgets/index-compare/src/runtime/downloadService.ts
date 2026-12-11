import JSZip from "jszip";
import indexes from "../../../rasters-menu/src/runtime/filters/indexes";
import seasons from "../../../rasters-menu/src/runtime/filters/seasons";
import timelines from "../../../rasters-menu/src/runtime/filters/timeline";
import scenarios from "../../../rasters-menu/src/runtime/filters/scenarios";

const HOST = "https://geohub.necca.gov.gr";
// Image services and map services of every layer live in the same folder.
const MAP_SERVICES = `${HOST}/server/rest/services/AdaptiveGreece`;
const IMAGE_SERVICES = MAP_SERVICES;
const PORTAL_REST = `${HOST}/portal/sharing/rest`;

const CONCURRENCY = 4;

export type Row = { index: string; timeline: string };

export type LayerRef = {
  layer: string;
  folder: string; // folder inside the zip, e.g. "tmean_ref"
};

export type DownloadProgress = { done: number; total: number };

export type DownloadResult = {
  blob: Blob;
  fileName: string;
  errors: string[];
  metadataFallbackCount: number;
};

// Same naming logic as the rasters-menu widget:
// <index>[_<season>]_<period>[_<scenario>]
const SEASONAL_INDEX_ALIAS: Record<string, string> = {
  tmean: "Temp",
  wind: "SfsWind",
  PR_GR_3racmo: "Prec",
};

const buildLayerName = (
  index: string,
  season: string,
  timeline: string,
  scenario?: string,
) => {
  const base = season ? SEASONAL_INDEX_ALIAS[index] || index : index;
  const seasonPart = season ? `_${season}` : "";
  if (timeline === "ref") return `${base}${seasonPart}_ref`;
  return `${base}${seasonPart}_${timeline}_${scenario}`;
};

/**
 * All layers for one index + period: every season (annual + 4 seasons when the
 * index has seasonal data) and every absolute scenario. Difference layers
 * ("dif_*") are excluded.
 */
export const getLayersForRow = (row: Row): LayerRef[] => {
  const indexItem = (indexes as any[]).find((i) => i.value === row.index);
  const timelineItem = (timelines as any[]).find((t) => t.value === row.timeline);
  if (!indexItem || !timelineItem) return [];

  const seasonValues: string[] = indexItem.has_seasonal_data
    ? (seasons as any[]).map((s) => s.value)
    : [""];
  const scenarioValues: string[] = (scenarios as any[])
    .map((s) => s.value as string)
    .filter((v) => !v.includes("dif"));

  const folder = `${row.index}_${row.timeline}`;
  const layers: LayerRef[] = [];
  seasonValues.forEach((season) => {
    if (row.timeline === "ref") {
      layers.push({
        layer: buildLayerName(row.index, season, "ref"),
        folder,
      });
    } else {
      scenarioValues.forEach((scenario) =>
        layers.push({
          layer: buildLayerName(row.index, season, row.timeline, scenario),
          folder,
        }),
      );
    }
  });
  return layers;
};

const fetchJson = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json?.error) throw new Error(json.error.message || "Service error");
  return json;
};

const fetchGeoTiff = async (layer: string): Promise<ArrayBuffer> => {
  const serviceUrl = `${IMAGE_SERVICES}/${layer}/ImageServer`;
  const info = await fetchJson(`${serviceUrl}?f=json`);
  const { xmin, ymin, xmax, ymax, spatialReference } = info.extent;
  const wkid = spatialReference?.latestWkid || spatialReference?.wkid;
  // native resolution: keeps the exported grid identical to the source raster
  const width = Math.round((xmax - xmin) / info.pixelSizeX);
  const height = Math.round((ymax - ymin) / info.pixelSizeY);

  const params = new URLSearchParams({
    bbox: `${xmin},${ymin},${xmax},${ymax}`,
    bboxSR: String(wkid),
    imageSR: String(wkid),
    size: `${width},${height}`,
    format: "tiff",
    pixelType: info.pixelType || "F32",
    interpolation: "RSP_NearestNeighbor",
    compression: "LZ77",
    f: "image",
  });
  // keep NoData cells flagged as NoData in the GeoTIFF (otherwise the sea
  // comes out as the raw -3.4e38 value). Verified identical to the source TIFF.
  if (info.noDataValue !== undefined && info.noDataValue !== null) {
    params.set("noData", String(info.noDataValue));
    params.set("noDataInterpretation", "esriNoDataMatchAny");
  }
  const res = await fetch(`${serviceUrl}/exportImage?${params.toString()}`);
  const type = res.headers.get("content-type") || "";
  if (!res.ok || !type.includes("tiff")) {
    throw new Error(`GeoTIFF export failed (HTTP ${res.status}, ${type})`);
  }
  return res.arrayBuffer();
};

const fetchText = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
};

/**
 * Metadata of the Map Service item (Portal). If the browser is not allowed to
 * reach Portal from this origin (CORS), fall back to the map server's own
 * metadata so the download still works.
 */
const fetchMetadata = async (
  layer: string,
): Promise<{ xml: string; source: "portal" | "server" }> => {
  try {
    const query = encodeURIComponent(`title:"${layer}" AND type:"Map Service"`);
    const search = await fetchJson(
      `${PORTAL_REST}/search?q=${query}&num=5&f=json`,
    );
    const item = (search.results || []).find((r) => r.title === layer);
    if (!item) throw new Error("Map Service item not found");
    const xml = await fetchText(
      `${PORTAL_REST}/content/items/${item.id}/info/metadata/metadata.xml`,
    );
    return { xml, source: "portal" };
  } catch (e) {
    const xml = await fetchText(`${MAP_SERVICES}/${layer}/MapServer/info/metadata`);
    return { xml, source: "server" };
  }
};

export const downloadAllAsZip = async (
  rows: Row[],
  onProgress: (p: DownloadProgress) => void,
): Promise<DownloadResult> => {
  const seen = new Set<string>();
  const layers = rows
    .flatMap(getLayersForRow)
    .filter((l) => (seen.has(l.layer) ? false : seen.add(l.layer)));

  const zip = new JSZip();
  const errors: string[] = [];
  let metadataFallbackCount = 0;
  let done = 0;
  onProgress({ done, total: layers.length });

  const queue = [...layers];
  const worker = async () => {
    while (queue.length) {
      const { layer, folder } = queue.shift() as LayerRef;
      try {
        const [tiff, meta] = await Promise.all([
          fetchGeoTiff(layer),
          fetchMetadata(layer),
        ]);
        zip.file(`${folder}/${layer}.tif`, tiff);
        zip.file(`${folder}/${layer}.xml`, meta.xml);
        if (meta.source === "server") metadataFallbackCount += 1;
      } catch (e) {
        errors.push(`${layer}: ${(e as Error).message}`);
      }
      done += 1;
      onProgress({ done, total: layers.length });
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  if (errors.length) {
    zip.file("errors.txt", errors.join("\n"));
  }
  if (errors.length === layers.length) {
    throw new Error(errors[0] || "Download failed");
  }

  // GeoTIFFs are already compressed (LZ77), so store without re-compressing
  const blob = await zip.generateAsync({ type: "blob", compression: "STORE" });
  return {
    blob,
    fileName: "adaptive-greece-geotiff.zip",
    errors,
    metadataFallbackCount,
  };
};

export const saveBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
