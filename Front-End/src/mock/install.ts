// Import đầu tiên trong main.tsx: phải thay window.fetch TRƯỚC khi module khác (lib/data.ts) giữ lại fetch gốc.
import { installMockApi } from "./mockApi";

if (import.meta.env.MODE === "mock") installMockApi();
