// Bảng màu bản đồ. Màu trong plans.js là màu "gốc" đã làm dịu; ở đây đổi sang bảng đang chọn.
// A: trung tính (giống canvas) · B: xám xanh · C: trung tính đậm, hành lang nổi hơn.
export const PALETTES = {
  // Đang dùng (đã chốt 2026-12-13): giữ xanh nhạt cho khu chờ.
  goc: {
    bg: '#F2F2F4', tile: '#3a3a3c',
    // Khối phòng chưa rõ loại: xám rất nhạt, để phòng có màu nhóm nổi lên.
    fill: { '#E2E2E6': '#E9EAEE', '#D6D6DB': '#E2E3E8' },
    stroke: ['#D4D4D8', '#A1A1A6'],
  },
  A: {
    bg: '#F4F4F5', tile: '#2C2C2E',
    fill: { '#FFFFFF': '#FFFFFF', '#EEEEF0': '#E9E9EB', '#E7EEFB': '#E4E4E7', '#E2E2E6': '#DEDEE1', '#D6D6DB': '#D1D1D6' },
    stroke: ['#D4D4D8', '#A1A1A6'],
  },
  B: {
    bg: '#EEF1F5', tile: '#1E293B',
    fill: { '#FFFFFF': '#FFFFFF', '#EEEEF0': '#E3E8EF', '#E7EEFB': '#D9E4F5', '#E2E2E6': '#D5DCE6', '#D6D6DB': '#C9D1DC' },
    stroke: ['#CBD3DE', '#8E9AAD'],
  },
  C: {
    bg: '#E6E6E9', tile: '#1D1D1F',
    fill: { '#FFFFFF': '#FFFFFF', '#EEEEF0': '#DADADE', '#E7EEFB': '#DADADE', '#E2E2E6': '#CDCDD2', '#D6D6DB': '#C2C2C8' },
    stroke: ['#C2C2C8', '#8A8A90'],
  },
};
export let ACTIVE = 'goc';
export const P = () => PALETTES[ACTIVE];

// Màu theo nhóm điểm, chỉ dùng trên bản đồ (ghim, phòng tô nhạt) và icon nhóm.
// Nút bấm, tuyến đường, điểm đang chọn vẫn dùng một màu nhấn xanh.
export const CAT = {
  gate: { color: '#155DFC', room: '#E4ECFD', edge: '#C6D6FA' },
  procedure: { color: '#C27C0E', room: '#FBF1DA', edge: '#EBD7A8' },
  food: { color: '#E46F24', room: '#FCEADB', edge: '#F0CBAE' },
  restroom: { color: '#0E9490', room: '#DDF1F0', edge: '#B2DCD9' },
  service: { color: '#5B6478', room: '#ECEEF3', edge: '#D3D8E2' },
  transport: { color: '#55555C', room: '#E8E8EC', edge: '#CDCDD3' },
};
