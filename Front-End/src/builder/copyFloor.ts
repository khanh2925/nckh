import type { FloorDto, LocationDto, PlanDto, WalkwayEdgeDto, WalkwayNetworkDto, WalkwayNodeDto, ZoneDto } from "@indoor-map/core";
import { normalizeText } from "@indoor-map/core";

// Chép một tầng sang các tầng khác của cùng toà (tầng điển hình): bản vẽ và căn chỉnh, lối đi, vùng, điểm theo loại.
// Phần này chỉ tính ra thứ cần gửi; gửi lên server nằm ở CopyFloorDialog.

/** Loại điểm mặc định được chép: những thứ tầng nào cũng có ở cùng chỗ */
export const FIXED_TYPES = new Set(["elevator", "escalator", "staircase", "stairs", "restroom", "toilet", "wc"]);

export interface CopyOptions {
    plan: boolean;
    walkways: boolean;
    /** Nối các nút thang cùng chỗ giữa các tầng liền nhau */
    linkConnectors: boolean;
    zones: boolean;
    /** Mã loại điểm cần chép */
    types: Set<string>;
}

export interface CopyInput {
    source: FloorDto;
    targets: FloorDto[];
    /** Mọi tầng của toà, để nối thang với cả tầng liền kề không được chép */
    floors: FloorDto[];
    buildingCode?: string;
    network: WalkwayNetworkDto;
    zones: ZoneDto[];
    locations: LocationDto[];
    options: CopyOptions;
}

/** Tầng đích nhận gì, để hiện trước khi chép */
export interface TargetPlan {
    floor: FloorDto;
    /** "full": nhận cả bản vẽ; "calibration": giữ bản vẽ riêng, nhận căn chỉnh; "mismatch": bản vẽ khác khổ; null: không chép bản vẽ */
    plan: "full" | "calibration" | "mismatch" | null;
    /** Cùng khổ bản vẽ với tầng nguồn (sau khi chép), nên vùng và toạ độ pixel dùng chung được */
    samePixels: boolean;
    replacedNodes: number;
    zones: number;
    locations: number;
}

export interface CopyPlan {
    targets: TargetPlan[];
    plans: { floorId: number; plan: PlanDto }[];
    zones: Partial<ZoneDto>[];
    locations: Partial<LocationDto>[];
    /** Mạng lối đi mới của cả địa điểm, null nếu không chép lối đi */
    network: WalkwayNetworkDto | null;
    nodes: number;
    links: number;
}

const sameSize = (a?: PlanDto, b?: PlanDto) => Boolean(a && b && a.width === b.width && a.height === b.height);
const meters = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
    Math.hypot((a.lat - b.lat) * 110540, (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180));
const edgeKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
let seq = 0;

export function planCopy({ source, targets, floors, buildingCode, network, zones, locations, options }: CopyInput): CopyPlan {
    const src = source.plan;
    const canPlan = options.plan && Boolean(src?.anchor);
    const out: CopyPlan = { targets: [], plans: [], zones: [], locations: [], network: null, nodes: 0, links: 0 };

    const srcZones = zones.filter(z => z.floorId === source.id);
    const srcPlaces = locations.filter(l => l.floorId === source.id && options.types.has(l.type ?? "other"));

    for (const floor of targets) {
        let plan: TargetPlan["plan"] = null;
        let samePixels = sameSize(src, floor.plan);
        if (canPlan && src) {
            if (!floor.plan) {
                plan = "full";
                samePixels = true;
                out.plans.push({ floorId: floor.id, plan: { ...src } });
            } else if (samePixels) {
                plan = "calibration";
                out.plans.push({ floorId: floor.id, plan: { ...floor.plan, anchor: src.anchor, end: src.end, depthScale: src.depthScale } });
            } else {
                plan = "mismatch";
            }
        }

        // Vùng là đa giác pixel: chỉ đúng khi hai tầng cùng khổ bản vẽ. Bỏ vùng trùng tên đã có.
        let zoneCount = 0;
        if (options.zones && samePixels) {
            const have = new Set(zones.filter(z => z.floorId === floor.id).map(z => normalizeText(z.name)));
            for (const z of srcZones) {
                if (have.has(normalizeText(z.name))) continue;
                out.zones.push({ floorId: floor.id, name: z.name, color: z.color, polygon: z.polygon.map(([x, y]) => [x, y] as [number, number]), sortOrder: z.sortOrder });
                zoneCount++;
            }
        }

        // Điểm: giữ lat/lng (các tầng chồng thẳng lên nhau); x/y chỉ giữ khi cùng khổ. Bỏ điểm trùng tên đã có.
        let placeCount = 0;
        const have = new Set(locations.filter(l => l.floorId === floor.id).map(l => normalizeText(l.name)));
        for (const l of srcPlaces) {
            if (have.has(normalizeText(l.name))) continue;
            const copy: Partial<LocationDto> = { ...l, floorId: floor.id };
            const drop: (keyof LocationDto)[] = ["id", "building", "floor", "sourceId", ...(samePixels ? [] : ["x", "y"] as const)];
            for (const k of drop) delete copy[k];
            out.locations.push(copy);
            placeCount++;
        }

        out.targets.push({
            floor, plan, samePixels,
            replacedNodes: options.walkways ? network.nodes.filter(n => n.floorId === floor.id).length : 0,
            zones: zoneCount, locations: placeCount
        });
    }

    if (options.walkways) {
        const targetIds = new Set(targets.map(t => t.id));
        const removed = new Set(network.nodes.filter(n => targetIds.has(n.floorId)).map(n => n.id));
        const nodes: WalkwayNodeDto[] = network.nodes.filter(n => !removed.has(n.id));
        const edges: WalkwayEdgeDto[] = network.edges.filter(e => !removed.has(e.from) && !removed.has(e.to));
        const keys = new Set(edges.map(e => edgeKey(e.from, e.to)));
        const add = (from: string, to: string) => {
            const k = edgeKey(from, to);
            if (keys.has(k)) return false;
            keys.add(k);
            edges.push({ from, to });
            return true;
        };

        const srcNodes = network.nodes.filter(n => n.floorId === source.id);
        const srcIds = new Set(srcNodes.map(n => n.id));
        const srcEdges = network.edges.filter(e => srcIds.has(e.from) && srcIds.has(e.to));
        // copyId.get(floorId).get(nút nguồn) = nút chép trên tầng đó
        const copyId = new Map<number, Map<string, string>>([[source.id, new Map(srcNodes.map(n => [n.id, n.id]))]]);
        const stamp = Date.now().toString(36);
        for (const floor of targets) {
            const ids = new Map<string, string>();
            for (const n of srcNodes) {
                const id = `${buildingCode || "N"}-${floor.level}-c${stamp}${(seq++).toString(36)}`;
                ids.set(n.id, id);
                nodes.push({ id, floorId: floor.id, lat: n.lat, lng: n.lng, ...(n.connector ? { connector: n.connector } : {}) });
            }
            for (const e of srcEdges) add(ids.get(e.from)!, ids.get(e.to)!);
            copyId.set(floor.id, ids);
            out.nodes += ids.size;
        }

        // Nối thang theo thứ tự tầng của cả toà: tầng liền kề được chép thì nối với nút chép,
        // tầng liền kề không chép thì nối với nút thang sẵn có cách dưới 3 m (nếu có).
        if (options.linkConnectors) {
            const chain = [...floors].sort((a, b) => a.level - b.level);
            const nodeOn = (floorId: number, n: WalkwayNodeDto) => copyId.get(floorId)?.get(n.id)
                ?? nodes.filter(x => x.floorId === floorId && x.connector).map(x => ({ x, d: meters(x, n) })).filter(c => c.d < 3).sort((p, q) => p.d - q.d)[0]?.x.id;
            for (const n of srcNodes.filter(x => x.connector)) {
                for (let i = 1; i < chain.length; i++) {
                    const lower = chain[i - 1]!, upper = chain[i]!;
                    if (!targetIds.has(lower.id) && !targetIds.has(upper.id)) continue;
                    const a = nodeOn(lower.id, n), b = nodeOn(upper.id, n);
                    if (a && b && add(a, b)) out.links++;
                }
            }
        }
        out.network = { nodes, edges };
    }
    return out;
}
