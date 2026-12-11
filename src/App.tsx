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

export default function App() {
  const route = useRoute();
  const { state } = useApp();
  const due = useMemo(() => dueReviews(state).length, [state]);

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
        <nav className="nav">
          {NAV.map((item) => {
            const active = item.path === '/' ? route === '/' : route.startsWith(item.path);
            return (
              <a key={item.path} href={`#${item.path}`} className={active ? 'active' : ''}>
                <span>{item.label}</span>
                {item.path === '/revision' && due > 0 && <span className="nav-count">{due}</span>}
              </a>
            );
          })}
        </nav>
        <div className="sidebar-foot">
          24 weeks / 95 topics
          <br />
          progress saved in this browser
        </div>
      </aside>
      <main className="main">{page}</main>
      <ChatDrawer />
    </div>
  );
}
