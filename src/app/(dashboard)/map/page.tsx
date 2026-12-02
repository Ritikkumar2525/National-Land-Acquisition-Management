"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, Filter, Layers, X, Compass, Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api-client";

const MAP_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const DEFAULT_CENTER: [number, number] = [73.735, 24.615];
const DEFAULT_ZOOM = 13.5;

const STATUS_COLORS: Record<string, string> = {
  identified: "#eab308",
  verified: "#3b82f6",
  notified: "#f97316",
  acquired: "#22c55e",
  compensated: "#a855f7",
  possession: "#10b981",
  closed: "#6b7280",
  disputed: "#ef4444",
};

function parseJsonProp<T>(val: unknown): T | null {
  if (val == null) return null;
  if (typeof val === "string") {
    try {
      return JSON.parse(val) as T;
    } catch {
      return null;
    }
  }
  return val as T;
}

function escapeHtml(text: unknown): string {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatCoordPair(coord: unknown): string {
  if (!Array.isArray(coord) || coord.length < 2) return "—";
  return `${escapeHtml(coord[0])}, ${escapeHtml(coord[1])}`;
}

interface GisFeatureCollection {
  type: "FeatureCollection";
  features: any[];
  corridors?: {
    type: "FeatureCollection";
    features: any[];
  };
  meta?: {
    count: number;
    corridorsCount?: number;
    bounds: [number, number, number, number] | null;
    projects: Array<{ id: string; code: string; slugId: string | null; name: string }>;
  };
}

function MapContainer({
  geoJson,
  corridorsGeoJson,
  showCorridors,
  bhunakshaGeoJson,
  boundsToFit,
  flyTarget,
  onMapInstance,
}: {
  geoJson: GisFeatureCollection;
  corridorsGeoJson: GisFeatureCollection;
  showCorridors: boolean;
  bhunakshaGeoJson: GisFeatureCollection | null;
  boundsToFit: [number, number, number, number] | null;
  flyTarget: { center: [number, number]; zoom: number; nonce: number } | null;
  onMapInstance: (map: any) => void;
}) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const [mapLoaded, setMapLoaded] = useState(false);

  // Sync primary NLAMS parcels GeoJSON
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const source = mapRef.current.getSource("parcels");
    if (source) {
      source.setData(geoJson);
    }
  }, [geoJson, mapLoaded]);

  // Sync AI-uploaded acquisition corridors GeoJSON
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const source = mapRef.current.getSource("corridors");
    if (source) {
      source.setData(corridorsGeoJson);
    }
  }, [corridorsGeoJson, mapLoaded]);

  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const visibility = showCorridors ? "visible" : "none";
    for (const layerId of ["corridors-fill", "corridors-line"]) {
      if (mapRef.current.getLayer(layerId)) {
        mapRef.current.setLayoutProperty(layerId, "visibility", visibility);
      }
    }
  }, [showCorridors, mapLoaded]);

  // Fit bounds when switching projects or filtered subsets
  useEffect(() => {
    if (!mapRef.current || !mapLoaded || !boundsToFit) return;
    try {
      mapRef.current.fitBounds(
        [
          [boundsToFit[0], boundsToFit[1]],
          [boundsToFit[2], boundsToFit[3]],
        ],
        { padding: 60, maxZoom: 15, duration: 700 }
      );
    } catch {
      // Ignore invalid bounds
    }
  }, [boundsToFit, mapLoaded]);

  // Fly to Bhunaksha region on explicit jump
  useEffect(() => {
    if (!mapRef.current || !mapLoaded || !flyTarget) return;
    mapRef.current.flyTo({
      center: flyTarget.center,
      zoom: flyTarget.zoom,
      duration: 900,
    });
  }, [flyTarget, mapLoaded]);

  // Sync Bhunaksha overlay GeoJSON
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const source = mapRef.current.getSource("bhunaksha-plots");
    if (source) {
      source.setData(
        bhunakshaGeoJson || { type: "FeatureCollection", features: [] }
      );
    }
  }, [bhunakshaGeoJson, mapLoaded]);

  useEffect(() => {
    if (mapRef.current || !mapContainer.current) return;
    let isMounted = true;

    async function loadMapLibre() {
      if ((window as any).maplibregl) {
        return (window as any).maplibregl;
      }
      return new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
        script.async = true;
        script.onload = () => resolve((window as any).maplibregl);
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }

    loadMapLibre()
      .then((maplibregl: any) => {
        if (!isMounted || !mapContainer.current || !maplibregl) return;

        const map = new maplibregl.Map({
          container: mapContainer.current,
          style: MAP_STYLE,
          center: DEFAULT_CENTER,
          zoom: DEFAULT_ZOOM,
          attributionControl: false,
        });

        mapRef.current = map;
        onMapInstance(map);

        map.on("load", () => {
          if (!isMounted) return;
          setMapLoaded(true);

          setTimeout(() => map.resize(), 100);
          setTimeout(() => map.resize(), 500);

          map.addSource("corridors", {
            type: "geojson",
            data: corridorsGeoJson as any,
          });

          map.addLayer({
            id: "corridors-fill",
            type: "fill",
            source: "corridors",
            layout: {
              visibility: showCorridors ? "visible" : "none",
            },
            paint: {
              "fill-color": "#ABFF02",
              "fill-opacity": 0.08,
            },
          });

          map.addSource("parcels", {
            type: "geojson",
            data: geoJson as any,
          });

          map.addLayer({
            id: "parcels-fill",
            type: "fill",
            source: "parcels",
            paint: {
              "fill-color": [
                "match",
                ["get", "status"],
                "identified",
                STATUS_COLORS.identified,
                "verified",
                STATUS_COLORS.verified,
                "notified",
                STATUS_COLORS.notified,
                "acquired",
                STATUS_COLORS.acquired,
                "compensated",
                STATUS_COLORS.compensated,
                "possession",
                STATUS_COLORS.possession,
                "closed",
                STATUS_COLORS.closed,
                "disputed",
                STATUS_COLORS.disputed,
                "#ABFF02",
              ],
              "fill-opacity": 0.6,
            },
          });

          map.addLayer({
            id: "parcels-line",
            type: "line",
            source: "parcels",
            paint: { "line-color": "#ffffff", "line-width": 1.5 },
          });

          map.addLayer({
            id: "corridors-line",
            type: "line",
            source: "corridors",
            layout: {
              visibility: showCorridors ? "visible" : "none",
            },
            paint: {
              "line-color": "#ABFF02",
              "line-width": 2.5,
              "line-dasharray": [3, 2],
            },
          });

          // Bhunaksha Haryana cadastral overlay layer
          map.addSource("bhunaksha-plots", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
          });

          map.addLayer({
            id: "bhunaksha-fill",
            type: "fill",
            source: "bhunaksha-plots",
            paint: {
              "fill-color": "#5DFBC1",
              "fill-opacity": 0.36,
            },
          });

          map.addLayer({
            id: "bhunaksha-line",
            type: "line",
            source: "bhunaksha-plots",
            paint: { "line-color": "#5DFBC1", "line-width": 1.5 },
          });

          map.on("click", "parcels-fill", (e: any) => {
            if (!e.features?.length) return;
            const props = e.features[0].properties || {};
            const ownersList =
              parseJsonProp<
                Array<{
                  name?: string;
                  shareRaw?: string | null;
                  acquiredShareValue?: number | null;
                  shareUnit?: string;
                  relation?: string;
                }>
              >(props.ownersJson) || [];
            const overlapPct =
              props.overlapFraction != null
                ? `${Math.round(Number(props.overlapFraction) * 100)}%`
                : "100%";
            const ownersBlock =
              ownersList.length > 0
                ? `<div style="margin-top:8px">
                    <div style="font-size:12px;font-weight:600">Recorded Landowners (${ownersList.length}):</div>
                    <div style="max-height:110px;overflow-y:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;margin-top:4px;font-size:11px;line-height:1.45">
                      ${ownersList
                        .map((o) => {
                          const shareNote =
                            o.acquiredShareValue != null
                              ? `${o.acquiredShareValue} ${escapeHtml(o.shareUnit || "Marla")}`
                              : o.shareRaw
                                ? escapeHtml(o.shareRaw)
                                : escapeHtml(o.relation || "Holder");
                          return `<div style="margin-bottom:3px;padding-bottom:3px;border-bottom:1px solid #eef2f7">${escapeHtml(
                            o.name
                          )} <span style="color:#475569">(${shareNote})</span></div>`;
                        })
                        .join("")}
                    </div>
                  </div>`
                : `<p style="font-size:12px;margin:4px 0"><b>Owner:</b> ${escapeHtml(props.ownerName)}</p>`;

            new maplibregl.Popup({ maxWidth: "330px" })
              .setLngLat(e.lngLat)
              .setHTML(
                `<div style="padding:12px;max-width:310px;font-family:sans-serif;color:#052424">
                  <h3 style="font-weight:600;font-size:15px;border-bottom:1px solid #eee;padding-bottom:6px;margin-bottom:8px">Parcel ${escapeHtml(
                    props.plotNo ? `Plot ${props.plotNo} (${props.identifier})` : props.identifier
                  )}</h3>
                  <p style="font-size:12px;margin:4px 0"><b>Project:</b> ${escapeHtml(props.projectName || "—")}</p>
                  <p style="font-size:12px;margin:4px 0"><b>Locality:</b> ${escapeHtml(props.locality || "—")}</p>
                  <p style="font-size:12px;margin:4px 0"><b>Acquired Area:</b> ${escapeHtml(props.area)} acres${
                    props.fullPlotAcres
                      ? ` <span style="color:#475569">(${overlapPct} of ${Number(props.fullPlotAcres).toFixed(2)} ac)</span>`
                      : ""
                  }</p>
                  ${
                    props.gisCalculatedAcres
                      ? `<p style="font-size:12px;margin:4px 0"><b>GIS Geodesic Area:</b> ${Number(props.gisCalculatedAcres).toFixed(4)} acres</p>`
                      : ""
                  }
                  <p style="font-size:12px;margin:4px 0"><b>Survey:</b> ${escapeHtml(props.surveyNumber)}</p>
                  <p style="font-size:12px;margin:4px 0"><b>Status:</b> <span style="text-transform:capitalize;font-weight:600">${escapeHtml(
                    props.status
                  )}</span></p>
                  ${ownersBlock}
                </div>`
              )
              .addTo(map);
          });

          map.on("click", "corridors-fill", (e: any) => {
            if (!e.features?.length) return;
            const parcelHits = map.queryRenderedFeatures(e.point, { layers: ["parcels-fill"] });
            if (parcelHits && parcelHits.length > 0) return;
            const props = e.features[0].properties || {};
            new maplibregl.Popup({ maxWidth: "300px" })
              .setLngLat(e.lngLat)
              .setHTML(
                `<div style="padding:12px;max-width:280px;font-family:sans-serif;color:#052424">
                  <h3 style="font-weight:600;font-size:14px;border-bottom:1px solid #eee;padding-bottom:6px;margin-bottom:8px">Uploaded Acquisition Corridor</h3>
                  <p style="font-size:12px;margin:4px 0"><b>Document:</b> ${escapeHtml(props.documentName || "Corridor Document")}</p>
                  <p style="font-size:12px;margin:4px 0"><b>Project:</b> ${escapeHtml(props.projectName || "—")}</p>
                  <p style="font-size:12px;margin:4px 0"><b>Corridor Area:</b> ${Number(props.corridorAcres || 0).toFixed(4)} acres</p>
                  <p style="font-size:12px;margin:4px 0"><b>Matched Plots:</b> ${escapeHtml(props.matchedParcelsCount)}</p>
                  <p style="font-size:12px;margin:4px 0"><b>Fetched Landowners:</b> ${escapeHtml(props.matchedOwnersCount)}</p>
                </div>`
              )
              .addTo(map);
          });

          map.on("click", "bhunaksha-fill", (e: any) => {
            if (!e.features?.length) return;
            const props = e.features[0].properties || {};
            const owners = parseJsonProp<Array<{ name?: string; shareRaw?: string | null }>>(props.owners) || [];
            const center = parseJsonProp<[number, number]>(props.centerWgs84);
            const corners = parseJsonProp<Record<string, [number, number]>>(props.cornersWgs84);
            const polyCoords = parseJsonProp<Array<[number, number]>>(props.polygonCoordinatesWgs84) || [];

            const ownersHtml =
              owners.length > 0
                ? `<div style="max-height:110px;overflow-y:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;margin-top:4px;font-size:11px;line-height:1.45">
                    ${owners
                      .map(
                        (o) =>
                          `<div style="margin-bottom:4px;padding-bottom:4px;border-bottom:1px solid #eef2f7">${escapeHtml(o.name)}${
                            o.shareRaw ? ` <span style="color:#475569">(${escapeHtml(o.shareRaw)})</span>` : ""
                          }</div>`
                      )
                      .join("")}
                   </div>`
                : `<p style="font-size:11px;margin:2px 0;color:#475569">${escapeHtml(
                    props.ownerName || props.rawOwnerInfo || "Owner information unavailable"
                  )}</p>`;

            const cornersHtml =
              polyCoords.length > 0 && props.shapeType === "polygon"
                ? `<div style="max-height:110px;overflow-y:auto;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;margin-top:4px;font-family:monospace;font-size:10.5px;line-height:1.45;color:#0f172a">
                    ${center ? `<div style="margin-bottom:4px"><b>Center [lon, lat]:</b> ${formatCoordPair(center)}</div>` : ""}
                    ${polyCoords
                      .map((pt, i) => `<div><b>V${i + 1}:</b> ${formatCoordPair(pt)}</div>`)
                      .join("")}
                  </div>`
                : corners
                  ? `<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;margin-top:4px;font-family:monospace;font-size:10.5px;line-height:1.45;color:#0f172a">
                      ${center ? `<div><b>Center [lon, lat]:</b> ${formatCoordPair(center)}</div>` : ""}
                      ${corners.sw ? `<div><b>SW:</b> ${formatCoordPair(corners.sw)}</div>` : ""}
                      ${corners.se ? `<div><b>SE:</b> ${formatCoordPair(corners.se)}</div>` : ""}
                      ${corners.ne ? `<div><b>NE:</b> ${formatCoordPair(corners.ne)}</div>` : ""}
                      ${corners.nw ? `<div><b>NW:</b> ${formatCoordPair(corners.nw)}</div>` : ""}
                    </div>`
                  : center
                    ? `<p style="font-size:11px;font-family:monospace;margin:2px 0">Center: ${formatCoordPair(center)}</p>`
                    : "";

            const locQualifier = props.tehsilName || props.districtName || "";
            const shapeLabel =
              props.shapeType === "polygon"
                ? `Polygon (${props.vertexCount || "multi"} vertices)`
                : "Rectangle (4 corners)";
            new maplibregl.Popup({ maxWidth: "340px" })
              .setLngLat(e.lngLat)
              .setHTML(
                `<div style="padding:12px;max-width:320px;font-family:sans-serif;color:#052424">
                  <h3 style="font-weight:600;font-size:15px;border-bottom:1px solid #eee;padding-bottom:6px;margin-bottom:8px">Bhunaksha Plot ${escapeHtml(props.plotNo || props.id)}</h3>
                  <p style="font-size:12px;margin:4px 0"><b>Village:</b> ${escapeHtml(props.villageName || "—")}${
                    locQualifier ? ` (${escapeHtml(locQualifier)})` : ""
                  }</p>
                  <p style="font-size:12px;margin:4px 0"><b>Shape:</b> ${escapeHtml(shapeLabel)}</p>
                  <p style="font-size:12px;margin:4px 0"><b>Map Area:</b> ${escapeHtml(props.mapPlotArea || "—")}</p>
                  <p style="font-size:12px;margin:4px 0"><b>ROR Area:</b> ${escapeHtml(props.rorPlotArea || "—")}</p>
                  <div style="margin-top:8px">
                    <div style="font-size:12px;font-weight:600">Owners${owners.length > 0 ? ` (${owners.length})` : ""}:</div>
                    ${ownersHtml}
                  </div>
                  ${
                    cornersHtml
                      ? `<div style="margin-top:8px">
                          <div style="font-size:12px;font-weight:600">Coordinates (WGS84 JSON):</div>
                          ${cornersHtml}
                        </div>`
                      : ""
                  }
                </div>`
              )
              .addTo(map);
          });

          for (const layerId of ["parcels-fill", "corridors-fill", "bhunaksha-fill"]) {
            map.on("mouseenter", layerId, () => {
              map.getCanvas().style.cursor = "pointer";
            });
            map.on("mouseleave", layerId, () => {
              map.getCanvas().style.cursor = "";
            });
          }
        });
      })
      .catch((err) => {
        console.error("Failed to load maplibre-gl from CDN:", err);
        if (isMounted) setMapLoaded(true);
      });

    return () => {
      isMounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
      <div ref={mapContainer} className="absolute inset-0 w-full h-full" />
      {!mapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#052424] z-[5]">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-[#ABFF02] border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-white/50 font-secondary">Initializing GIS Engine...</span>
          </div>
        </div>
      )}
    </>
  );
}

export default function MapPage() {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProject, setSelectedProject] = useState("all");
  const [activeStatuses, setActiveStatuses] = useState<string[]>(Object.keys(STATUS_COLORS));
  const [geoJson, setGeoJson] = useState<GisFeatureCollection>({
    type: "FeatureCollection",
    features: [],
    corridors: { type: "FeatureCollection", features: [] },
  });
  const [showCorridors, setShowCorridors] = useState(true);
  const [projects, setProjects] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [boundsToFit, setBoundsToFit] = useState<[number, number, number, number] | null>(null);

  const [bhunakshaEnabled, setBhunakshaEnabled] = useState(false);
  const [bhunakshaLoading, setBhunakshaLoading] = useState(false);
  const [bhunakshaGeoJson, setBhunakshaGeoJson] = useState<GisFeatureCollection | null>(null);
  const [bhunakshaSummary, setBhunakshaSummary] = useState<string | null>(null);
  const [bhunakshaPlotQuery, setBhunakshaPlotQuery] = useState("");
  const [bhunakshaGisCode, setBhunakshaGisCode] = useState("0502601178R");
  const [flyTarget, setFlyTarget] = useState<{
    center: [number, number];
    zoom: number;
    nonce: number;
  } | null>(null);
  const mapInstanceRef = useRef<any>(null);

  useEffect(() => {
    if (window.innerWidth >= 768) {
      setIsPanelOpen(true);
    }
    const sp = new URLSearchParams(window.location.search);
    const qpProject = sp.get("projectId");
    const qpSearch = sp.get("search");
    if (qpProject) setSelectedProject(qpProject);
    if (qpSearch) setSearchTerm(qpSearch);
  }, []);

  const loadParcels = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (selectedProject && selectedProject !== "all") qs.set("projectId", selectedProject);
      if (searchTerm.trim()) qs.set("search", searchTerm.trim());
      if (activeStatuses.length > 0) {
        qs.set("status", activeStatuses.join(","));
      } else {
        qs.set("status", "__none__");
      }

      const res = await apiFetch<GisFeatureCollection>(`/api/gis/parcels?${qs.toString()}`);
      setGeoJson(res);
      if (res.meta?.projects) {
        setProjects(res.meta.projects);
      }
      if (res.meta?.bounds) {
        setBoundsToFit(res.meta.bounds);
      }
    } catch (err) {
      console.error("Failed to load GIS parcels:", err);
    }
  }, [selectedProject, searchTerm, activeStatuses]);

  useEffect(() => {
    const t = setTimeout(loadParcels, 150);
    return () => clearTimeout(t);
  }, [loadParcels]);

  const loadBhunakshaViewport = async (overrideBbox?: [number, number, number, number]) => {
    setBhunakshaLoading(true);
    try {
      let bbox = overrideBbox;
      if (!bbox && mapInstanceRef.current) {
        const b = mapInstanceRef.current.getBounds();
        bbox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
      }
      if (!bbox) {
        bbox = [77.01, 28.49, 77.03, 28.51];
      }
      const res = await apiFetch<{
        plotsGeoJson: GisFeatureCollection;
        totals?: { returnedPlots: number; intersectingVillages: number };
      }>(`/api/bhunaksha/select-portion?bbox=${bbox.join(",")}&maxPlots=500&excludeMismatch=false&resolvePolygons=true&includeLive=true`);
      const matchedFeatures = res.plotsGeoJson.features || [];
      setBhunakshaGeoJson({
        type: "FeatureCollection",
        features: matchedFeatures,
      });
      setBhunakshaEnabled(true);
      setBhunakshaSummary(
        `${matchedFeatures.length} plots across ${res.totals?.intersectingVillages ?? 1} village(s)`
      );
    } catch (err) {
      console.error("Bhunaksha query failed:", err);
      setBhunakshaSummary("Unable to load Bhunaksha viewport");
    } finally {
      setBhunakshaLoading(false);
    }
  };

  const jumpToGurugramBhunaksha = async () => {
    setFlyTarget({ center: [77.02, 28.501], zoom: 14.5, nonce: Date.now() });
    await loadBhunakshaViewport([77.012, 28.494, 77.028, 28.508]);
  };

  const lookupSingleBhunakshaPlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const plotNo = bhunakshaPlotQuery.trim();
    const gisCode = bhunakshaGisCode.trim() || "0502601178R";
    if (!plotNo) return;
    setBhunakshaLoading(true);
    try {
      const res = await apiFetch<{
        feature?: any;
        coordinates?: { centerWgs84?: [number, number] | null; shapeType?: string; vertexCount?: number };
        owners?: Array<{ name?: string }>;
        source?: string;
      }>(`/api/bhunaksha/plot?gisCode=${encodeURIComponent(gisCode)}&plotNo=${encodeURIComponent(plotNo)}`);
      if (res.feature) {
        setBhunakshaGeoJson((prev) => {
          const existing = (prev?.features || []).filter(
            (f: any) => f.properties?.plotNo !== res.feature.properties?.plotNo
          );
          return {
            type: "FeatureCollection",
            features: [res.feature, ...existing],
          };
        });
        setBhunakshaEnabled(true);
        const center = res.coordinates?.centerWgs84 || res.feature.properties?.centerWgs84;
        if (Array.isArray(center) && center.length === 2) {
          setFlyTarget({ center: [center[0], center[1]], zoom: 17, nonce: Date.now() });
        }
        setBhunakshaSummary(
          `Plot ${plotNo} (${res.coordinates?.shapeType || "polygon"}, ${res.coordinates?.vertexCount ?? 4} vertices, ${res.owners?.length ?? 0} owner(s))`
        );
      }
    } catch {
      setBhunakshaSummary(`Plot ${plotNo} not found in ${gisCode}`);
    } finally {
      setBhunakshaLoading(false);
    }
  };

  const toggleStatus = (status: string) => {
    setActiveStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]
    );
  };

  const corridorsGeoJson: GisFeatureCollection = geoJson.corridors || {
    type: "FeatureCollection",
    features: [],
  };

  return (
    <div
      className="relative w-full overflow-hidden rounded-xl border border-white/10"
      style={{ height: "calc(100vh - 120px)" }}
    >
      <MapContainer
        geoJson={geoJson}
        corridorsGeoJson={corridorsGeoJson}
        showCorridors={showCorridors}
        bhunakshaGeoJson={bhunakshaEnabled ? bhunakshaGeoJson : null}
        boundsToFit={boundsToFit}
        flyTarget={flyTarget}
        onMapInstance={(m) => {
          mapInstanceRef.current = m;
        }}
      />

      <button
        onClick={() => setIsPanelOpen(!isPanelOpen)}
        className="md:hidden absolute top-4 left-4 z-20 p-2 bg-black/80 backdrop-blur-md border border-white/20 rounded-lg text-white shadow-lg"
      >
        {isPanelOpen ? <X className="w-5 h-5" /> : <Layers className="w-5 h-5" />}
      </button>

      {/* Side Panel */}
      <div
        className={cn(
          "absolute top-4 left-4 bottom-4 bg-black/60 backdrop-blur-xl rounded-xl shadow-2xl border border-white/10 transition-all duration-300 flex flex-col z-10 overflow-hidden",
          isPanelOpen
            ? "translate-x-0 w-[calc(100vw-32px)] md:w-80"
            : "-translate-x-[150%] md:translate-x-0 md:w-14"
        )}
      >
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-transparent shrink-0 pt-16 md:pt-4">
          {isPanelOpen && (
            <div>
              <h2 className="font-semibold text-white font-secondary tracking-wide">Map Controls</h2>
              <p className="text-[10px] font-mono text-white/40">
                {geoJson.features.length} parcels • {corridorsGeoJson.features.length} corridors
              </p>
            </div>
          )}
          <button
            onClick={() => setIsPanelOpen(!isPanelOpen)}
            className="hidden md:flex p-1.5 hover:bg-white/10 rounded-lg transition-colors"
          >
            <Layers className="w-5 h-5 text-white/60" />
          </button>
        </div>

        {isPanelOpen && (
          <div className="p-4 overflow-y-auto flex-1 space-y-6 custom-scrollbar">
            <div className="space-y-3">
              <label className="text-[10px] font-mono text-white/50 uppercase tracking-widest">Search</label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search parcels, owners..."
                  className="w-full pl-9 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-1 focus:ring-[#ABFF02] focus:border-[#ABFF02] transition-colors font-secondary"
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-mono text-white/50 uppercase tracking-widest flex items-center gap-2">
                <Filter className="w-3.5 h-3.5" />
                Filter by Project
              </label>
              <select
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className="w-full p-2 bg-[#071e1e] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#ABFF02] focus:border-[#ABFF02] font-secondary"
              >
                <option value="all">All Projects</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-mono text-white/50 uppercase tracking-widest">
                Status Legend
              </label>
              <div className="space-y-2">
                {Object.entries(STATUS_COLORS).map(([status, color]) => (
                  <label key={status} className="flex items-center gap-3 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={activeStatuses.includes(status)}
                      onChange={() => toggleStatus(status)}
                      className="rounded border-white/20 bg-white/5 text-[#ABFF02] focus:ring-[#ABFF02] focus:ring-offset-0"
                    />
                    <div
                      className="w-3 h-3 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.1)] border border-white/20"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-sm text-white/60 capitalize group-hover:text-white transition-colors font-secondary">
                      {status}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono text-[#ABFF02] uppercase tracking-widest">
                  AI Corridor Outlines ({corridorsGeoJson.features.length})
                </span>
                <input
                  type="checkbox"
                  checked={showCorridors}
                  onChange={(e) => setShowCorridors(e.target.checked)}
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void loadParcels()}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-[#ABFF02]/10 hover:bg-[#ABFF02]/20 border border-[#ABFF02]/30 text-[#ABFF02] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh Sync
                </button>
                <Link
                  href="/families"
                  className="flex-1 py-1.5 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-xs font-medium text-center transition-colors"
                >
                  Families
                </Link>
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono text-[#5DFBC1] uppercase tracking-widest flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" /> Bhunaksha Overlay
                </span>
                <input
                  type="checkbox"
                  checked={bhunakshaEnabled}
                  onChange={(e) => {
                    setBhunakshaEnabled(e.target.checked);
                    if (e.target.checked && !bhunakshaGeoJson) {
                      void jumpToGurugramBhunaksha();
                    }
                  }}
                />
              </div>
              <button
                type="button"
                disabled={bhunakshaLoading}
                onClick={jumpToGurugramBhunaksha}
                className="w-full py-2 px-3 rounded-lg bg-[#5DFBC1]/10 hover:bg-[#5DFBC1]/20 border border-[#5DFBC1]/30 text-[#5DFBC1] text-xs font-medium flex items-center justify-center gap-2 transition-colors"
              >
                {bhunakshaLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Inspect Haryana Bhunaksha
              </button>
              <button
                type="button"
                disabled={bhunakshaLoading}
                onClick={() => void loadBhunakshaViewport()}
                className="w-full py-1.5 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-xs font-medium flex items-center justify-center gap-2 transition-colors"
              >
                Load Current View Plots
              </button>
              <form onSubmit={(e) => void lookupSingleBhunakshaPlot(e)} className="space-y-1.5 pt-1">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={bhunakshaGisCode}
                    onChange={(e) => setBhunakshaGisCode(e.target.value)}
                    placeholder="GIS Code"
                    className="w-28 px-2 py-1.5 bg-white/5 border border-white/10 rounded-lg text-[11px] font-mono text-white placeholder:text-white/30"
                  />
                  <input
                    type="text"
                    value={bhunakshaPlotQuery}
                    onChange={(e) => setBhunakshaPlotQuery(e.target.value)}
                    placeholder="Plot e.g. 19//13/1"
                    className="flex-1 min-w-0 px-2 py-1.5 bg-white/5 border border-white/10 rounded-lg text-[11px] font-mono text-white placeholder:text-white/30"
                  />
                </div>
                <button
                  type="submit"
                  disabled={bhunakshaLoading || !bhunakshaPlotQuery.trim()}
                  className="w-full py-1.5 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-xs font-medium disabled:opacity-50 transition-colors"
                >
                  Locate Plot Polygon
                </button>
              </form>
              {bhunakshaSummary && (
                <p className="text-[11px] font-mono text-white/50">{bhunakshaSummary}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
