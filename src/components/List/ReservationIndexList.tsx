import { View, Text, Pressable } from 'react-native';
import { formatTime, formatDate } from '~/utils/timeFormatter';


const ReservationList = ({ reservations, navigateReservation }) => {
  // Filter active reservations
  const activeReservations = (reservations || [])
    .filter(
      (r) =>
        r.status !== "cancelled" &&
        r.status !== "completed" &&
        r.status !== "ongoing"
        // &&
        // r.status !== "No Show"
    )
    .slice(0, 3);

  // If empty → show placeholder
  if (activeReservations.length === 0) {
    return (
      <View className="flex-1 items-center justify-center mt-14 mb-14">
        <Text className="text-gray-500">No Upcoming Reservation.</Text>
      </View>
    );
  }

  // Render list
  return (
    <>
      {activeReservations.map((reservation) => (
        <Pressable
          key={reservation.id}
          onPress={() => navigateReservation(reservation.id)}
        >
          <View className="shadow-lg rounded-lg mb-2">

            {/* Top Section */}
            <View className="border border-gray-300 rounded-t-lg p-2 bg-[#F5F5F5] flex-row justify-between">
              <Text className="font-semibold">
                {reservation.charger.station?.name ?? 'Station Name'}
              </Text>
            </View>

            {/* Bottom Section */}
            <View className="border border-gray-300 rounded-b-lg p-2 bg-[#81C784] flex-row justify-between">
              <Text>{formatDate(reservation.date)}</Text>
              <Text>
                {formatTime(reservation.start_time)} - {formatTime(reservation.end_time)}
              </Text>
            </View>

          </View>
        </Pressable>
      ))}
    </>
  );
};


export default ReservationList;