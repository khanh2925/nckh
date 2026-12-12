// "npm run dev:mock": trả lời /api bằng dữ liệu giả trong trình duyệt, không cần Back-End và cơ sở dữ liệu.
// Để đầu tiên: phải cài trước khi các module khác lấy window.fetch.
import "./mock/install";
import { StrictMode, Suspense, lazy } from "react";
import type React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import "bootstrap-icons/font/bootstrap-icons.css";
// Một phông đi kèm website (có bộ tiếng Việt, không phụ thuộc Google Fonts khi mạng trong toà nhà yếu)
import "@fontsource-variable/inter";
import "./design/tokens.css";
import "./styles/wayfind.css";
import VenueLayout from "./viewer/VenueLayout";
import HomePage from "./viewer/pages/HomePage";
import VenueInfoPage from "./viewer/pages/VenueInfoPage";
import MapPage from "./viewer/pages/MapPage";
import SearchPage from "./viewer/pages/SearchPage";
import PlacePage from "./viewer/pages/PlacePage";
import RoutePage from "./viewer/pages/RoutePage";
import NavigatePage from "./viewer/pages/NavigatePage";
import { PreviewPage } from "./viewer/pages/MapPage";
import PermissionPage from "./viewer/pages/PermissionPage";
import StridePage from "./viewer/pages/StridePage";
import PathTestPage from "./viewer/pages/PathTestPage";
import SharePage from "./viewer/pages/SharePage";
import SharedRoutePage from "./viewer/pages/SharedRoutePage";
import JourneysPage from "./viewer/pages/JourneysPage";
import ReportPage from "./viewer/pages/ReportPage";

import SettingsPage from "./viewer/pages/SettingsPage";
import { Loading } from "./viewer/components/ui";
import consoleRoutes from "./console/routes";

// Tải sau (camera, quét QR có thư viện jsQR; trang Builder/Admin) để trang bản đồ mở nhanh
const ScanPage = lazy(() => import("./viewer/pages/ScanPage"));
const GlobalScanPage = lazy(() => import("./viewer/pages/ScanPage").then(m => ({ default: m.GlobalScanPage })));
const QrEntryPage = lazy(() => import("./viewer/pages/ScanPage").then(m => ({ default: m.QrEntryPage })));
const CameraPage = lazy(() => import("./viewer/pages/CameraPage"));
const ComingSoon = lazy(() => import("./portal/ComingSoon"));
const ConsoleRoot = lazy(() => import("./console/ConsoleRoot"));

// Khung chờ khi đang tải phần code của trang. Builder/Admin là trang máy tính: hiện đúng khung thanh bên + thanh trên
// (chưa có CSS của console lúc này nên viết style trực tiếp); trang đăng nhập chỉ hiện nền; còn lại là cột điện thoại của khách.
const CONSOLE_PATH = /^\/(builder|admin)(\/|$)/;
const AUTH_PATH = /^\/(login|register|forgot|maintenance)(\/|$)/;
function RouteFallback() {
    const path = window.location.pathname;
    if (AUTH_PATH.test(path)) return <div style={{ minHeight: "100svh", background: "#e9eff6" }} />;
    if (CONSOLE_PATH.test(path)) {
        const bar = (w: number | string, h = 10): React.CSSProperties => ({ width: w, height: h, borderRadius: 6, background: "#eef0f3" });
        return (
            <div role="status" aria-label="Đang mở" style={{ display: "flex", height: "100svh", background: "#fff" }}>
                <div style={{ width: 240, flexShrink: 0, borderRight: "1px solid #e5e6e8", background: "#fafafa" }}>
                    <div style={{ height: 56, borderBottom: "1px solid #e5e6e8", display: "flex", alignItems: "center", gap: 10, padding: "0 16px" }}>
                        <div style={{ ...bar(32, 32), borderRadius: 9 }} /><div style={bar(96)} />
                    </div>
                    <div style={{ padding: 16, display: "grid", gap: 14 }}>{[70, 120, 100].map((w, i) => <div key={i} style={bar(w)} />)}</div>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ height: 56, borderBottom: "1px solid #e5e6e8", display: "flex", alignItems: "center", padding: "0 16px" }}><div style={bar(140)} /></div>
                </div>
            </div>
        );
    }
    return <div className="wf-screen wf-center"><Loading text="Đang mở…" /></div>;
}

// Bản đồ các trang. Viewer (khách tham quan) nằm dưới /v/:slug; Builder/Admin làm ở đợt 2.
createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
            <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/scan" element={<GlobalScanPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/settings/stride" element={<StridePage />} />
                <Route path="/settings/path-test" element={<PathTestPage />} />
                <Route path="/v/:slug" element={<VenueLayout />}>
                    <Route index element={<VenueInfoPage />} />
                    <Route path="map" element={<MapPage />} />
                    <Route path="search" element={<SearchPage />} />
                    <Route path="place/:id" element={<PlacePage />} />
                    <Route path="route" element={<RoutePage />} />
                    <Route path="go" element={<NavigatePage />} />
                    <Route path="camera" element={<CameraPage />} />
                    <Route path="scan" element={<ScanPage />} />
                    <Route path="permission" element={<PermissionPage />} />
                    <Route path="stride" element={<StridePage />} />
                    <Route path="share" element={<SharePage />} />
                    <Route path="shared" element={<SharedRoutePage />} />
                    <Route path="preview" element={<PreviewPage />} />
                    <Route path="journeys" element={<JourneysPage />} />
                    <Route path="journeys/:id" element={<JourneysPage />} />
                    <Route path="report" element={<ReportPage />} />
                </Route>
                <Route path="/q/:slug" element={<VenueLayout />}>
                    <Route path=":code" element={<QrEntryPage />} />
                </Route>
                <Route element={<ConsoleRoot />}>{consoleRoutes()}</Route>
                <Route path="*" element={<ComingSoon />} />
            </Routes>
            </Suspense>
        </BrowserRouter>
    </StrictMode>
);
