"use client";

import React, { useEffect, useRef, useState } from "react";
import { Search, Filter, Layers, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { mockParcelGeoJSON } from "@/lib/mock-data";

const MAP_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
const CENTER: [number, number] = [73.735, 24.615]; // Perfectly centered on the contiguous blocks
const ZOOM = 13.5;

const STATUS_COLORS: Record<string, string> = {
  identified: "#eab308",
  verified: "#3b82f6",
  notified: "#f97316",
  acquired: "#22c55e",
  compensated: "#a855f7",
  possession: "#10b981",
  closed: "#6b7280",
};

function MapContainer({ searchTerm, activeStatuses }: { searchTerm: string, activeStatuses: string[] }) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const [mapLoaded, setMapLoaded] = useState(false);

  // Update map data when filters change
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    
    // Filter the mock data
    const filteredFeatures = mockParcelGeoJSON.features.filter((f: any) => {
      const props = f.properties;
      const matchesSearch = props.ownerName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            props.identifier.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = activeStatuses.includes(props.status);
      return matchesSearch && matchesStatus;
    });

    const source = mapRef.current.getSource("parcels");
    if (source) {
      source.setData({
        type: 'FeatureCollection',
        features: filteredFeatures
      });
    }
  }, [searchTerm, activeStatuses, mapLoaded]);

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

    loadMapLibre().then((maplibregl: any) => {
      if (!isMounted || !mapContainer.current || !maplibregl) return;

      try {
        const map = new maplibregl.Map({
          container: mapContainer.current,
          style: MAP_STYLE,
          center: CENTER,
          zoom: ZOOM,
          attributionControl: false,
        });
        
        mapRef.current = map;

        map.on("load", () => {
          if (!isMounted) return;
          setMapLoaded(true);
          
          setTimeout(() => map.resize(), 100);
          setTimeout(() => map.resize(), 500);

          map.addSource("parcels", {
            type: "geojson",
            data: mockParcelGeoJSON as any,
          });

          map.addLayer({
            id: "parcels-fill",
            type: "fill",
            source: "parcels",
            paint: {
              "fill-color": [
                "match", ["get", "status"],
                "identified", STATUS_COLORS.identified,
                "verified", STATUS_COLORS.verified,
                "notified", STATUS_COLORS.notified,
                "acquired", STATUS_COLORS.acquired,
                "compensated", STATUS_COLORS.compensated,
                "possession", STATUS_COLORS.possession,
                "closed", STATUS_COLORS.closed,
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

          map.on("click", "parcels-fill", (e: any) => {
            if (!e.features?.length) return;
            const props = e.features[0].properties;
            new maplibregl.Popup()
              .setLngLat(e.lngLat)
              .setHTML(
                `<div style="padding:12px;max-width:240px;font-family:sans-serif;color:#052424">
                  <h3 style="font-weight:600;font-size:16px;border-bottom:1px solid #eee;padding-bottom:6px;margin-bottom:8px">Parcel ${props.identifier}</h3>
                  <p style="font-size:13px;margin:4px 0"><b>Owner:</b> ${props.ownerName}</p>
                  <p style="font-size:13px;margin:4px 0"><b>Area:</b> ${props.area} acres</p>
                  <p style="font-size:13px;margin:4px 0"><b>Survey:</b> ${props.surveyNumber}</p>
                  <p style="font-size:13px;margin:4px 0"><b>Status:</b> <span style="text-transform:capitalize">${props.status}</span></p>
                </div>`
              )
              .addTo(map);
          });

          map.on("mouseenter", "parcels-fill", () => {
            map.getCanvas().style.cursor = "pointer";
          });
          map.on("mouseleave", "parcels-fill", () => {
            map.getCanvas().style.cursor = "";
          });
        });
      } catch (error) {
        console.error("Map initialization failed:", error);
        if (isMounted) setMapLoaded(true);
      }
    }).catch(err => {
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
  const [activeStatuses, setActiveStatuses] = useState<string[]>(Object.keys(STATUS_COLORS));

  // Auto-open panel on desktop, closed on mobile initially
  useEffect(() => {
    if (window.innerWidth >= 768) {
      setIsPanelOpen(true);
    }
  }, []);

  const toggleStatus = (status: string) => {
    setActiveStatuses(prev => 
      prev.includes(status) 
        ? prev.filter(s => s !== status)
        : [...prev, status]
    );
  };

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-white/10" style={{ height: "calc(100vh - 120px)" }}>
      <MapContainer searchTerm={searchTerm} activeStatuses={activeStatuses} />

      {/* Map Controls Toggle for Mobile */}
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
          isPanelOpen ? "translate-x-0 w-[calc(100vw-32px)] md:w-80" : "-translate-x-[150%] md:translate-x-0 md:w-14"
        )}
      >
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-transparent shrink-0 pt-16 md:pt-4">
          {isPanelOpen && (
            <h2 className="font-semibold text-white font-secondary tracking-wide">Map Controls</h2>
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
              <select className="w-full p-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#ABFF02] focus:border-[#ABFF02] appearance-none font-secondary">
                <option value="all" className="bg-[#052424]">All Projects</option>
                <option value="p1" className="bg-[#052424]">NH-48 Highway Expansion</option>
                <option value="p2" className="bg-[#052424]">Metro Rail Phase III</option>
              </select>
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-mono text-white/50 uppercase tracking-widest">Status Legend</label>
              <div className="space-y-2">
                {Object.entries(STATUS_COLORS).map(([status, color]) => (
                  <label key={status} className="flex items-center gap-3 cursor-pointer group">
                    <input type="checkbox" checked={activeStatuses.includes(status)} onChange={() => toggleStatus(status)} className="rounded border-white/20 bg-white/5 text-[#ABFF02] focus:ring-[#ABFF02] focus:ring-offset-0 focus:ring-offset-transparent" />
                    <div className="w-3 h-3 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.1)] border border-white/20" style={{ backgroundColor: color }} />
                    <span className="text-sm text-white/60 capitalize group-hover:text-white transition-colors font-secondary">{status}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
