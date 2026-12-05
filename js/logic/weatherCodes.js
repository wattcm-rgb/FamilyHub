// WMO weather code -> one of ten conditions, ordered by severity (index = rank).
export const CONDITIONS = ['Clear', 'PartlyCloudy', 'Cloudy', 'Fog', 'Showers', 'Rain', 'Sleet', 'Snow', 'Thunder', 'Hail'];
export const NAMES = { Clear: 'Clear', PartlyCloudy: 'Partly cloudy', Cloudy: 'Cloudy', Fog: 'Fog', Showers: 'Showers', Rain: 'Rain', Sleet: 'Sleet', Snow: 'Snow', Thunder: 'Thunderstorms', Hail: 'Hail' };
const MAP = { 0: 'Clear', 1: 'Clear', 2: 'PartlyCloudy', 3: 'Cloudy', 45: 'Fog', 48: 'Fog',
  51: 'Showers', 53: 'Showers', 55: 'Showers', 80: 'Showers', 81: 'Showers', 82: 'Showers',
  61: 'Rain', 63: 'Rain', 65: 'Rain', 56: 'Sleet', 57: 'Sleet', 66: 'Sleet', 67: 'Sleet',
  71: 'Snow', 73: 'Snow', 75: 'Snow', 77: 'Snow', 85: 'Snow', 86: 'Snow', 95: 'Thunder', 96: 'Hail', 99: 'Hail' };
export const conditionFromCode = (c) => MAP[c] || 'Cloudy';
export const severity = (cond) => CONDITIONS.indexOf(cond);
