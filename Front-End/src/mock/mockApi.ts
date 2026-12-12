// API giả chạy ngay trong trình duyệt: xem và bấm thử giao diện mà không cần Back-End, PostgreSQL.
// Bật bằng "npm run dev:mock" (vite --mode mock). Mọi lời gọi /api/... được trả lời ở đây thay vì gửi đi.
// - Dữ liệu gốc: public/mock/tan-son-nhat.json (bản chụp Tân Sơn Nhất từ backend thật).
// - Sửa gì cũng được lưu vào localStorage của trình duyệt; xoá khoá "indoor-map.mock" (hoặc mở /?mock-reset) để về dữ liệu gốc.
// - Đăng nhập bằng email bất kỳ, mật khẩu bất kỳ. Email có chữ "admin" vào trang Quản trị hệ thống.
import type {
    BuildingDto, FacilityDto, FloorDto, JourneyDto, LocationDto, LocationTypeDto, UserDto, VenueDto, VenueMapDto, WalkwayNetworkDto, ZoneDto
} from "@indoor-map/core";

const STORE_KEY = "indoor-map.mock";
const SEED_URL = "/mock/tan-son-nhat.json";

interface VenueData {
    buildings: BuildingDto[];
    floors: FloorDto[];
    zones: ZoneDto[];
    types: LocationTypeDto[];
    facilities: FacilityDto[];
    locations: LocationDto[];
    walkways: WalkwayNetworkDto;
    journeys: JourneyDto[];
}

interface MockState {
    v: 1;
    nextId: number;
    users: UserDto[];
    venues: VenueDto[];
    data: Record<number, VenueData>;
    templates: LocationTypeDto[];
}

type Table = "buildings" | "floors" | "zones" | "types" | "facilities" | "locations" | "journeys";
const TABLES: Table[] = ["buildings", "floors", "zones", "types", "facilities", "locations", "journeys"];

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const now = () => new Date().toISOString();

let state: MockState | null = null;
let loading: Promise<MockState> | null = null;

async function seed(realFetch: typeof fetch): Promise<MockState> {
    const pack = await (await realFetch(SEED_URL)).json() as VenueMapDto & { journeys: JourneyDto[] };
    const owner: UserDto = { id: 2, email: "chudiadiem@vidu.vn", fullName: "Nguyễn Minh An", role: "VENUE_ADMIN", status: "ACTIVE", createdAt: "2026-10-20T08:00:00Z" };
    const ids = [
        ...pack.buildings, ...pack.floors, ...pack.zones, ...pack.types, ...pack.facilities, ...pack.locations, ...(pack.journeys ?? [])
    ].map(r => Number(r.id) || 0);
    return {
        v: 1,
        nextId: Math.max(1000, ...ids) + 1,
        users: [
            { id: 1, email: "admin@vidu.vn", fullName: "Quản trị hệ thống", role: "SYSTEM_ADMIN", status: "ACTIVE", createdAt: "2026-10-01T08:00:00Z" },
            owner,
            { id: 3, email: "chuquan@vidu.vn", fullName: "Trần Thu Hà", role: "VENUE_ADMIN", status: "PENDING", createdAt: "2026-12-01T08:00:00Z" }
        ],
        venues: [{ ...pack.venue, ownerId: owner.id, ownerName: owner.fullName }],
        data: {
            [pack.venue.id]: {
                buildings: pack.buildings, floors: pack.floors, zones: pack.zones, types: pack.types, facilities: pack.facilities,
                locations: pack.locations, walkways: pack.walkways, journeys: pack.journeys ?? []
            }
        },
        templates: clone(pack.types).map((t, i) => ({ ...t, id: 900 + i }))
    };
}

async function load(realFetch: typeof fetch): Promise<MockState> {
    if (state) return state;
    if (!loading) {
        loading = (async () => {
            if (new URLSearchParams(location.search).has("mock-reset")) localStorage.removeItem(STORE_KEY);
            try {
                const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null") as MockState | null;
                if (saved?.v === 1) return (state = saved);
            } catch { /* hỏng thì nạp lại dữ liệu gốc */ }
            return (state = await seed(realFetch));
        })();
    }
    return loading;
}

function save(): void {
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
        // đầy bộ nhớ: vẫn chạy, chỉ là tải lại trang thì mất thay đổi
    }
}

class HttpError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}

function json(status: number, body?: unknown): Response {
    return new Response(body === undefined ? null : JSON.stringify(body), {
        status, headers: { "Content-Type": "application/json; charset=utf-8" }
    });
}

function me(s: MockState, headers: Headers): UserDto | undefined {
    const m = /^Bearer mock-(\d+)$/.exec(headers.get("Authorization") ?? "");
    return m ? s.users.find(u => u.id === Number(m[1])) : undefined;
}

function venueSummary(s: MockState, v: VenueDto): VenueDto {
    const d = s.data[v.id];
    return {
        ...v,
        ownerName: s.users.find(u => u.id === v.ownerId)?.fullName ?? v.ownerName,
        buildingCount: d?.buildings.length ?? 0,
        floorCount: d?.floors.length ?? 0,
        locationCount: d?.locations.length ?? 0
    };
}

function slugify(name: string): string {
    return name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase()
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "dia-diem";
}

function fillLocation(d: VenueData, loc: LocationDto): LocationDto {
    const floor = d.floors.find(f => f.id === loc.floorId);
    const building = floor && d.buildings.find(b => b.id === floor.buildingId);
    return { ...loc, building: building?.code ?? loc.building, floor: floor?.level ?? loc.floor };
}

function mapBundle(s: MockState, v: VenueDto): VenueMapDto {
    const d = s.data[v.id] ?? { buildings: [], floors: [], zones: [], types: [], facilities: [], locations: [], walkways: { nodes: [], edges: [] }, journeys: [] };
    return { venue: venueSummary(s, v), ...clone(d), journeys: d.journeys.filter(j => j.status === "PUBLISHED") };
}

async function handle(s: MockState, method: string, path: string, query: URLSearchParams, body: unknown, headers: Headers): Promise<Response> {
    const b = (body ?? {}) as Record<string, unknown>;

    // ---- công khai (trang khách)
    if (method === "GET" && path === "/api/venues") return json(200, s.venues.filter(v => v.status === "PUBLISHED").map(v => venueSummary(s, v)));
    let m = /^\/api\/venues\/([a-z0-9-]*[a-z-][a-z0-9-]*)\/map$/.exec(path);
    if (method === "GET" && m) {
        const v = s.venues.find(x => x.slug === m![1]);
        return v ? json(200, mapBundle(s, v)) : json(404, { message: "Không tìm thấy địa điểm" });
    }

    // ---- đăng nhập
    if (path === "/api/auth/login") {
        const email = String(b.email ?? "").trim().toLowerCase();
        if (!email) return json(400, { message: "Nhập email" });
        let user = s.users.find(u => u.email.toLowerCase() === email);
        if (!user) {
            // Bản giả: email lạ vẫn vào được, để ai clone về cũng xem được ngay
            const admin = email.includes("admin");
            user = s.users.find(u => (admin ? u.role === "SYSTEM_ADMIN" : u.role === "VENUE_ADMIN") && u.status === "ACTIVE");
        }
        if (!user) return json(401, { message: "Email hoặc mật khẩu không đúng" });
        if (user.status !== "ACTIVE") return json(403, { message: "Tài khoản đang chờ duyệt hoặc bị khoá" });
        return json(200, { token: `mock-${user.id}`, user, expiresAt: "2099-01-01T00:00:00Z" });
    }
    if (path === "/api/auth/register" && method === "POST") {
        const email = String(b.email ?? "").trim();
        if (s.users.some(u => u.email.toLowerCase() === email.toLowerCase())) return json(409, { message: "Email này đã có tài khoản" });
        const u: UserDto = { id: s.nextId++, email, fullName: String(b.fullName ?? ""), role: "VENUE_ADMIN", status: "PENDING", createdAt: now() };
        s.users.push(u);
        return json(200, u);
    }

    const user = me(s, headers);
    if (!user) return json(401, { message: "Chưa đăng nhập" });

    if (path === "/api/auth/me") {
        if (method === "PUT") user.fullName = String(b.fullName ?? user.fullName);
        return json(200, user);
    }
    if (path === "/api/auth/me/password") return json(204);

    // ---- quản trị hệ thống
    if (path.startsWith("/api/admin/")) {
        if (user.role !== "SYSTEM_ADMIN") return json(403, { message: "Không có quyền" });
        if (path === "/api/admin/users") {
            const st = query.get("status");
            return json(200, s.users.filter(u => !st || u.status === st));
        }
        if ((m = /^\/api\/admin\/users\/(\d+)\/status$/.exec(path))) {
            const u = s.users.find(x => x.id === Number(m![1]));
            if (!u) return json(404, { message: "Không tìm thấy tài khoản" });
            u.status = b.status as UserDto["status"];
            return json(200, u);
        }
        if (path === "/api/admin/venues") return json(200, s.venues.map(v => venueSummary(s, v)));
        if ((m = /^\/api\/admin\/venues\/(\d+)\/(status|owner)$/.exec(path))) {
            const v = s.venues.find(x => x.id === Number(m![1]));
            if (!v) return json(404, { message: "Không tìm thấy địa điểm" });
            if (m[2] === "status") v.status = b.status as VenueDto["status"];
            else v.ownerId = Number(b.ownerId);
            return json(200, venueSummary(s, v));
        }
        if (path === "/api/admin/type-templates") {
            if (method === "GET") return json(200, s.templates);
            const t = { ...(b as unknown as LocationTypeDto), id: s.nextId++ };
            s.templates.push(t);
            return json(200, t);
        }
        if ((m = /^\/api\/admin\/type-templates\/(\d+)$/.exec(path))) {
            const i = s.templates.findIndex(t => t.id === Number(m![1]));
            if (i < 0) return json(404, { message: "Không tìm thấy" });
            if (method === "DELETE") {
                s.templates.splice(i, 1);
                return json(204);
            }
            s.templates[i] = { ...s.templates[i], ...(b as object) } as LocationTypeDto;
            return json(200, s.templates[i]);
        }
    }

    // ---- địa điểm của chủ địa điểm
    const mine = (v: VenueDto) => user.role === "SYSTEM_ADMIN" || v.ownerId === user.id;
    if (path === "/api/my/venues") return json(200, s.venues.filter(mine).map(v => venueSummary(s, v)));
    if (path === "/api/venues" && method === "POST") {
        let slug = String(b.slug || slugify(String(b.name ?? "")));
        while (s.venues.some(v => v.slug === slug)) slug += "-2";
        const v: VenueDto = { ...(b as Partial<VenueDto>), id: s.nextId++, slug, name: String(b.name ?? "Địa điểm mới"), status: "DRAFT", ownerId: user.id, updatedAt: now() };
        s.venues.push(v);
        s.data[v.id] = {
            buildings: [], floors: [], zones: [], types: clone(s.templates).map(t => ({ ...t, id: s.nextId++ })), facilities: [],
            locations: [], walkways: { nodes: [], edges: [] }, journeys: []
        };
        return json(200, venueSummary(s, v));
    }

    m = /^\/api\/venues\/(\d+)(?:\/([a-z-]+)(?:\/([a-z0-9-]+)(?:\/([a-z]+))?)?)?$/.exec(path);
    if (!m) return json(404, { message: `Bản giả chưa có ${method} ${path}` });
    const venue = s.venues.find(v => v.id === Number(m![1]));
    if (!venue || !mine(venue)) return json(404, { message: "Không tìm thấy địa điểm" });
    const d = s.data[venue.id];
    if (!d) return json(404, { message: "Không tìm thấy địa điểm" });
    const [, , part, itemId, sub] = m;
    venue.updatedAt = method === "GET" ? venue.updatedAt : now();

    if (!part) {
        if (method === "DELETE") {
            s.venues = s.venues.filter(v => v !== venue);
            delete s.data[venue.id];
            return json(204);
        }
        if (method === "PUT") Object.assign(venue, b, { id: venue.id, ownerId: venue.ownerId });
        return json(200, venueSummary(s, venue));
    }
    if (part === "publish" || part === "unpublish") {
        venue.status = part === "publish" ? "PUBLISHED" : "DRAFT";
        return json(200, venueSummary(s, venue));
    }
    if (part === "walkways") {
        if (method === "PUT") {
            const net = b as unknown as WalkwayNetworkDto;
            const seen = new Set<string>();
            const edges = (net.edges ?? []).filter(e => {
                const k = [e.from, e.to].sort().join("|");
                if (seen.has(k) || e.from === e.to) return false;
                seen.add(k);
                return true;
            });
            d.walkways = { nodes: net.nodes ?? [], edges };
        }
        return json(200, d.walkways);
    }
    if (part === "types" && itemId === "from-templates") {
        for (const t of s.templates) if (!d.types.some(x => x.code === t.code)) d.types.push({ ...clone(t), id: s.nextId++ });
        return json(200, d.types);
    }
    if (part === "locations" && itemId === "import") {
        const items = (Array.isArray(body) ? body : []) as LocationDto[];
        const errors: string[] = [];
        let imported = 0;
        items.forEach((it, i) => {
            if (!it.name || !d.floors.some(f => f.id === it.floorId)) {
                errors.push(`Dòng ${i + 1}: thiếu tên hoặc tầng không có`);
                return;
            }
            d.locations.push(fillLocation(d, { ...it, id: s.nextId++ }));
            imported++;
        });
        return json(200, { imported, skipped: items.length - imported, errors });
    }
    if (!(TABLES as string[]).includes(part)) return json(404, { message: `Bản giả chưa có ${method} ${path}` });
    const rows = d[part as Table] as unknown as Array<Record<string, unknown> & { id: number }>;

    if (!itemId) {
        if (method === "GET") return json(200, rows);
        let row: Record<string, unknown> & { id: number } = { ...b, id: s.nextId++ };
        if (part === "locations") row = fillLocation(d, row as unknown as LocationDto) as unknown as typeof row;
        if (part === "floors") row.buildingCode = d.buildings.find(x => x.id === row.buildingId)?.code;
        if (part === "journeys") row.updatedAt = now();
        rows.push(row);
        return json(200, row);
    }
    const row = rows.find(r => r.id === Number(itemId));
    if (!row) return json(404, { message: "Không tìm thấy" });
    if (method === "DELETE") {
        rows.splice(rows.indexOf(row), 1);
        if (part === "floors") {
            d.zones = d.zones.filter(z => z.floorId !== row.id);
            d.locations = d.locations.filter(l => l.floorId !== row.id);
            const gone = new Set(d.walkways.nodes.filter(n => n.floorId === row.id).map(n => n.id));
            d.walkways = { nodes: d.walkways.nodes.filter(n => !gone.has(n.id)), edges: d.walkways.edges.filter(e => !gone.has(e.from) && !gone.has(e.to)) };
        }
        if (part === "buildings") {
            for (const f of d.floors.filter(x => x.buildingId === row.id)) await handle(s, "DELETE", `/api/venues/${venue.id}/floors/${f.id}`, query, null, headers);
        }
        return json(204);
    }
    if (part === "floors" && sub === "plan") {
        row.plan = body ?? undefined;
        return json(200, row);
    }
    Object.assign(row, b, { id: row.id });
    if (part === "locations") Object.assign(row, fillLocation(d, row as unknown as LocationDto));
    if (part === "journeys") row.updatedAt = now();
    return json(200, row);
}

/** Thay window.fetch: /api/... trả lời bằng dữ liệu giả, còn lại (ảnh, bản vẽ, ô bản đồ) đi như thường. */
export function installMockApi(): void {
    const realFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const req = new Request(input, init);
        const url = new URL(req.url, location.origin);
        if (url.origin !== location.origin || !url.pathname.startsWith("/api/")) return realFetch(input, init);
        const s = await load(realFetch);
        const text = req.method === "GET" || req.method === "HEAD" ? "" : await req.text();
        let body: unknown = null;
        try {
            body = text ? JSON.parse(text) : null;
        } catch {
            return json(400, { message: "Dữ liệu gửi lên không phải JSON" });
        }
        await new Promise(r => setTimeout(r, 120)); // giống mạng thật một chút, để thấy trạng thái đang tải
        try {
            const res = await handle(s, req.method, url.pathname, url.searchParams, body, req.headers);
            if (req.method !== "GET") save();
            return res;
        } catch (e) {
            return json(e instanceof HttpError ? e.status : 500, { message: e instanceof Error ? e.message : "Lỗi bản giả" });
        }
    };
    console.info("[mock] Đang chạy API giả trong trình duyệt (không cần Back-End). Đăng nhập bằng email bất kỳ.");
}
