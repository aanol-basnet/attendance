import { useRef, useState, useEffect } from 'react';
import { useCamera } from '../hooks/useCamera';
import { USE_PHONE_CAMERA } from '../hooks/useCamera';
import { registerFace, listRegistered, deleteFace } from '../utils/api';
import styles from './AdminPanel.module.css';

export default function AdminPanel() {
  const { videoRef, imgRef, ready, error, captureFrame } = useCamera();
  const [form, setForm]       = useState({ employeeId: '', name: '', dept: '' });
  const [registered, setRegistered] = useState([]);
  const [status, setStatus]   = useState(null); // { type: 'ok'|'err', msg }
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listRegistered().then(setRegistered).catch(() => {});
  }, []);

  async function handleRegister() {
    if (!form.employeeId || !form.name || !form.dept) {
      setStatus({ type: 'err', msg: 'Fill in all fields first' });
      return;
    }
    setLoading(true);
    setStatus(null);
    try {
      const blob = await captureFrame();
      if (!blob) throw new Error('Could not capture frame');
      await registerFace({ ...form, imageBlob: blob });
      setStatus({ type: 'ok', msg: `${form.name} registered successfully` });
      setForm({ employeeId: '', name: '', dept: '' });
      const updated = await listRegistered();
      setRegistered(updated);
    } catch (e) {
      setStatus({ type: 'err', msg: e.message });
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(empId, name) {
    if (!confirm(`Remove ${name}?`)) return;
    try {
      await deleteFace(empId);
      setRegistered(r => r.filter(e => e.employee_id !== empId));
    } catch (e) {
      setStatus({ type: 'err', msg: e.message });
    }
  }

  return (
    <div className={styles.wrapper}>
      {/* Left: camera + form */}
      <div className={styles.left}>
        <div className={styles.cameraBox}>
          {USE_PHONE_CAMERA ? (
            <img
              ref={imgRef}
              className={styles.video}
              alt="Camera feed"
              style={{ transform: 'scaleX(-1)' }}
            />
          ) : (
            <video
              ref={videoRef}
              className={styles.video}
              muted
              playsInline
              style={{ transform: 'scaleX(-1)' }}
            />
          )}
          {error && <div className={styles.camError}>{error}</div>}
          {!ready && !error && (
            <div className={styles.camLoading}>Starting camera…</div>
          )}
        </div>

        <div className={styles.form}>
          <Field
            label="Employee ID"
            value={form.employeeId}
            onChange={v => setForm(f => ({ ...f, employeeId: v }))}
            placeholder="EMP001"
            mono
          />
          <Field
            label="Full Name"
            value={form.name}
            onChange={v => setForm(f => ({ ...f, name: v }))}
            placeholder="Sarah Chen"
          />
          <Field
            label="Department"
            value={form.dept}
            onChange={v => setForm(f => ({ ...f, dept: v }))}
            placeholder="Engineering"
          />

          {status && (
            <div className={styles.status} data-type={status.type}>
              {status.type === 'ok' ? '✓' : '✕'} {status.msg}
            </div>
          )}

          <button
            className={styles.registerBtn}
            onClick={handleRegister}
            disabled={loading || !ready}
          >
            {loading ? 'Capturing…' : 'Capture & Register'}
          </button>
        </div>
      </div>

      {/* Right: registered employees */}
      <div className={styles.right}>
        <div className={styles.listHeader}>
          Registered Employees
          <span className={styles.count}>{registered.length}</span>
        </div>
        <div className={styles.list}>
          {registered.length === 0 && (
            <div className={styles.empty}>No employees registered yet</div>
          )}
          {registered.map(emp => (
            <div key={emp.employee_id} className={styles.empRow}>
              <div className={styles.empAvatar}>
                {emp.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </div>
              <div className={styles.empInfo}>
                <div className={styles.empName}>{emp.name}</div>
                <div className={styles.empMeta}>{emp.employee_id} · {emp.dept}</div>
              </div>
              <button
                className={styles.deleteBtn}
                onClick={() => handleDelete(emp.employee_id, emp.name)}
                title="Remove"
              >✕</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, mono }) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      <input
        className={styles.input}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={mono ? { fontFamily: 'var(--mono)', fontSize: '13px' } : {}}
      />
    </label>
  );
}
