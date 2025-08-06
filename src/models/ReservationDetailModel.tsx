// models/ReservationModel.js

export const stationInfo = {
  name: 'TARUMT Parking Lot',
  address: 'Bangunan Tan Sri Khaw Kai Boh (Block A), Jalan Genting Kelang, Setapak, 53300 Kuala Lumpur, Federal Territory of Kuala Lumpur',
  image: 'https://picsum.photos/250?image=9',
};

export const reservedBay = { id: 1, type: 'Type 2', status: 'Reserved', watt: '22kW' };

export const today = new Date();

export const minTime = new Date();
minTime.setHours(9);
minTime.setMinutes(0);

export const maxTime = new Date();
maxTime.setHours(17);
maxTime.setMinutes(0);