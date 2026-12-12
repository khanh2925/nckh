// Nền màn Đăng nhập / Đăng ký / Quên mật khẩu / Bảo trì: mặt bằng Ga T1 tầng 1 dựng nghiêng 3D.
// Phòng nổi khối (nhiều lớp SVG chồng theo trục Z), điểm quan tâm đứng thẳng, tuyến tới Cửa 08 có chấm chạy.
// Chỉ để trang trí: aria-hidden, không nhận chuột. Chuyển động tắt khi máy đặt giảm chuyển động.
import { memo } from "react";
import {
    ArrowUpDown, ChevronsUpDown, Cigarette, Coffee, CreditCard, Cross, Info, Luggage, MapPin, Plane, Shield, ShoppingBag, Sofa, Ticket, Toilet,
    TrendingUp, Utensils, type LucideIcon
} from "lucide-react";
import { END, H, PLAN, PLAN_TRANSFORM, PLAN_VIEWBOX, POIS, ROUTE, ROUTE_M, START, W } from "./authMapData";

const TILT = "rotateX(50deg) rotateZ(-16deg)";
const UPRIGHT = "rotateZ(16deg) rotateX(-50deg)";

/** Màu mặt trên và cạnh bên của khối phòng, theo lớp màu trong bản vẽ gốc. */
// Màu lì, ít bão hoà: mặt trên gần trắng, cạnh bên chỉ tối hơn một chút (khối cao tô đậm trông như nhựa)
const TOP: Record<number, string> = { 1: "#eceff3", 2: "#e4efe8", 3: "#e3ebf4", 4: "#f3e7e9", 5: "#f4e9e0", 6: "#ebe8f3", 7: "#e6ecf3" };
const SIDE: Record<number, string> = { 1: "#d3d9e1", 2: "#c9dccf", 3: "#c8d5e4", 4: "#e0cdd1", 5: "#e2d0c2", 6: "#d3cfe0", 7: "#cdd8e5" };

const KIND: Record<string, [LucideIcon, string]> = {
    gate: [Plane, "#4a4f55"], checkin: [Luggage, "#a83039"], security: [Shield, "#a83039"], baggage: [Luggage, "#a83039"], ticket: [Ticket, "#a83039"],
    elevator: [ArrowUpDown, "#3f6fb5"], escalator: [TrendingUp, "#3f6fb5"], staircase: [ChevronsUpDown, "#3f6fb5"], restroom: [Toilet, "#1f8a8a"],
    coffee: [Coffee, "#d9822b"], restaurant: [Utensils, "#d9822b"], shop: [ShoppingBag, "#7b5ea7"], lounge: [Sofa, "#7b5ea7"], smoking: [Cigarette, "#7b5ea7"],
    atm: [CreditCard, "#7b5ea7"], medical: [Cross, "#7b5ea7"], information: [Info, "#7b5ea7"]
};

function Plan({ z, mode }: { z: number; mode: "base" | "side" | "top" }) {
    return (
        <svg viewBox={PLAN_VIEWBOX} preserveAspectRatio="none" className="absolute inset-0 size-full"
            style={{ transform: `translateZ(${z}px)` }}>
            <g transform={PLAN_TRANSFORM}>
                {PLAN.map(([f, s, d], i) => {
                    const room = f >= 1 && f <= 7;
                    if (mode !== "base" && !room) return null;
                    const fill = mode === "base" ? (f === 9 ? "none" : room ? "#d7dee8" : "#ffffff") : mode === "top" ? TOP[f] : SIDE[f];
                    const stroke = mode === "top" ? "#b9c2ce" : mode === "base" && s === 0 ? "#cfd7e2" : "none";
                    return <path key={i} d={d} fill={fill} stroke={stroke} strokeWidth={mode === "top" ? 14 : 40} strokeLinejoin="round" />;
                })}
            </g>
        </svg>
    );
}

/** Đặt nội dung đứng thẳng (không nghiêng theo sàn), mép dưới chạm điểm [x %, y %]. */
function Upright({ at, z = 26, children }: { at: [number, number]; z?: number; children: React.ReactNode }) {
    return (
        <div className="absolute size-0 [transform-style:preserve-3d]" style={{ left: `${at[0]}%`, top: `${at[1]}%`, transform: `translateZ(${z}px) ${UPRIGHT}` }}>
            <div className="absolute bottom-0 left-0 flex -translate-x-1/2 flex-col items-center">{children}</div>
        </div>
    );
}

function AuthMap3D() {
    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#eef1f5] select-none" style={{ perspective: 2400, perspectiveOrigin: "60% 40%" }}>
            <div className="auth-map-drift absolute top-1/2 left-1/2 [transform-style:preserve-3d]"
                style={{ width: 2880, height: Math.round((2880 * H) / W), transform: `translate(-56%, -44%) ${TILT}` }}>
                <Plan z={0} mode="base" />
                {[3, 6, 9].map(z => <Plan key={z} z={z} mode="side" />)}
                <Plan z={10} mode="top" />
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" style={{ transform: "translateZ(11px)" }}>
                    <path d={ROUTE} fill="none" stroke="#ffffff" strokeWidth={280} strokeLinecap="round" strokeLinejoin="round" />
                    <path d={ROUTE} fill="none" stroke="#0f68ea" strokeWidth={180} strokeLinecap="round" strokeLinejoin="round" />
                    <path d={ROUTE} fill="none" stroke="#9cc4ff" strokeWidth={70} strokeLinecap="round" strokeDasharray="1 420" className="auth-map-flow" />
                    <circle cx={(START[0] * W) / 100} cy={(START[1] * H) / 100} r={210} fill="#ffffff" stroke="#0f68ea" strokeWidth={90} />
                    <g className="auth-map-walker">
                        <circle r={380} fill="rgba(15,104,234,.14)" className="auth-map-pulse" />
                        <circle r={230} fill="#0f68ea" stroke="#ffffff" strokeWidth={90} />
                        <animateMotion dur="9s" repeatCount="indefinite" path={ROUTE} keyPoints="0;1;1" keyTimes="0;0.85;1" calcMode="linear" />
                    </g>
                </svg>
                {POIS.map(([x, y, type, label], i) => {
                    const [Icon, color] = KIND[type] ?? [MapPin, "#7b5ea7"];
                    return (
                        <Upright key={i} at={[x, y]}>
                            {label && <span className="mb-1 rounded border border-[#d9dee5] bg-white px-1.5 py-px text-xs font-medium whitespace-nowrap text-[#1d1d1f]">{label}</span>}
                            <span className="flex size-5 items-center justify-center rounded-full text-white shadow-[0_0_0_1.5px_#fff]" style={{ background: color }}>
                                <Icon className="size-3" strokeWidth={2.25} />
                            </span>
                        </Upright>
                    );
                })}
                <Upright at={START} z={21}>
                    <span className="rounded-md bg-[#1d1d1f] px-2 py-1 text-xs font-medium whitespace-nowrap text-white">Bạn đang ở đây</span>
                    <span className="h-[22px] w-0.5 bg-[#1d1d1f]" />
                </Upright>
                <Upright at={END} z={21}>
                    <span className="flex items-center gap-2.5 rounded-lg border border-[#d9dee5] bg-white py-2 pr-3 pl-2 whitespace-nowrap shadow-[0_4px_12px_-4px_rgba(15,40,80,.18)]">
                        <span className="flex size-8 items-center justify-center rounded-md bg-[#0f68ea] text-white"><Plane className="size-[17px]" strokeWidth={2.25} /></span>
                        <span className="flex flex-col text-left leading-tight">
                            <span className="text-sm font-semibold text-[#1d1d1f]">Cửa 08</span>
                            <span className="text-xs text-[#5a5e65]">{ROUTE_M} m, khoảng 2 phút đi bộ</span>
                        </span>
                    </span>
                    <span className="h-7 w-0.5 bg-[#0f68ea]" />
                </Upright>
            </div>
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(238,241,245,.97)_0%,rgba(238,241,245,.75)_30%,rgba(238,241,245,0)_46%)] max-lg:bg-[rgba(238,241,245,.6)]" />
        </div>
    );
}

export default memo(AuthMap3D);
