// Core UI colours. Category colours identify places, never selection.
export const brand = '#00796E';
export const ink = '#192532';
export const muted = '#5D6878';
export const border = '#E5E9ED';
export const surface = '#F3F5F7';
export const selected = '#E4F5F1';
export const venueColors = {
  airport: '#2459AD',
  school: '#A84A21',
  hospital: '#08796D',
};

const wayfinding = {
  plane: venueColors.airport,
  school: venueColors.school,
  hospital: venueColors.hospital,
  'plane-takeoff': venueColors.airport,
  ticket: '#285AA9',
  wc: '#27688D',
  food: '#AD4F1D',
  elevator: '#66529B',
  store: '#975434',
  classroom: venueColors.school,
  book: '#A3452E',
  lab: '#495AA2',
  building: '#2E5678',
  'list-checks': '#246783',
  payment: '#87541C',
  pill: '#067260',
};
export const signColor = (icon) => wayfinding[icon] || '#46576A';
