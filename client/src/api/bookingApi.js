const TOKEN_KEY = 'tickethub_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(url, options = {}) {
  const token = getStoredToken();
  const headers = { ...(options.headers || {}) };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    throw err;
  }
  return data;
}

export function registerUser(name, email, password) {
  return request('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
}

export function loginUser(email, password) {
  return request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

export function fetchMe() {
  return request('/api/auth/me');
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
