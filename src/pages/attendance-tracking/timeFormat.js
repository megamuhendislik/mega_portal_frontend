export const formatMinutes = (minutes) => {
    if (!minutes) return '0:00';
    const hours = Math.floor(Math.abs(minutes) / 60);
    const mins = Math.abs(minutes) % 60;
    return `${hours}:${String(mins).padStart(2, '0')}`;
};

/** Decimal saat → "H:MM" formatı (örn: 15.5 → "15:30") */
export const formatDecimalHours = (decimalHours) => {
    const totalMinutes = Math.round(Math.abs(decimalHours) * 60);
    const sign = decimalHours < 0 && totalMinutes ? '-' : '';
    return sign + formatMinutes(totalMinutes);
};
