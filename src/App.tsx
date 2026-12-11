import { useEffect, useMemo, useState } from 'react';
import { useApp } from './store/state';
import { dueReviews } from './store/mastery';
import { Dashboard } from './pages/Dashboard';
import { Curriculum } from './pages/Curriculum';
import { Calendar } from './pages/Calendar';
import { TopicPage } from './pages/TopicPage';
import { Revision } from './pages/Revision';
import { ProjectsPage } from './pages/ProjectsPage';
import { InterviewPage } from './pages/InterviewPage';
import { Analytics } from './pages/Analytics';
import { SettingsPage } from './pages/SettingsPage';
import { ChatDrawer } from './components/ChatDrawer';
import { makePlan } from './store/selectors';
import { todayIso } from './store/dates';

function useRoute() {
  const read = () => window.location.hash.replace(/^#/, '') || '/';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => {
      setRoute(read());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

const NAV = [
  { path: '/', label: 'Dashboard' },
  { path: '/curriculum', label: 'Curriculum' },
  { path: '/calendar', label: 'Calendar' },
  { path: '/revision', label: 'Revision' },
  { path: '/projects', label: 'Projects' },
  { path: '/interview', label: 'Interview' },
  { path: '/analytics', label: 'Analytics' },
  { path: '/settings', label: 'Settings' },
];

const MOBILE_PRIMARY = [
  { path: '/', label: 'Today' },
  { path: '/curriculum', label: 'Learn' },
  { path: '/calendar', label: 'Calendar' },
  { path: '/revision', label: 'Revise' },
];

const MOBILE_MORE = NAV.filter((item) => ['/projects', '/interview', '/analytics', '/settings'].includes(item.path));

export default function App() {
  const route = useRoute();
  const { state } = useApp();
  const due = useMemo(() => dueReviews(state).length, [state]);
  const weekNumber = useMemo(() => makePlan(state).byDate[todayIso()]?.week ?? 1, [state.settings]);
  const [sheetOpen, setSheetOpen] = useState(false);

  const isActive = (path: string) => (path === '/' ? route === '/' : route.startsWith(path));

  const page = (() => {
    if (route.startsWith('/topic/')) return <TopicPage topicId={route.slice('/topic/'.length)} />;
    switch (route) {
      case '/curriculum': return <Curriculum />;
      case '/calendar': return <Calendar />;
      case '/revision': return <Revision />;
      case '/projects': return <ProjectsPage />;
      case '/interview': return <InterviewPage />;
      case '/analytics': return <Analytics />;
      case '/settings': return <SettingsPage />;
      default: return <Dashboard />;
    }
  })();

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">AI</div>
          <div>
            <div className="brand-name">AI Infrastructure</div>
            <div className="brand-sub">personal learning platform</div>
          </div>
        </div>
        <div className="rail-week">
          <div className="rail-week-num">W{String(weekNumber).padStart(2, '0')}</div>
          <div className="rail-week-label">current week</div>
          <div className="rail-week-of">of 24</div>
        </div>
        <nav className="nav" aria-label="Sections">
          {NAV.map((item) => (
            <a key={item.path} href={`#${item.path}`} className={isActive(item.path) ? 'active' : ''} aria-current={isActive(item.path) ? 'page' : undefined}>
              <span>{item.label}</span>
              {item.path === '/revision' && due > 0 && <span className="nav-count">{due}</span>}
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          24 weeks / 95 topics
          <br />
          progress saved in this browser
        </div>
      </aside>

      <main className="main">{page}</main>

      <nav className="mobile-nav" aria-label="Sections">
        {MOBILE_PRIMARY.map((item) => (
          <a key={item.path} href={`#${item.path}`} className={isActive(item.path) ? 'active' : ''} aria-current={isActive(item.path) ? 'page' : undefined}>
            <span>{item.label}</span>
            {item.path === '/revision' && due > 0 && <span className="nav-dot" />}
          </a>
        ))}
        <button className={sheetOpen ? 'active' : ''} onClick={() => setSheetOpen((open) => !open)} aria-expanded={sheetOpen}>
          <span>More</span>
        </button>
      </nav>

      {sheetOpen && (
        <div className="sheet" role="dialog" aria-label="More sections">
          <h3>Sections</h3>
          {MOBILE_MORE.map((item) => (
            <a key={item.path} href={`#${item.path}`} onClick={() => setSheetOpen(false)}>{item.label}</a>
          ))}
          <button className="ghost sm" style={{ marginTop: 12, width: '100%' }} onClick={() => setSheetOpen(false)}>Close</button>
        </div>
      )}

      <ChatDrawer />
    </div>
  );
}
