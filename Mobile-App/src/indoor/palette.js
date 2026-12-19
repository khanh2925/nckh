// Core UI colours. Category colours identify places, never selection.
export const brand = '#00796E';
export const ink = '#192532';
export const muted = '#5D6878';
export const border = '#E5E9ED';
export const surface = '#F3F5F7';
export const selected = '#E4F5F1';
// Một tông: mọi địa điểm và icon tiện ích dùng màu thương hiệu.
export const venueColors = {
  airport: brand,
  school: brand,
  hospital: brand,
};
export const signColor = (_icon) => brand;

// Riêng bản đồ trong nhà: vài loại hay tìm có màu riêng để quét mắt nhanh,
// giống biển chỉ dẫn. Loại khác xám đậm; điểm đang chọn luôn là màu thương hiệu.
export const mapColors = {
  food: '#C2571A',
  restroom: '#2A6F97',
  transport: '#6A55A3',
  procedure: '#9A6A00',
  reception: '#9A6A00',
  pharmacy: '#2A6F97',
  library: '#6A55A3',
};
export const mapColor = (cat) => mapColors[cat] || '#46576A';
