import { useState } from 'react';
import Scanner    from './components/Scanner';
import LogPanel   from './components/LogPanel';
import AdminPanel from './components/AdminPanel';
import styles from './App.module.css';

export default function App() {
  const [tab, setTab]         = useState('scanner');   // 'scanner' | 'admin'
  const [logRefresh, setLogRefresh] = useState(0);

  function handleCheckIn(result) {
    setLogRefresh(n => n + 1);
  }

  return (
    <div className={styles.app}>
      {/* ── Header ───────────────────────────────── */}
      <header className={styles.header}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>◈</span>
          <span className={styles.logoText}>FaceIN</span>
          <span className={styles.logoBadge}>AI Attendance</span>
        </div>

        <nav className={styles.nav}>
          <button
            className={styles.navBtn}
            data-active={tab === 'scanner'}
            onClick={() => setTab('scanner')}
          >
            Scanner
          </button>
          <button
            className={styles.navBtn}
            data-active={tab === 'admin'}
            onClick={() => setTab('admin')}
          >
            Admin
          </button>
        </nav>

        <div className={styles.headerRight}>
          <div className={styles.statusDot} />
          <span className={styles.statusLabel}>System online</span>
        </div>
      </header>

      {/* ── Main content ─────────────────────────── */}
      <main className={styles.main}>
        {tab === 'scanner' && (
          <div className={styles.scannerLayout}>
            <div className={styles.scannerLeft}>
              <div className={styles.panelLabel}>FACE SCANNER</div>
              <Scanner onSuccess={handleCheckIn} />
            </div>
            <div className={styles.scannerRight}>
              <LogPanel refresh={logRefresh} />
            </div>
          </div>
        )}

        {tab === 'admin' && (
          <div className={styles.adminLayout}>
            <div className={styles.panelLabel}>EMPLOYEE REGISTRATION</div>
            <AdminPanel />
          </div>
        )}
      </main>
    </div>
  );
}
