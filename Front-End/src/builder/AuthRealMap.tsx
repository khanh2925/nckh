// Nền màn Đăng nhập / Đăng ký / Quên mật khẩu: bản đồ thật của Viewer (đường phố OSM + mặt bằng Ga T1 tầng 1 + tuyến thật
// từ khu an ninh soi chiếu tới Cửa 08), nghiêng nhẹ cho có chiều sâu. Không tải được dữ liệu thì dùng hình vẽ AuthMap3D.
// Chỉ để trang trí: aria-hidden, không nhận chuột.
import { memo, useEffect, useState } from "react";
import { buildVenueModel, planRoute, type Place, type PlannedRoute, type VenueModel } from "@indoor-map/core";
import { api } from "../lib/data";
import FloorMap from "../viewer/components/FloorMap";
import AuthMap3D from "./AuthMap3D";

const SLUG = "tan-son-nhat";

interface Scene { model: VenueModel; floorId: number; from: Place; to: Place; route: PlannedRoute }

function pickScene(model: VenueModel): Scene | null {
    const t1 = model.floors.find(f => f.buildingCode === "T1" && f.level === 1);
    if (!t1) return null;
    const here = model.locations.filter(l => l.floorId === t1.id);
    const from = here.find(l => l.type === "security") ?? here.find(l => l.type === "escalator");
    const to = here.find(l => l.type === "gate" && /0?8$/.test(l.name)) ?? here.find(l => l.type === "gate");
    if (!from || !to) return null;
    const route = planRoute(model, from, to);
    return "error" in route ? null : { model, floorId: t1.id, from, to, route };
}

function AuthRealMap() {
    const [scene, setScene] = useState<Scene | null | "failed">(null);
    useEffect(() => {
        let alive = true;
        api.fetchVenueMap(SLUG)
            .then(bundle => alive && setScene(pickScene(buildVenueModel(bundle)) ?? "failed"))
            .catch(() => alive && setScene("failed"));
        return () => {
            alive = false;
        };
    }, []);

    if (scene === "failed") return <AuthMap3D />;
    const wide = typeof window !== "undefined" && window.innerWidth >= 1024;
    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden bg-[#eef1f5] select-none" style={{ perspective: 1800, perspectiveOrigin: "60% 30%" }}>
            {scene && (
                // Bản đồ cao hơn màn hình rồi nghiêng ra sau: phần xa thu nhỏ lại như nhìn chéo xuống
                <div className="auth-real-map absolute -top-[42%] -right-[6%] -bottom-[2%] -left-[22%] origin-bottom" style={{ transform: "rotateX(32deg)" }}>
                    <FloorMap model={scene.model} floorId={scene.floorId} route={scene.route} destination={scene.to}
                        user={{ lat: scene.from.lat, lng: scene.from.lng, floorId: scene.floorId }}
                        focus={{ bounds: [scene.from, scene.to, ...scene.route.legs.flatMap(l => l.points)] }}
                        fitPadding={[520, 160]} fitLeft={wide ? 900 : 360} showMarkers={false} compact className="absolute inset-0" />
                </div>
            )}
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(238,241,245,.92)_0%,rgba(238,241,245,.6)_28%,rgba(238,241,245,0)_44%)] max-lg:bg-[rgba(238,241,245,.55)]" />
        </div>
    );
}

export default memo(AuthRealMap);
