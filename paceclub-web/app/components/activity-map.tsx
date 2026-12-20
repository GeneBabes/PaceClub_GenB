"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { mapRoute, type RoutePoint } from "@/lib/activities";
import type { Territory, Zone } from "@/lib/full-types";
import { checked, db, Feedback, useData } from "./data";

export function ActivityMap({ activity, zone, territories, board, userId }: {
  userId: string;
  territories?: Territory[];
  board?: { owner_id: string; display_name: string }[];
  activity?: { id: string; sensor_summary: Record<string, unknown> | null };
  zone?: Zone;
}) {
  const query = useData("loop-" + activity?.id, async () => {
    if (!activity) return null;
    const points: RoutePoint[] = [];
    // Request one extra sample to distinguish an exact page limit from truncation.
    while (points.length <= 25000) {
      const batch = checked(await db()
        .from("activity_points")
        .select("sample_number,recorded_at,latitude,longitude,accuracy_m")
        .eq("activity_id", activity.id)
        .order("sample_number")
        .range(points.length, Math.min(points.length + 999, 25000))) as RoutePoint[];
      points.push(...batch);
      if (batch.length < 1000) break;
    }
    return mapRoute(points, activity.sensor_summary ?? {});
  }, [], Boolean(activity));
  return (
    <>
      <Feedback state={query} />
      <RouteMap route={query.data} zone={zone} territories={territories} board={board} userId={userId} />
    </>
  );
}

export function RouteMap({ route, zone, territories, board, userId }: {
  route: ReturnType<typeof mapRoute> | null;
  zone?: Zone;
  territories?: Territory[];
  board?: { owner_id: string; display_name: string }[];
  userId?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [warning, setWarning] = useState("");
  useEffect(() => {
    const node = container.current;
    if (!node || (!zone && !route?.segments.length)) return;
    let disposed = false;
    let map: import("leaflet").Map | undefined;
    const observer = new ResizeObserver(() => map?.invalidateSize());
    void import("leaflet").then((L) => {
      if (disposed) return;
      setWarning("");
      const view = L.map(node, { scrollWheelZoom: false });
      map = view;
      observer.observe(node);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).on("tileerror", () => {
        if (!disposed) setWarning("Some street map tiles could not load.");
      }).addTo(view);

      const boundary = zone && L.geoJSON(zone.boundary_geojson as GeoJSON.Geometry, {
        style: { color: "#316942", weight: 3, fill: false },
        interactive: false,
      });
      const line = route?.segments.length
        ? L.polyline(route.segments, { color: "#1856c4", weight: 5 })
        : null;
      if (line) view.fitBounds(line.getBounds(), { padding: [32, 32], maxZoom: 17 });
      else if (boundary) view.fitBounds(boundary.getBounds(), { padding: [24, 24], maxZoom: 18 });
      boundary?.addTo(view);
      for (const area of territories ?? []) {
        const mine = area.owner_id === userId;
        const label = document.createElement("span");
        label.textContent = mine ? "Your area" :
          board?.find((entry) => entry.owner_id === area.owner_id)?.display_name ?? "Captured area";
        L.geoJSON(area.boundary_geojson as GeoJSON.Geometry, {
          style: { color: mine ? "#28703c" : "#bd681d", weight: 2, fill: false },
        }).bindTooltip(label).addTo(view);
      }
      if (!line || !route) return;
      line.addTo(view);
      const start = route.segments[0][0];
      const end = route.segments.at(-1)!.at(-1)!;
      const marker = (point: [number, number], fillColor: string, radius: number, label: string) =>
        L.circleMarker(point, { radius, color: "white", weight: 2, fillColor, fillOpacity: 1 })
          .bindTooltip(label).addTo(view);
      marker(start, "#187340", 10, "Start");
      if (start !== end) marker(end, "#c03827", 6, route.partial ? "Last displayed point" : "Finish");
    }).catch((error) => {
      if (!disposed) {
        console.error("Territory map failed", error);
        setWarning("The activity map could not load.");
      }
    });
    return () => {
      disposed = true;
      observer.disconnect();
      map?.remove();
    };
  }, [route, zone, territories, board, userId]);

  return (
    <>
      {route && !route.segments.length && <p>No GPS points available for this activity.</p>}
      {(zone || !!route?.segments.length) && <div ref={container} role="region" aria-label={zone ? zone.name + " territory map" : "Recorded GPS route"}
        style={{ height: "clamp(280px, 45vh, 480px)", borderRadius: 16, isolation: "isolate", marginTop: 16 }} />}
      {!!route?.segments.length && <p className="muted">
        Blue route · Green start · {route.partial ? "Red marks the end of the first 25,000 points" : "Red finish"}. Gaps indicate pauses or missing GPS samples.
      </p>}
      {warning && <p role="status">{warning}</p>}
    </>
  );
}
