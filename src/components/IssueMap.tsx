import { useEffect, useRef, useState } from "react";
import type LType from "leaflet";
import { categoryInfo } from "@/lib/civic";

export interface IssuePoint {
  id: string;
  latitude: number;
  longitude: number;
  category: string;
  area: string;
  city: string;
  description: string;
  status: string;
}

interface Props {
  issues: IssuePoint[];
  mode?: "heat" | "markers" | "both";
  height?: string;
  center?: [number, number];
  zoom?: number;
}

export function IssueMap({ issues, mode = "both", height = "600px", center = [22.5, 79], zoom = 5 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const heatRef = useRef<LType.Layer | null>(null);
  const markerLayerRef = useRef<LType.LayerGroup | null>(null);
  const [L, setL] = useState<typeof LType | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mod = await import("leaflet");
      // @ts-expect-error no types
      await import("leaflet.heat");
      if (!cancelled) setL(mod.default ?? (mod as unknown as typeof LType));
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!L || !containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { center, zoom, scrollWheelZoom: true });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);
    mapRef.current = map;
    markerLayerRef.current = L.layerGroup().addTo(map);
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [L]);

  useEffect(() => {
    const map = mapRef.current;
    if (!L || !map) return;

    if (heatRef.current) {
      map.removeLayer(heatRef.current);
      heatRef.current = null;
    }
    markerLayerRef.current?.clearLayers();

    if (mode === "heat" || mode === "both") {
      const points = issues.map((i) => [i.latitude, i.longitude, 0.8] as [number, number, number]);
      // @ts-expect-error leaflet.heat plugin
      heatRef.current = L.heatLayer(points, {
        radius: 28,
        blur: 22,
        maxZoom: 12,
        gradient: { 0.2: "#1e3a8a", 0.5: "#ca8a04", 0.8: "#dc2626", 1.0: "#7f1d1d" },
      }).addTo(map);
    }

    if (mode === "markers" || mode === "both") {
      issues.forEach((i) => {
        const info = categoryInfo(i.category);
        const icon = L.divIcon({
          className: "",
          html: `<div style="background:${info.color};width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 0 0 1px rgba(0,0,0,0.2)"></div>`,
          iconSize: [14, 14],
        });
        L.marker([i.latitude, i.longitude], { icon })
          .bindPopup(
            `<div style="font-family:Inter,sans-serif;min-width:180px">
              <div style="font-weight:600;color:${info.color}">${info.label}</div>
              <div style="font-size:12px;color:#555;margin:4px 0">${i.area}, ${i.city}</div>
              <div style="font-size:13px">${i.description}</div>
              <div style="font-size:11px;margin-top:6px;text-transform:uppercase;letter-spacing:0.05em;color:#888">Status: ${i.status}</div>
            </div>`,
          )
          .addTo(markerLayerRef.current!);
      });
    }
  }, [L, issues, mode]);

  return (
    <div ref={containerRef} style={{ height, width: "100%" }} className="rounded-lg border border-border shadow-sm bg-muted/30 flex items-center justify-center">
      {!L && <span className="text-xs text-muted-foreground">Loading map…</span>}
    </div>
  );
}
