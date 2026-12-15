import { useState } from 'react';
import Auth from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Students from './pages/Students.jsx';
import Predict from './pages/Predict.jsx';

const PAGES = {
  dashboard: { label: 'Dashboard', Component: Dashboard },
  students: { label: 'Students', Component: Students },
  predict: { label: 'Predict', Component: Predict },
};

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [tab, setTab] = useState('dashboard');

  function login(t) {
    localStorage.setItem('token', t);
    setToken(t);
  }

  function logout() {
    localStorage.removeItem('token');
    setToken(null);
  }

  if (!token) return <Auth onLogin={login} />;

  const Page = PAGES[tab].Component;

  return (
    <div className="app">
      <header>
        <h1>Student Performance Predictor</h1>
        <nav>
          {Object.entries(PAGES).map(([key, { label }]) => (
            <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
          <button className="link" onClick={logout}>Logout</button>
        </nav>
      </header>
      <main>
        <Page />
      </main>
    </div>
  );
}
