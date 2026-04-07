export function isWithinBusinessHours(date?: Date): boolean {
  const tz = Deno.env.get('TZ') || 'Europe/London';
  const hoursStart = Deno.env.get('PUBLIC_HOURS_START') || '09:00';
  const hoursEnd = Deno.env.get('PUBLIC_HOURS_END') || '22:00';

  const now = date || new Date();

  const dateInTz = new Date(now.toLocaleString('en-US', { timeZone: tz }));

  const [startHour, startMinute] = hoursStart.split(':').map(Number);
  const [endHour, endMinute] = hoursEnd.split(':').map(Number);

  const startTime = new Date(dateInTz);
  startTime.setHours(startHour, startMinute, 0, 0);

  const endTime = new Date(dateInTz);
  endTime.setHours(endHour, endMinute, 0, 0);

  return dateInTz >= startTime && dateInTz <= endTime;
}

export function getNextBusinessHourWindow(): Date {
  const tz = Deno.env.get('TZ') || 'Europe/London';
  const hoursStart = Deno.env.get('PUBLIC_HOURS_START') || '09:00';

  const now = new Date();
  const dateInTz = new Date(now.toLocaleString('en-US', { timeZone: tz }));

  const [startHour, startMinute] = hoursStart.split(':').map(Number);

  const nextWindow = new Date(dateInTz);
  nextWindow.setHours(startHour, startMinute, 0, 0);

  if (dateInTz >= nextWindow) {
    nextWindow.setDate(nextWindow.getDate() + 1);
  }

  return nextWindow;
}
