async function request(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    throw err;
  }
  return data;
}

export function fetchShows() {
  return request('/api/shows');
}

export function fetchShowSeats(showId) {
  return request(`/api/shows/${showId}/seats`);
}

export function holdSeats(showId, seatIds, idempotencyKey) {
  return request(`/api/shows/${showId}/hold`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({ seatIds: seatIds.map(Number) }),
  });
}

export function confirmBooking(bookingId, providerEventId) {
  return request(`/api/bookings/${bookingId}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'MOCK',
      providerEventId,
    }),
  });
}

export function fetchBookings() {
  return request('/api/bookings');
}

export function fetchBookingById(bookingId) {
  return request(`/api/bookings/${bookingId}`);
}
