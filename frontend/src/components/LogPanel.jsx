import { useEffect, useState } from 'react';
import { getTodayLog } from '../utils/api';
import styles from './LogPanel.module.css';

export default function LogPanel({ refresh }) {
  const [log, setLog]       = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTodayLog()
      .then(setLog)
      .catch(() => setLog([]))
      .finally(() => setLoading(false));
  }, [refresh]);

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <div>
          <div className={styles.title}>Today's Log</div>
          <div className={styles.date}>{dateStr}</div>
        </div>
        <div className={styles.badge}>{log.length} present</div>
      </div>

      <div className={styles.list}>
        {loading && (
          <div className={styles.empty}>Loading…</div>
        )}
        {!loading && log.length === 0 && (
          <div className={styles.empty}>No check-ins yet today</div>
        )}
        {log.map((entry) => (
          <div key={entry.id} className={styles.entry}>
            <div className={styles.avatar}>
              {entry.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </div>
            <div className={styles.info}>
              <div className={styles.name}>{entry.name}</div>
              <div className={styles.dept}>{entry.dept}</div>
            </div>
            <div className={styles.right}>
              <div className={styles.time}>{entry.time}</div>
              <div className={styles.conf}>{entry.confidence}%</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
