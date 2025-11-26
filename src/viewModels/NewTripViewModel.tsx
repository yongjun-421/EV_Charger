// viewModels/NewTripViewModel.js
import { use, useState } from 'react';
import { initialWaypoints, defaultVehicle } from '../models/NewTripModel';

export const useNewTripViewModel = () => {
  const [waypoints, setWaypoints] = useState(initialWaypoints);
  const [sliderValue, setSliderValue] = useState(50);
  const [targetSOC, setTargetSOC] = useState(100);
  const [vehicle, setVehicle] = useState(defaultVehicle);
  const [start, setStart]=useState('');
  const [end, setEnd]=useState('');

  const handleAddWaypoint = () => {
    const newWaypoint = {
      id: `waypoint_${Date.now()}_${Math.random()}`,
      name: '',
      placeholder: `Waypoint ${waypoints.length + 1}`,
    };
    setWaypoints([...waypoints, newWaypoint]);
  };

  const handleRemoveWaypoint = (id) => {
    if (waypoints.length > 2) {
      setWaypoints(waypoints.filter((waypoint) => waypoint.id !== id));
    }
  };

  const handleWaypointChange = (text, id) => {
    const updatedWaypoints = waypoints.map((waypoint) =>
      waypoint.id === id ? { ...waypoint, name: text } : waypoint
    );
    setWaypoints(updatedWaypoints);
  };
  
  // A function to handle the change of vehicle, could be more complex
  const handleVehicleChange = () => {
      alert("Change Vehicle function triggered!");
      // In a real app, this would likely open a modal or navigate to another screen
  };

  return {
    waypoints,
    sliderValue,
    vehicle,
    targetSOC,
    start,
    end,
    setStart,
    setEnd,
    handleAddWaypoint,
    handleRemoveWaypoint,
    handleWaypointChange,
    setSliderValue,
    handleVehicleChange,
    setTargetSOC
  };
};