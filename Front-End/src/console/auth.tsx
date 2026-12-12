import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { LoaderCircle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Role, UserDto } from "@indoor-map/core";
import { authApi } from "./api";
import { ApiError, getToken, setToken, setUnauthorizedHandler } from "./http";

interface AuthState {
    user: UserDto | null;
    /** Đang kiểm tra token đã lưu */
    checking: boolean;
    /** Phiên vừa hết hạn (API trả 401 khi đang đăng nhập): trang đăng nhập báo "Phiên đăng nhập đã kết thúc" */
    expired: boolean;
    login(email: string, password: string): Promise<UserDto>;
    logout(): void;
    setUser(user: UserDto): void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<UserDto | null>(null);
    const [checking, setChecking] = useState(() => Boolean(getToken()));
    const [expired, setExpired] = useState(false);

    const logout = useCallback(() => {
        setToken(null);
        setUser(null);
    }, []);

    useEffect(() => {
        setUnauthorizedHandler(() => {
            setExpired(true);
            logout();
        });
        if (getToken()) {
            authApi.me()
                .then(setUser)
                .catch(err => {
                    setToken(null);
                    if (err instanceof ApiError && err.status === 401) setExpired(true);
                })
                .finally(() => setChecking(false));
        }
        return () => setUnauthorizedHandler(null);
    }, [logout]);

    const login = useCallback(async (email: string, password: string) => {
        const result = await authApi.login(email, password);
        setToken(result.token);
        setUser(result.user);
        setExpired(false);
        return result.user;
    }, []);

    const value = useMemo(() => ({ user, checking, expired, login, logout, setUser }), [user, checking, expired, login, logout]);
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
    const value = useContext(AuthContext);
    if (!value) throw new Error("useAuth() phải nằm trong <AuthProvider>");
    return value;
}

/** Chỉ cho vào khi đã đăng nhập (và đúng vai trò, nếu có yêu cầu) */
export function RequireAuth({ role, children }: { role?: Role; children: ReactNode }) {
    const { user, checking, expired, logout } = useAuth();
    const location = useLocation();
    if (checking) {
        return (
            <div className="cb-root flex min-h-svh items-center justify-center bg-background text-muted-foreground">
                <LoaderCircle className="size-6 animate-spin" aria-label="Đang kiểm tra đăng nhập" />
            </div>
        );
    }
    if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}${expired ? "&expired=1" : ""}`} replace />;
    if (role && user.role !== role) {
        const home = user.role === "SYSTEM_ADMIN" ? "/admin" : "/builder";
        return (
            <div className="cb-root flex min-h-svh items-center justify-center bg-muted/40 p-4 text-foreground">
                <div role="alert" className="flex w-full max-w-[420px] flex-col gap-5 rounded-2xl border bg-background p-8 shadow-[0_24px_48px_-16px_rgba(15,40,80,.18)]">
                    <span className="flex shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-7 [&_svg]:stroke-[1.5]"><ShieldAlert className="size-5" aria-hidden="true" /></span>
                    <div className="flex flex-col gap-1.5">
                        <h1 className="text-xl font-semibold tracking-tight">Không có quyền vào trang này</h1>
                        <p className="text-sm text-muted-foreground">
                            Trang này chỉ dành cho {role === "SYSTEM_ADMIN" ? "quản trị hệ thống" : "quản trị địa điểm"}. Bạn đang đăng nhập bằng {user.email}.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button asChild><Link to={home} replace>{user.role === "SYSTEM_ADMIN" ? "Về trang quản trị" : "Về Builder"}</Link></Button>
                        <Button variant="outline" onClick={logout}>Đăng nhập tài khoản khác</Button>
                    </div>
                </div>
            </div>
        );
    }
    return <>{children}</>;
}
