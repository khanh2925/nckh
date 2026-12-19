import { useCallback, useState } from "react";

// Chỗ lưu tạm trên trình duyệt cho những phần giao diện đã chốt mà backend chưa có API
// (thành viên, liên hệ, lối vào chính, thông báo). Khi có API thì thay hook này bằng lời gọi API.
export function useLocalDraft<T>(key: string, initial: T): [T, (next: T | ((old: T) => T)) => void] {
    const [value, setValue] = useState<T>(() => {
        try {
            const raw = localStorage.getItem(key);
            return raw == null ? initial : (JSON.parse(raw) as T);
        } catch {
            return initial;
        }
    });
    const set = useCallback((next: T | ((old: T) => T)) => {
        setValue(old => {
            const resolved = typeof next === "function" ? (next as (o: T) => T)(old) : next;
            try {
                localStorage.setItem(key, JSON.stringify(resolved));
            } catch {
                // trình duyệt chặn lưu: vẫn giữ trong phiên này
            }
            return resolved;
        });
    }, [key]);
    return [value, set];
}
