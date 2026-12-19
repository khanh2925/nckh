// Metro requires static paths. Source links and licences are in assets/places/CREDITS.md.
export const venuePhotos = {
  airport: require('../../assets/places/tan-son-nhat.jpg'),
  school: require('../../assets/places/iuh.jpg'),
  hospital: require('../../assets/places/hospital.jpg'),
};

export const terminalPhotos = {
  T2: require('../../assets/places/terminal-2.jpg'),
  T3: require('../../assets/places/terminal-3.jpg'),
};

export const stepPhotos = {
  checkin: require('../../assets/places/checkin.jpg'),
  security: require('../../assets/places/security.jpg'),
  gate: require('../../assets/places/gate.jpg'),
  baggage: require('../../assets/places/baggage.jpg'),
  exit: require('../../assets/places/exit.jpg'),
  reception: require('../../assets/places/reception.jpg'),
  payment: require('../../assets/places/payment.jpg'),
  clinic: require('../../assets/places/clinic.jpg'),
  testing: require('../../assets/places/testing.jpg'),
  pharmacy: require('../../assets/places/pharmacy.jpg'),
  entrance: require('../../assets/places/iuh-gate.jpg'),
  office: require('../../assets/places/office.jpg'),
  library: require('../../assets/places/library.jpg'),
  classroom: require('../../assets/places/classroom.jpg'),
};

export const journeyPhotos = {
  depart: require('../../assets/places/depart.jpg'),
  arrive: stepPhotos.baggage,
  visit: stepPhotos.clinic,
  firstday: require('../../assets/places/student.jpg'),
  recheck: stepPhotos.pharmacy,
};

export const mapPhotos = {
  airport: require('../../assets/places/airport-overview.jpg'),
  school: stepPhotos.entrance,
  hospital: stepPhotos.reception,
};
