// Split the daily rate on a binary grid so multiplying the high part
// by a whole day (or the series scale) is exact over the model range.
export function linearLongitude(days, slope, scale) {
  const whole = Math.trunc(days);
  const high = Math.round(slope / scale * 2 ** 30) / 2 ** 30;
  const low = (slope - high * scale) / scale;
  const angle = whole * high;
  return Math.atan2(Math.sin(angle), Math.cos(angle))
    + (whole * low + (days - whole) * (slope / scale));
}

export function lunarMeanAngle(days, coefficients, scale) {
  const x = days / scale;
  let higher = 0;
  for (let i = coefficients.length - 1; i >= 2; --i) higher = higher * x + coefficients[i];
  return linearLongitude(days, coefficients[1], scale) + coefficients[0] + higher * x * x;
}
