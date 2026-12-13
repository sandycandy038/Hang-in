const getLocale = () => (typeof document !== 'undefined' ? document.documentElement.lang : undefined) || undefined;

export const getMessageDayKey = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

export const getMessageDayLabel = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const dayNumber = (item) => Date.UTC(item.getFullYear(), item.getMonth(), item.getDate());
  const daysAgo = Math.round((dayNumber(now) - dayNumber(date)) / 86400000);
  const locale = getLocale();
  if (daysAgo === 0 || daysAgo === 1) {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-daysAgo, 'day');
  }
  return date.toLocaleDateString(locale, {
    weekday: 'long', month: 'long', day: 'numeric',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
};

export const getMessageDateTime = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(getLocale(), { dateStyle: 'full', timeStyle: 'short' });
};
