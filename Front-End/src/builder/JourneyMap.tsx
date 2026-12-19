import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { formatMeters, type JourneyPlan, type Place, type VenueModel } from "@indoor-map/core";
import L from "../lib/leaflet";
import EditorMap from "./EditorMap";
import { floorLabel } from "./FloorList";
import { signIcon } from "./layers";

const BLUE = "#0f68ea";

/**
 * Tuyến của quy trình trên mặt bằng: điểm xuất phát A, các bước đánh số, đường xanh 6px viền trắng 11px.
 * Tuyến đi qua nhiều tầng thì có nút chọn tầng; bấm một bước thì nhảy tới tầng của bước đó.
 */
export default function JourneyMap({ model, plan, start, stepIndex, onSelectStep, className = "relative h-[300px] rounded-xl border" }: {
    model: VenueModel; plan: JourneyPlan | null; start: Place | undefined; stepIndex: number | null; onSelectStep(i: number): void; className?: string;
}) {
    const floors = useMemo(() => {
        const ids: number[] = [];
        const push = (id: number) => !ids.includes(id) && ids.push(id);
        if (start) push(start.floorId);
        plan?.steps.forEach(s => s.route?.legs.forEach(l => push(l.floorId)));
        return ids;
    }, [plan, start]);
    const stepFloor = stepIndex != null ? plan?.steps[stepIndex]?.place?.floorId : undefined;
    const [picked, setPicked] = useState<number | null>(null);
    const floorId = (stepFloor && floors.includes(stepFloor) ? stepFloor : null) ?? (picked && floors.includes(picked) ? picked : floors[0]);
    if (!floorId) return null;
    const walk = plan && !plan.error ? `${formatMeters(plan.distance)}, ${Math.max(1, Math.round(plan.walkSeconds / 60))} phút đi bộ` : null;

    return (
        <div className={`${className} overflow-hidden bg-paper [&_.cb-map]:absolute [&_.cb-map]:inset-0 [&_.cb-map]:min-h-0`}>
            <EditorMap model={model} floorId={floorId} blueprint fitKey={`${stepIndex ?? "all"}`}>
                {map => <RouteLayer map={map} plan={plan} start={start} floorId={floorId} stepIndex={stepIndex} onSelectStep={onSelectStep} />}
            </EditorMap>
            {floors.length > 1 && (
                <div role="radiogroup" aria-label="Tầng của tuyến" className="absolute top-3 left-3 z-[800] flex items-center gap-0.5 rounded-full bg-background p-1 shadow-[0_1px_2px_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.04)]">
                    {floors.map(id => (
                        <button key={id} type="button" role="radio" aria-checked={id === floorId} onClick={() => { setPicked(id); }}
                            className={`h-8 rounded-full px-3 text-sm whitespace-nowrap ${id === floorId ? "bg-foreground font-semibold text-background" : "hover:bg-muted"}`}>
                            {floorLabel(model, model.floorsById.get(id))}
                        </button>
                    ))}
                </div>
            )}
            {walk && <span className="absolute bottom-3 left-3 z-[800] rounded-full bg-foreground px-3.5 py-1.5 text-sm font-semibold text-background">{walk}</span>}
        </div>
    );
}

function RouteLayer({ map, plan, start, floorId, stepIndex, onSelectStep }: {
    map: Leaflet.Map; plan: JourneyPlan | null; start: Place | undefined; floorId: number; stepIndex: number | null; onSelectStep(i: number): void;
}) {
    const cb = useRef(onSelectStep);
    useEffect(() => {
        cb.current = onSelectStep;
    }, [onSelectStep]);
    useEffect(() => {
        const g = L.layerGroup().addTo(map);
        const bounds: Leaflet.LatLng[] = [];
        plan?.steps.forEach((s, i) => {
            if (s.skipped) return;
            const focus = stepIndex == null || stepIndex === i;
            s.route?.legs.filter(l => l.floorId === floorId).forEach(l => {
                const pts = l.points.map(p => L.latLng(p.lat, p.lng));
                g.addLayer(L.polyline(pts, { color: "#fff", weight: 11, opacity: focus ? 1 : .7, lineCap: "round", lineJoin: "round", interactive: false }));
                g.addLayer(L.polyline(pts, { color: BLUE, weight: 6, opacity: focus ? 1 : .3, lineCap: "round", lineJoin: "round", interactive: false }));
                if (focus) bounds.push(...pts);
            });
        });
        if (start && start.floorId === floorId) {
            g.addLayer(L.marker([start.lat, start.lng], { icon: signIcon({ inner: "A", label: start.name, light: true, showLabel: true }), interactive: false, zIndexOffset: 900 }));
            if (stepIndex == null) bounds.push(L.latLng(start.lat, start.lng));
        }
        plan?.steps.forEach((s, i) => {
            if (s.skipped || !s.place || s.place.floorId !== floorId) return;
            const m = L.marker([s.place.lat, s.place.lng], {
                icon: signIcon({ inner: String(i + 1), label: s.place.name, selected: stepIndex === i, showLabel: true }),
                zIndexOffset: stepIndex === i ? 2000 : 1000, bubblingMouseEvents: false, title: s.step.title
            });
            m.on("click", () => cb.current(i));
            g.addLayer(m);
            if (stepIndex == null || stepIndex === i) bounds.push(L.latLng(s.place.lat, s.place.lng));
        });
        // Chỉ có một điểm (chưa có bước nào chọn nơi đến) thì giữ nguyên khung cả tầng, không phóng vào một chấm
        if (bounds.length > 1) map.fitBounds(L.latLngBounds(bounds).pad(.25), { animate: true, maxZoom: 22 });
        return () => {
            g.remove();
        };
    }, [map, plan, start, floorId, stepIndex]);
    return null;
}
