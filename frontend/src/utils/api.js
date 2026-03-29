const BASE = 'http://localhost:8000/api';

async function handleResponse(res) {
  const data = await res.json();
  if (!res.ok) {
    // FastAPI error detail can be string or object
    const msg = typeof data.detail === 'string'
      ? data.detail
      : data.detail?.reason || data.detail?.reasons?.join(', ') || 'Request failed';
    throw new Error(msg);
  }
  return data;
}

// ── Face registration ─────────────────────────────────────────────
export async function registerFace({ employeeId, name, dept, imageBlob }) {
  const form = new FormData();
  form.append('employee_id', employeeId);
  form.append('name', name);
  form.append('dept', dept);
  form.append('image', imageBlob, 'face.jpg');
  const res = await fetch(`${BASE}/faces/register`, { method: 'POST', body: form });
  return handleResponse(res);
}

export async function listRegistered() {
  const res = await fetch(`${BASE}/faces/registered`);
  return handleResponse(res);
}

export async function deleteFace(employeeId) {
  const res = await fetch(`${BASE}/faces/${employeeId}`, { method: 'DELETE' });
  return handleResponse(res);
}

// ── Attendance check-in ───────────────────────────────────────────
export async function checkIn({ imageBlob }) {
  const form = new FormData();
  form.append('image', imageBlob, 'frame.jpg');
  const res = await fetch(`${BASE}/attendance/checkin`, { method: 'POST', body: form });
  return handleResponse(res);
}

// ── Attendance logs ───────────────────────────────────────────────
export async function getTodayLog() {
  const res = await fetch(`${BASE}/attendance/today`);
  return handleResponse(res);
}

export async function getAllLogs() {
  const res = await fetch(`${BASE}/attendance/all`);
  return handleResponse(res);
}
