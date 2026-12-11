import React, { useCallback, useRef, useState } from 'react';
import { Platform } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';

export default function ReservationDateTimePicker({ value, mode, minimumDate, onChange }: {
  value: Date; mode: 'date' | 'time'; minimumDate?: Date;
  onChange: (event: DateTimePickerEvent, date?: Date) => void;
}) {
  const change = useRef(onChange);
  change.current = onChange;
  // Android opens/updates its dialog when the callback or value changes. Keep
  // them stable while availability polling refreshes the surrounding form.
  const [opened] = useState(() => {
    const minimum = minimumDate ? new Date(minimumDate.getTime()) : undefined;
    minimum?.setHours(0, 0, 0, 0);
    return { value: new Date(value.getTime()), minimumDate: minimum };
  });
  const handleChange = useCallback((event: DateTimePickerEvent, date?: Date) => change.current(event, date), []);
  return <DateTimePicker value={Platform.OS === 'android' ? opened.value : value} mode={mode} display="default"
    minimumDate={opened.minimumDate} onChange={handleChange} />;
}
