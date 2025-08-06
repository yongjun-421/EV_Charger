export const stationInfo = {
    name: 'TARUMT Parking Lot',
    address: 'Bangunan Tan Sri Khaw Kai Boh (Block A), Jalan Genting Kelang, Setapak, 53300 Kuala Lumpur, Federal Territory of Kuala Lumpur',
    image: 'https://picsum.photos/250?image=9'
};

export const initialBays = [
    { id: 1, type: 'Type 2', status: 'Available', watt: '22kW' },
    { id: 2, type: 'Type 2', status: 'Occupied', watt: '11kW' },
    { id: 3, type: 'Type 2', status: 'Reserved', watt: '10kW' },
];

export const initialTimeSlot = {
    date: new Date(),
    startTime: null,
    endTime: null
};

export const today = new Date();
export const minTime = new Date();
minTime.setHours(9);
minTime.setMinutes(0);

export const maxTime = new Date();
maxTime.setHours(17);
maxTime.setMinutes(0);