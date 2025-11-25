export const formatTime = (timeString) => {
    if (!timeString) return '';
    const [hours, minutes] = timeString.split(':');

    let h = parseInt(hours);
    const ampm = h >= 12 ? 'PM' : 'AM';

    h = h % 12;
    h = h ? h : 12;

    return `${h}:${minutes} ${ampm}`;
};

export const formatDate = (dateString) => {
  if (!dateString) return "";

  return new Date(dateString).toLocaleDateString("en-MY", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
};
