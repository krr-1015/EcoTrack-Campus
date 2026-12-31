
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import './App.css';
import { api } from './services/api.js';

const SmartScanner = lazy(() => import('./components/SmartScanner.jsx'));

const nav = [
  ['/', 'grid', 'Overview'], ['/add-activity', 'plus', 'Log activity'], ['/footprint', 'chart', 'My footprint'],
  ['/recommendations', 'sparkles', 'Eco assistant'], ['/challenges', 'flag', 'Challenges'], ['/scanner', 'recycle', 'Smart Scanner'], ['/leaderboard', 'trophy', 'Leaderboard'], ['/rewards', 'award', 'Rewards'], ['/admin', 'building', 'Campus insights'], ['/account', 'profile', 'Account settings']
];
const factors = { transport: { Walking: 0, Bicycle: 0, Bus: .089, 'Public transport': .089, 'Car (petrol)': .192, 'Carpool (per person)': .096, 'Electric scooter': .035 }, electricity: { 'Electricity used': .42, 'Lights switched off': -.12, 'Device unplugged': -.04 }, food: { 'Plant-based meal': .5, 'Vegetarian meal': 1.1, 'Chicken meal': 2.5, 'Beef meal': 6.5, 'Local seasonal meal': .8 }, waste: { 'Plastic avoided': -.18, 'Recycling sorted': -.12, 'Food waste reduced': -.35, 'General waste': .45 } };
const categoryMeta = { transport: ['Transport', 'route', '#4c9d73'], electricity: ['Energy', 'bolt', '#e7a942'], food: ['Food', 'meal', '#d18469'], waste: ['Waste', 'recycle', '#7587c5'] };
const localDay = (date = new Date()) => { const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return d.toISOString().slice(0, 10); };
const money = n => Number(n || 0).toFixed(2);

function Icon({ name, size = 16, className = '' }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const shapes = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    plus: <path d="M12 5v14M5 12h14"/>, chart: <><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 5-6"/></>,
    sparkles: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"/></>,
    flag: <><path d="M5 21V4"/><path d="M5 5c5-4 9 4 14 0v10c-5 4-9-4-14 0"/></>,
    trophy: <><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/></>,
    award: <><circle cx="12" cy="8" r="5"/><path d="m8.5 12-1 9 4.5-2.5 4.5 2.5-1-9"/></>,
    building: <><path d="M4 21V5l8-3 8 3v16M2 21h20"/><path d="M9 8h1m4 0h1M9 12h1m4 0h1M10 21v-4h4v4"/></>,
    route: <><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M9 18h3a3 3 0 0 0 3-3V9"/></>,
    bolt: <path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z"/>,
    meal: <><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 3v18M17 3c3 3 3 7 0 9"/></>,
    recycle: <><path d="m7 7 2-3 3 1M17 7l3 3-2 3M8 17l-4-1 1-4M9 5l3 5h5M18 13l-3 5H9M6 12l3 5"/></>,
    leaf: <><path d="M20 4C10 4 5 7 5 13a5 5 0 0 0 5 5c6 0 9-5 10-14Z"/><path d="M4 21c3-6 7-9 13-12"/></>,
    droplet: <><path d="M12 3s7 7 7 12a7 7 0 0 1-14 0c0-5 7-12 7-12Z"/><path d="M9 16a3 3 0 0 0 3 3"/></>,
    tree: <><path d="M12 21V11M8 21h8"/><path d="m12 3 4 5h-2l4 5H6l4-5H8l4-5Z"/></>,
    seedling: <><path d="M12 21v-8"/><path d="M12 14C7 14 5 11 5 7c4 0 7 2 7 7ZM12 11c0-4 2-6 7-6 0 4-2 7-7 7"/></>,
    globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></>,
    bell: <><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></>,
    profile: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    chevron: <path d="m7 10 5 5 5-5"/>
  };
  return <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" {...common}>{shapes[name] || shapes.sparkles}</svg>;
}

function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(api.getToken()));
  const [dataLoading, setDataLoading] = useState(false);
  const [mutationLoading, setMutationLoading] = useState(false);
  const [appError, setAppError] = useState('');
  const [activities, setActivities] = useState([]);
  const [summary, setSummary] = useState(null);
  const [challenges, setChallenges] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [rewardData, setRewardData] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [adminDashboard, setAdminDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [campusActivities, setCampusActivities] = useState([]);
  const [users, setUsers] = useState([]);

  const loadData = useCallback(async (activeUser) => {
    if (!activeUser) return;
    setDataLoading(true);
    const requests = [
      api.get('/api/activities'), api.get('/api/activities/summary'),
      api.get('/api/challenges'), api.get('/api/leaderboard'),
      api.get('/api/rewards'), api.get('/api/recommendations'),
    ];
    const adminIndex = requests.length;
    if (['faculty', 'admin'].includes(activeUser.role)) requests.push(api.get('/api/admin/dashboard'), api.get('/api/admin/analytics'), api.get('/api/admin/activities'));
    const usersIndex = requests.length;
    if (activeUser.role === 'admin') requests.push(api.get('/api/admin/users'));
    const results = await Promise.allSettled(requests);
    const read = index => results[index]?.status === 'fulfilled' ? results[index].value : null;
    const failed = results.find(result => result.status === 'rejected');
    if (failed?.reason?.status === 401) {
      api.setToken(null); setUser(null); setActivities([]); setSummary(null); setChallenges([]); setLeaderboard([]); setRewardData(null); setRecommendations([]); setAdminDashboard(null); setAnalytics(null); setCampusActivities([]); setUsers([]); setAppError('Your session expired. Sign in again.'); setDataLoading(false); return;
    }
    setActivities(read(0)?.activities || []); setSummary(read(1));
    setChallenges((read(2)?.challenges || []).map(challenge => ({ ...challenge, id: challenge.id || challenge._id })));
    setLeaderboard(read(3)?.leaderboard || []);
    const rewardsResult = read(4); setRewardData(rewardsResult);
    if (rewardsResult) setUser(current => current ? { ...current, greenPoints: rewardsResult.points } : current);
    setRecommendations(read(5)?.recommendations || []);
    if (['faculty', 'admin'].includes(activeUser.role)) { setAdminDashboard(read(adminIndex)); setAnalytics(read(adminIndex + 1)); setCampusActivities(read(adminIndex + 2)?.activities || []); }
    else { setAdminDashboard(null); setAnalytics(null); setCampusActivities([]); }
    setUsers(activeUser.role === 'admin' ? read(usersIndex)?.users || [] : []);
    setAppError(failed ? failed.reason?.message || 'Some campus data could not be loaded.' : '');
    setDataLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!api.getToken()) return () => { cancelled = true; };
    (async () => {
      try {
        const profile = await api.get('/api/auth/profile');
        if (cancelled) return;
        setUser(profile.user); await loadData(profile.user);
      } catch (error) {
        if (!cancelled) { api.setToken(null); setAppError(error.message); }
      } finally { if (!cancelled) setAuthLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [loadData]);

  const establishSession = async session => { api.setToken(session.token); setUser(session.user); setAppError(''); await loadData(session.user); };
  const logout = async () => { try { await api.post('/api/auth/logout', {}); } catch { /* Clear local state even if the API is unavailable. */ } finally { api.setToken(null); setUser(null); setActivities([]); setSummary(null); setChallenges([]); setLeaderboard([]); setRewardData(null); setRecommendations([]); setAdminDashboard(null); setAnalytics(null); setCampusActivities([]); setUsers([]); setAppError(''); } };
  const performMutation = async operation => {
    setMutationLoading(true); setAppError('');
    try { return await operation(); }
    catch (error) { setAppError(error.message); throw error; }
    finally { setMutationLoading(false); }
  };
  const addActivity = entry => performMutation(async () => { const result = await api.post('/api/activities', entry); await loadData(user); return result; });
  const deleteActivity = id => performMutation(async () => { await api.delete('/api/activities/' + encodeURIComponent(id)); await loadData(user); });
  const joinChallenge = id => performMutation(async () => { await api.post('/api/challenges/' + encodeURIComponent(id) + '/join', {}); await loadData(user); });
  const completeChallenge = id => performMutation(async () => { await api.patch('/api/challenges/' + encodeURIComponent(id) + '/complete', {}); await loadData(user); });
  const createChallenge = details => performMutation(async () => { await api.post('/api/challenges', details); await loadData(user); });
  const sendAssistantMessage = message => api.post('/api/assistant/chat', { message });
  const updateProfile = async details => { const result = await api.patch('/api/auth/profile', details); setUser(result.user); return result; };
  const changePassword = async details => { const result = await api.post('/api/auth/change-password', details); api.setToken(result.token); setUser(result.user); return result; };
  const updateUserRole = async (id, role) => { await api.patch('/api/admin/users/' + encodeURIComponent(id) + '/role', { role }); await loadData(user); };

  return <BrowserRouter><Routes>
    <Route path="/login" element={<AuthPage key="login" onLogin={establishSession} authError={appError} />} />
    <Route path="/forgot-password" element={<AuthPage key="forgot" initialMode="forgot" />} />
    <Route path="/reset-password" element={<AuthPage key="reset" initialMode="reset" />} />
    <Route path="*" element={authLoading ? <LoadingScreen label="Checking your session" /> : <Shell user={user} onLogout={logout} activities={activities} summary={summary} onAdd={addActivity} onDeleteActivity={deleteActivity} points={rewardData?.points ?? user?.greenPoints ?? 0} challenges={challenges} onJoinChallenge={joinChallenge} onCompleteChallenge={completeChallenge} leaderboard={leaderboard} rewardData={rewardData} recommendations={recommendations} adminDashboard={adminDashboard} analytics={analytics} campusActivities={campusActivities} users={users} onCreateChallenge={createChallenge} onUpdateUserRole={updateUserRole} onUpdateProfile={updateProfile} onChangePassword={changePassword} loading={dataLoading || mutationLoading} appError={appError} onAssistantMessage={sendAssistantMessage} onRefresh={() => loadData(user)} />}/>
  </Routes></BrowserRouter>;
}

function LoadingScreen({ label = 'Loading EcoTrack' }) {
  return <main className="loading-screen" role="status"><span className="loading-spinner"/><p>{label}...</p></main>;
}

function Shell(props) {
  const { user, activities, summary, points, challenges, leaderboard, rewardData, recommendations, adminDashboard, analytics, campusActivities, users, loading, appError, onRefresh } = props;
  const location = useLocation();
  const navigate = useNavigate();
  const [today] = useState(() => new Date());
  const [loggingOut, setLoggingOut] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const handleLogout = async () => {
    if (loggingOut || !window.confirm('Are you sure you want to log out?')) return;
    setLoggingOut(true);
    await props.onLogout();
    navigate('/login', { replace: true });
  };
  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    const closeOnPointerDown = event => {
      if (!profileMenuRef.current?.contains(event.target)) setProfileMenuOpen(false);
    };
    const closeOnKeyDown = event => {
      if (event.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOnPointerDown);
    document.addEventListener('keydown', closeOnKeyDown);
    return () => {
      document.removeEventListener('pointerdown', closeOnPointerDown);
      document.removeEventListener('keydown', closeOnKeyDown);
    };
  }, [profileMenuOpen]);
  if (!user) return <Navigate to="/login" replace />;
  const title = nav.find(([path]) => path === location.pathname)?.[2] || 'Overview';
  const isStaff = ['admin', 'faculty'].includes(user.role);
  return <div className="app-shell"><aside className="sidebar">
    <a href="/" className="brand"><span className="brand-mark">e</span><span>ecotrack<small>CAMPUS SUSTAINABILITY</small></span></a>
    <div className="campus-switch"><span className="campus-dot"/> Campus Sustainability <Icon name="chevron" size={13} className="chevron"/></div>
    <div className="nav-label">WORKSPACE</div><nav>{nav.filter(([path]) => (path !== '/admin' || isStaff) && (path !== '/scanner' || user.role === 'student')).map(([path, icon, label]) => <NavLink key={path} to={path} end={path === '/'} title={label} className={({ isActive }) => 'nav-link ' + (isActive ? 'active' : '')}><span className="nav-icon"><Icon name={icon}/></span>{label}{label === 'Challenges' && <span className="nav-count">{challenges.length}</span>}</NavLink>)}</nav>
    <div className="sidebar-bottom"><div className="impact-card"><span className="impact-icon"><Icon name="leaf"/></span><strong>Small steps, big impact.</strong><p>Your actions add up across campus.</p><div className="impact-meter"><i style={{ width: Math.min(100, Math.round(points / 5)) + '%' }}/></div><small>{points.toLocaleString()} green points earned</small></div><div className="profile"><div className="avatar">{user.name?.split(' ').map(part => part[0]).join('').slice(0, 2) || 'U'}</div><Link className="profile-info" to="/account" aria-label="Open account settings"><strong>{user.name}</strong><small>{user.role} · {user.department || 'Campus'}</small></Link></div><button className="sidebar-logout" type="button" onClick={handleLogout} disabled={loggingOut} aria-label="Log out"><Icon name="logout" size={16}/><span>{loggingOut ? 'Signing out...' : 'Logout'}</span></button></div>
  </aside><main className="main-area"><header className="topbar"><div className="breadcrumbs">Workspace <span>/</span> <strong>{title}</strong></div><div className="top-actions"><span className="date-chip"><Icon name="clock" size={13}/> &nbsp;{new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(today)}</span><button className="icon-button" aria-label="Refresh campus data" onClick={onRefresh}><Icon name="chart" size={16}/></button><div className="profile-menu-wrap" ref={profileMenuRef}><button className="top-avatar profile-trigger" type="button" aria-label="Open account menu" aria-haspopup="menu" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen(open => !open)}>{user.name?.[0] || 'U'}</button>{profileMenuOpen && <div className="profile-dropdown" role="menu"><div className="profile-dropdown-user"><strong>{user.name}</strong><small>{user.email}</small></div><div className="profile-dropdown-divider"/><Link className="profile-menu-item" role="menuitem" to="/account" onClick={() => setProfileMenuOpen(false)}><Icon name="profile" size={15}/>Account Settings</Link><button className="profile-menu-item" role="menuitem" type="button" onClick={() => { setProfileMenuOpen(false); void handleLogout(); }} disabled={loggingOut}><Icon name="logout" size={15}/>{loggingOut ? 'Signing out...' : 'Logout'}</button></div>}</div></div></header><div className="page-wrap">
    {appError && <div className="api-alert" role="alert"><span>{appError}</span><button type="button" onClick={onRefresh}>Retry</button></div>}
    {loading && <div className="sync-status" role="status"><span className="loading-spinner small"/> Syncing your campus data...</div>}
    <Routes>
      <Route path="/" element={<Dashboard activities={activities} summary={summary} points={points} challenges={challenges} user={user}/>} />
      <Route path="/add-activity" element={<AddActivity onAdd={props.onAdd} loading={loading}/>} />
      <Route path="/scanner" element={user.role === 'student' ? <Suspense fallback={<LoadingScreen label="Preparing scanner"/>}><SmartScanner onSave={props.onAdd} loading={loading}/></Suspense> : <Navigate to="/" replace/>} />
      <Route path="/footprint" element={<Footprint activities={activities} summary={summary} onDelete={props.onDeleteActivity}/>} />
      <Route path="/recommendations" element={<Assistant recommendations={recommendations} onSend={props.onAssistantMessage}/>} />
      <Route path="/challenges" element={<Challenges challenges={challenges} onJoin={props.onJoinChallenge} onComplete={props.onCompleteChallenge} loading={loading} canParticipate={user.role === 'student'}/>} />
      <Route path="/leaderboard" element={<Leaderboard leaderboard={leaderboard}/>} />
      <Route path="/rewards" element={<Rewards rewardData={rewardData} points={points}/>} />
      <Route path="/account" element={<AccountSettings user={user} onUpdateProfile={props.onUpdateProfile} onChangePassword={props.onChangePassword}/>} />
      <Route path="/admin" element={isStaff ? <AdminDashboard dashboard={adminDashboard} analytics={analytics} campusActivities={campusActivities} users={users} user={user} onCreateChallenge={props.onCreateChallenge} onUpdateUserRole={props.onUpdateUserRole} loading={loading}/> : <Navigate to="/" replace/>} />
      <Route path="*" element={<Navigate to="/" replace/>}/>
    </Routes>
    <footer className="page-footer"><span>© 2026 EcoTrack Campus</span><span>Track today. Reduce tomorrow.</span></footer>
  </div></main></div>;
}

function PageHeading({ eyebrow = 'YOUR CAMPUS, A LITTLE GREENER', title, description, action }) { return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>; }
function StatCard({ label, value, unit, icon, tone, note }) { return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon name={icon} size={17}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}<span>{unit}</span></div><div className="stat-note">{note}</div></div>; }
function totalOf(activities) { return activities.reduce((sum, a) => sum + Number(a.emissions || 0), 0); }
function byCategory(activities) { return Object.keys(categoryMeta).map(key => ({ key, name: categoryMeta[key][0], amount: activities.filter(a => a.category === key).reduce((s, a) => s + Number(a.emissions || 0), 0), color: categoryMeta[key][2] })); }
function Dashboard({ activities, summary, points, challenges, user }) {
  const [now] = useState(() => new Date());
  const categories = byCategory(activities).map(category => ({ ...category, amount: summary?.categories?.[category.key]?.emissions ?? category.amount }));
  const total = summary?.total ?? totalOf(activities);
  const completedCount = challenges.filter(challenge => challenge.participation?.status === 'completed').length;
  const trend = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now); day.setDate(day.getDate() - 6 + index);
    const key = localDay(day);
    return { day: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(day), emissions: summary?.dailyEmissions?.[key] ?? activities.filter(item => String(item.date).slice(0, 10) === key).reduce((sum, item) => sum + Number(item.emissions || 0), 0) };
  }), [activities, now, summary?.dailyEmissions]);
  const nextChallenge = challenges.find(challenge => challenge.participation?.status !== 'completed');
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return <><PageHeading title={greeting + ', ' + (user?.name || 'there').split(' ')[0]} description="Here is your sustainability snapshot. Every choice counts." action={<NavLink to="/add-activity" className="button primary">+ Log an activity</NavLink>} />
    <div className="stats-grid"><StatCard label="Carbon footprint" value={money(total)} unit=" kg CO2e" icon="chart" tone="mint" note={activities.length ? 'Across your logged activities' : 'Log your first activity'} /><StatCard label="Green points" value={points.toLocaleString()} unit=" pts" icon="award" tone="gold" note="Keep up your eco streak" /><StatCard label="Activities logged" value={summary?.count ?? activities.length} icon="route" tone="blue" note="Your recorded activities" /><StatCard label="Challenges completed" value={completedCount} unit={' / ' + challenges.length} icon="flag" tone="peach" note="Self-reported achievements" /></div>
    <section className="impact-period-grid" aria-label="Carbon progress"><div className="impact-period"><span>Last 7 days</span><strong>{money(summary?.weeklyEmissions)} <small>kg CO2e</small></strong><small>{summary?.weeklyCount ?? 0} activities recorded</small></div><div className="impact-period"><span>{new Intl.DateTimeFormat('en', { month: 'long' }).format(now)} to date</span><strong>{money(summary?.monthlyEmissions)} <small>kg CO2e</small></strong><small>{summary?.monthlyCount ?? 0} activities recorded</small></div><div className="impact-period"><span>Carbon avoided</span><strong>{money(summary?.avoidedEmissions)} <small>kg CO2e</small></strong><small>Estimated from lower-impact choices · all time</small></div></section>
    <div className="dashboard-grid"><section className="panel trend-panel"><div className="panel-heading"><div><h2>Your footprint trend</h2><p>Daily emissions over the last 7 days</p></div><span className="soft-badge">kg CO2e</span></div><div className="chart-box"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend} margin={{ top: 12, right: 10, left: -22, bottom: 0 }}><defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#398766" stopOpacity={0.22}/><stop offset="95%" stopColor="#398766" stopOpacity={0.01}/></linearGradient></defs><CartesianGrid stroke="#edf1ed" vertical={false}/><XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#909a92', fontSize: 11 }}/><YAxis tickLine={false} axisLine={false} tick={{ fill: '#909a92', fontSize: 11 }}/><Tooltip formatter={value => [money(value) + ' kg CO2e', 'Emissions']}/><Area type="monotone" dataKey="emissions" stroke="#398766" strokeWidth={2.5} fill="url(#areaFill)"/></AreaChart></ResponsiveContainer></div><div className="chart-legend"><span><i className="legend-dot"/> Daily emissions</span><span>Lower is better</span></div></section>
    <section className="panel category-panel"><div className="panel-heading"><div><h2>Emissions by category</h2><p>Where your impact comes from</p></div><NavLink className="text-link" to="/footprint">View details</NavLink></div>{activities.length ? <><div className="donut-wrap"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={categories.filter(category => category.amount > 0)} dataKey="amount" nameKey="name" innerRadius={60} outerRadius={82} paddingAngle={4} stroke="none">{categories.map(category => <Cell key={category.key} fill={category.color}/>)}</Pie><Tooltip formatter={value => money(value) + ' kg CO2e'}/></PieChart></ResponsiveContainer><div className="donut-center"><strong>{money(total)}</strong><small>kg CO2e</small></div></div><div className="category-list">{categories.map(category => <div key={category.key} className="category-row"><span className="category-name"><i style={{ background: category.color }}/>{category.name}</span><strong>{money(category.amount)} <small>kg</small></strong></div>)}</div></> : <Empty title="No footprint data yet" text="Log an activity to see your emissions breakdown." link="/add-activity" label="Add an activity"/>}</section></div>
    <div className="dashboard-grid bottom-grid"><section className="panel recent-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Your latest sustainability log</p></div><NavLink className="text-link" to="/footprint">View history</NavLink></div>{activities.length ? <div className="activity-list">{activities.slice(0, 4).map(activity => <ActivityRow key={activity._id || activity.id} activity={activity}/>)}</div> : <Empty title="Your story starts here" text="Record an everyday choice to track its estimated impact." link="/add-activity" label="Log your first activity"/>}</section><section className="panel challenge-promo"><div className="panel-heading"><div><h2>One good thing</h2><p>A challenge for this week</p></div><span className="sparkle"><Icon name="sparkles"/></span></div>{nextChallenge ? <><div className="promo-art"><Icon name={nextChallenge.icon || 'flag'} size={22}/></div><h3>{nextChallenge.title}</h3><p>{nextChallenge.description}</p><div className="promo-meta"><span>Target: {nextChallenge.target}</span><span>{nextChallenge.points} points</span></div><NavLink className="button outline full" to="/challenges">Explore challenges</NavLink></> : <Empty title="No active challenges" text="Check back soon for new campus goals." link="/challenges" label="View challenges"/>}</section></div>
  </>;
}
function ActivityRow({ activity: a, onDelete, deleting = false }) { const meta = categoryMeta[a.category] || categoryMeta.transport; return <div className="activity-row"><div className="activity-row-icon" style={{ color:meta[2], background:`${meta[2]}16` }}><Icon name={meta[1]} size={16}/></div><div className="activity-row-main"><strong>{a.type}</strong><small>{meta[0]} · {a.quantity} {a.unit} · {new Date(a.date).toLocaleDateString()}</small></div><strong className={`activity-emissions ${a.emissions <= 0 ? 'negative' : ''}`}>{a.emissions > 0 ? '+' : ''}{money(a.emissions)} <small>kg</small></strong>{onDelete && <button type="button" className="activity-delete" onClick={onDelete} disabled={deleting} aria-label={`Delete ${a.type} activity`}>{deleting ? 'Deleting…' : 'Delete'}</button>}</div>; }
function Empty({ title, text, link, label }) { return <div className="empty-state"><div className="empty-icon"><Icon name="leaf"/></div><strong>{title}</strong><p>{text}</p>{link && <NavLink className="text-link" to={link}>{label} →</NavLink>}</div>; }

function AddActivity({ onAdd, loading }) {
  const [category, setCategory] = useState('transport');
  const [type, setType] = useState('Walking');
  const [quantity, setQuantity] = useState('');
  const [date, setDate] = useState(localDay());
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const types = Object.keys(factors[category]);
  const unit = category === 'transport' ? 'km' : category === 'electricity' ? 'kWh' : category === 'food' ? 'meal' : 'kg';
  const factor = factors[category][type] || 0;
  const emissions = Number(quantity || 0) * factor;
  const selectCategory = nextCategory => { setCategory(nextCategory); setType(Object.keys(factors[nextCategory])[0]); setSaved(false); };
  const submit = async event => {
    event.preventDefault(); setError(''); setSaved(false);
    const amount = Number(quantity);
    if (!Number.isFinite(amount) || amount <= 0) { setError('Enter an amount greater than zero.'); return; }
    setSaving(true);
    try {
      await onAdd({ category, type, quantity: amount, unit, date, description: description.trim(), factor });
      setSaved(true); setQuantity(''); setDescription('');
    } catch (submitError) { setError(submitError.message); }
    finally { setSaving(false); }
  };
  return <><PageHeading eyebrow="MAKE YOUR IMPACT VISIBLE" title="Log an activity" description="Record an everyday choice to estimate its environmental impact."/><div className="form-layout"><form className="panel activity-form" onSubmit={submit}><div className="form-section-title"><span>01</span><div><h2>What did you do?</h2><p>Choose a category and activity type.</p></div></div><label className="field-label">Activity category</label><div className="choice-grid">{Object.entries(categoryMeta).map(([key, [label, icon]]) => <button type="button" key={key} onClick={() => selectCategory(key)} className={'choice-card ' + (category === key ? 'selected' : '')}><Icon name={icon} size={18}/>{label}{category === key && <b>Selected</b>}</button>)}</div><label className="field-label" htmlFor="activity-type">Activity type</label><select id="activity-type" value={type} onChange={event => setType(event.target.value)}>{types.map(item => <option key={item}>{item}</option>)}</select><div className="field-row"><div><label className="field-label" htmlFor="quantity">Amount ({unit})</label><div className="input-unit"><input id="quantity" type="number" min="0.01" step="any" placeholder="e.g. 4.5" value={quantity} onChange={event => setQuantity(event.target.value)} required/><span>{unit}</span></div></div><div><label className="field-label" htmlFor="activity-date">Date</label><input id="activity-date" type="date" max={localDay()} value={date} onChange={event => setDate(event.target.value)} required/></div></div><label className="field-label" htmlFor="description">Note <span className="optional">OPTIONAL</span></label><textarea id="description" rows="3" maxLength="160" placeholder="Add context for this activity." value={description} onChange={event => setDescription(event.target.value)}/><div className="calculation"><div><span>Estimated footprint</span><small>{quantity || '0'} {unit} x {factor} kg CO2e per {unit}</small></div><strong className={emissions <= 0 ? 'negative' : ''}>{money(emissions)} <small>kg CO2e</small></strong></div><button className="button primary submit-button" type="submit" disabled={saving || loading}>{saving ? 'Saving...' : 'Save activity'}</button>{error && <div className="form-error" role="alert">{error}</div>}{saved && <div className="success-message" role="status">Activity saved. Your totals have been updated.</div>}</form><aside className="form-aside"><div className="aside-leaf"><Icon name="leaf" size={16}/></div><div className="eyebrow">HOW IT WORKS</div><h3>Your activity, translated into impact.</h3><p>The amount is multiplied by an illustrative emission factor to estimate your carbon footprint.</p><div className="formula">Amount x emission factor = impact</div><div className="notice"><strong>About these estimates</strong><p>These prototype factors are illustrative and are not verified measurements.</p></div></aside></div></>;
}

function Footprint({ activities, summary, onDelete }) {
  const [today] = useState(() => new Date());
  const [deletingId, setDeletingId] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const total = summary?.total ?? totalOf(activities);
  const removeActivity = async activity => {
    const id=activity._id||activity.id;
    if(!id||!window.confirm('Delete this activity from your history?'))return;
    setDeletingId(id);setDeleteError('');
    try{await onDelete(id);}catch(error){setDeleteError(error.message);}finally{setDeletingId('');}
  };
  const categories = byCategory(activities).map(category => ({ ...category, amount: summary?.categories?.[category.key]?.emissions ?? category.amount }));
  const days = Array.from({ length: 14 }, (_, i) => { const date = new Date(today); date.setDate(date.getDate() - 13 + i); const key = localDay(date); return { day: new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' }).format(date), amount: summary?.dailyEmissions?.[key] ?? activities.filter(activity => String(activity.date).slice(0, 10) === key).reduce((sum, activity) => sum + Number(activity.emissions || 0), 0) }; });
  return <><PageHeading eyebrow="YOUR PERSONAL IMPACT" title="My footprint" description="Understand your environmental impact, one activity at a time."/><div className="stats-grid three-stats"><StatCard label="Total emissions" value={money(total)} unit=" kg CO₂e" icon="chart" tone="mint" note="Net of recorded reductions"/><StatCard label="Activities tracked" value={summary?.count ?? activities.length} icon="route" tone="blue" note="All-time activity log"/><StatCard label="Avoided emissions" value={money(summary?.avoidedEmissions ?? activities.filter(a=>a.emissions<0).reduce((s,a)=>s-a.emissions,0))} unit=" kg" icon="sparkles" tone="gold" note="From lower-impact choices"/></div><div className="dashboard-grid footprint-grid"><section className="panel trend-panel"><div className="panel-heading"><div><h2>Your footprint over time</h2><p>Daily net emissions · last 14 days</p></div></div><div className="chart-box tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={days} margin={{ top:15, right:10, left:-22, bottom:0 }}><CartesianGrid stroke="#edf1ed" vertical={false}/><XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill:'#909a92', fontSize:10 }}/><YAxis tickLine={false} axisLine={false} tick={{ fill:'#909a92', fontSize:11 }}/><Tooltip formatter={v=>`${money(v)} kg CO₂e`}/><Bar dataKey="amount" fill="#5a9c7c" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></section><section className="panel category-panel"><div className="panel-heading"><div><h2>Category breakdown</h2><p>Estimated emissions by source</p></div></div>{categories.map(c=><div className="breakdown-item" key={c.key}><div className="breakdown-top"><span><i style={{background:c.color}}/>{c.name}</span><strong>{money(c.amount)} <small>kg CO₂e</small></strong></div><div className="progress-track"><i style={{width:`${total ? Math.max(2,Math.min(100,c.amount/total*100)) : 0}%`,background:c.color}}/></div></div>)}<div className="factor-disclaimer">Note: Emission factors are illustrative prototype estimates.</div></section></div><section className="panel log-panel"><div className="panel-heading"><div><h2>Activity history</h2><p>{summary?.count ?? activities.length} activities recorded. Showing up to the latest 500.</p></div><NavLink to="/add-activity" className="button outline small-button">+ Log activity</NavLink></div>{deleteError && <div className="form-error" role="alert">{deleteError}</div>}{activities.length ? activities.map(a=><ActivityRow key={a._id || a.id} activity={a} onDelete={()=>removeActivity(a)} deleting={deletingId===(a._id||a.id)}/>) : <Empty title="No activities to show" text="Start tracking to build your personal footprint history." link="/add-activity" label="Add first activity"/>}</section></>;
}

function Assistant({ recommendations, onSend }) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const topRecommendation = [...recommendations].sort((a, b) => b.emissions - a.emissions)[0];
  const send = async value => {
    const question = (value || input).trim();
    if (!question || sending) return;
    setMessages(current => [...current, { role: 'user', text: question }]);
    setInput(''); setSending(true); setError('');
    try {
      const response = await onSend(question);
      if (!response.answer) throw new Error('The assistant returned an empty response.');
      setMessages(current => [...current, { role: 'assistant', text: response.answer }]);
    } catch (sendError) { setError(sendError.message); }
    finally { setSending(false); }
  };
  return <><PageHeading eyebrow="YOUR PERSONAL ECO GUIDE" title="Eco assistant" description="Ask a question about your footprint, sustainable habits, or campus challenges."/><div className="assistant-layout"><section className="panel chat-panel"><div className="chat-head"><div className="assistant-avatar"><Icon name="sparkles"/></div><div><strong>EcoTrack assistant</strong><small><i/> Replies are provided by the campus API</small></div><span className="beta-badge">API</span></div><div className="chat-messages" aria-live="polite">{messages.length ? messages.map((message, index) => <div key={index} className={'message ' + message.role}><div className="message-avatar">{message.role === 'assistant' ? <Icon name="sparkles" size={13}/> : 'You'}</div><div className="message-bubble">{message.text}</div></div>) : <div className="assistant-empty"><strong>What would you like to know?</strong><p>Your messages are sent to the signed-in EcoTrack API.</p></div>}{sending && <div className="message assistant"><div className="message-avatar"><Icon name="sparkles" size={13}/></div><div className="message-bubble" role="status">Waiting for the campus assistant...</div></div>}</div>{error && <div className="form-error" role="alert">{error}</div>}<div className="prompt-row">{['How can I lower my footprint?','Give me a food tip','What challenge should I try?'].map(prompt => <button type="button" key={prompt} disabled={sending} onClick={() => send(prompt)}>{prompt}</button>)}</div><form className="chat-input" onSubmit={event => { event.preventDefault(); send(); }}><input value={input} onChange={event => setInput(event.target.value)} maxLength={1000} placeholder="Ask about your footprint, habits, or campus..."/><button className="send-button" aria-label="Send message" disabled={sending || !input.trim()}>Send</button></form><div className="chat-disclaimer">Gemini handles sustainability questions when configured. If unavailable, the existing rule-based answers remain available. Account and activity records are not sent to Gemini.</div></section><aside className="assistant-side"><div className="panel focus-card"><div className="eyebrow">YOUR TOP RECORDED CATEGORY</div><div className="focus-icon"><Icon name={categoryMeta[topRecommendation?.category]?.[1] || 'sparkles'} size={20}/></div><h3>{topRecommendation ? categoryMeta[topRecommendation.category]?.[0] || topRecommendation.category : 'No recommendations yet'}</h3><p>{topRecommendation ? topRecommendation.suggestion : 'Recommendations will appear after activity is recorded.'}</p></div><div className="panel quick-ideas"><h3>Try asking</h3>{['What does my footprint mean?','How can I travel greener?','Suggest a lower-impact meal'].map(prompt => <button type="button" key={prompt} disabled={sending} onClick={() => send(prompt)}>{prompt}<span>Ask</span></button>)}</div></aside></div></>;
}

function Challenges({ challenges, onJoin, onComplete, loading, canParticipate }) {
  const [processing, setProcessing] = useState('');
  const [error, setError] = useState('');
  const completedCount = challenges.filter(challenge => challenge.participation?.status === 'completed').length;
  const act = async (id, callback) => {
    setProcessing(id); setError('');
    try { await callback(id); }
    catch (actionError) { setError(actionError.message); }
    finally { setProcessing(''); }
  };
  return <><PageHeading eyebrow="MAKE GOOD HABITS STICK" title="Green challenges" description="Join a campus goal, record your progress, and earn points." action={<span className="soft-badge">{completedCount} of {challenges.length} completed</span>}/>{error && <div className="form-error" role="alert">{error}</div>}{challenges.length === 0 ? <Empty title="No active challenges" text="There are no active campus challenges at the moment."/> : <div className="challenge-grid">{challenges.map((challenge, index) => { const status = challenge.participation?.status; const joined = Boolean(challenge.participation); const completed = status === 'completed'; return <article className={'challenge-card ' + (completed ? 'is-done' : '')} key={challenge.id}><div className="challenge-card-top"><span className={'challenge-art art-' + (index % 4)}><Icon name={challenge.icon || 'flag'} size={19}/></span><span className="points-pill">{challenge.points} points</span></div><div className="challenge-status">{completed ? 'COMPLETED' : joined ? 'IN PROGRESS' : 'OPEN'}</div><h3>{challenge.title}</h3><p>{challenge.description}</p><div className="challenge-target"><span>Target</span><strong>{challenge.target}</strong><span className="duration">{challenge.duration || challenge.days || 7} days</span></div>{completed ? <button disabled className="button done-button">Completed</button> : !canParticipate ? <p className="self-report-note">Student participation is required to join this challenge.</p> : joined ? <button disabled={loading || processing === challenge.id} onClick={() => act(challenge.id, onComplete)} className="button primary full">{processing === challenge.id ? 'Saving...' : 'Mark complete'}</button> : <button disabled={loading || processing === challenge.id} onClick={() => act(challenge.id, onJoin)} className="button outline full">{processing === challenge.id ? 'Joining...' : 'Join challenge'}</button>}</article>; })}</div>}<div className="self-report-note">Challenge completion is self-reported. The server awards each challenge reward once.</div></>;
}

function Leaderboard({ leaderboard }) {
  const topThree = leaderboard.slice(0, 3);
  return <><PageHeading eyebrow="CAMPUS, IN GOOD COMPANY" title="Leaderboard" description="Campus rankings are based on registered students and earned points."/><div className="leader-hero"><div className="leader-copy"><div className="eyebrow">GREEN POINTS FOR STUDENTS</div><h2>Progress is better<br/>when it is shared.</h2><p>Your sustainable actions move our campus community forward.</p><div className="leader-total"><strong>{leaderboard.length}</strong><span>students<br/>on the board</span></div></div>{topThree.length > 0 && <div className="podium">{topThree.map((student, index) => <div className={'podium-person place-' + (index + 1)} key={student.rank}><div className="podium-avatar">{student.name?.split(' ').map(part => part[0]).join('').slice(0, 2)}<span><Icon name={index === 0 ? 'trophy' : 'award'} size={12}/></span></div><strong>{student.name?.split(' ')[0]}</strong><small>{student.points} points</small><div className="podium-block">{index + 1}</div></div>)}</div>}</div><section className="panel leaderboard-panel"><div className="panel-heading"><div><h2>Campus rankings</h2><p>Scores are refreshed from the server.</p></div><span className="soft-badge">Registered students</span></div>{leaderboard.length ? leaderboard.map(student => <div className={'rank-row ' + (student.isMe ? 'is-you' : '')} key={student.rank}><div className={'rank-number ' + (student.rank <= 3 ? 'rank-' + student.rank : '')}>{String(student.rank).padStart(2, '0')}</div><div className="rank-avatar">{student.name?.split(' ').map(part => part[0]).join('').slice(0, 2)}</div><div className="rank-name"><strong>{student.name}{student.isMe && <span>YOU</span>}</strong><small>{student.department || 'Campus community'}</small></div><div className="rank-progress"><div><i style={{ width: Math.max(4, student.points / Math.max(1, leaderboard[0]?.points || 1) * 100) + '%' }}/></div></div><strong className="rank-points">{Number(student.points || 0).toLocaleString()} <small>pts</small></strong></div>) : <Empty title="No students ranked yet" text="Rankings will appear when students earn green points."/>}</section></>;
}

function Rewards({ points, rewardData }) {
  const badges = rewardData?.badges || [];
  const history = rewardData?.history || [];
  const nextBadge = badges.find(badge => !badge.unlocked);
  return <><PageHeading eyebrow="YOUR PROGRESS, CELEBRATED" title="Points and rewards" description="Your points and reward history are synced with your account."/><section className="rewards-hero"><div><div className="eyebrow">YOUR GREEN BALANCE</div><div className="points-large">{Number(points || 0).toLocaleString()} <span>pts</span></div><p>Keep showing up. It all adds up.</p></div><div className="reward-stamp"><Icon name="award" size={25}/><small>GREEN<br/>POINTS</small></div><div className="next-reward">{nextBadge ? <><span>NEXT MILESTONE</span><strong>{nextBadge.name} · {nextBadge.points} points</strong><div className="progress-track"><i style={{ width: Math.min(100, points / Math.max(1, nextBadge.points) * 100) + '%' }}/></div><small>{Math.max(0, nextBadge.points - points)} points to go</small></> : <><span>ALL MILESTONES UNLOCKED</span><strong>Thank you for supporting campus sustainability.</strong></>}</div></section><div className="eyebrow section-eyebrow">MILESTONE BADGES</div>{badges.length ? <div className="badge-grid">{badges.map((badge, index) => <div className={'badge-card ' + (badge.unlocked ? 'unlocked' : '')} key={badge.name}><div className={'badge-icon badge-' + (index % 3)}><Icon name={index === 0 ? 'seedling' : index === 1 ? 'leaf' : 'globe'} size={21}/></div><div><span className="badge-status">{badge.unlocked ? 'UNLOCKED' : 'LOCKED'}</span><h3>{badge.name}</h3><p>Earn {badge.points} green points</p></div><strong className="badge-score">{badge.points}<small>pts</small></strong></div>)}</div> : <div className="panel"><Empty title="Rewards are unavailable" text="The server did not return reward milestones."/></div>}<section className="panel"><div className="panel-heading"><div><h2>Reward history</h2><p>Points awarded to your account.</p></div><span className="soft-badge">{history.length} records</span></div>{history.length ? history.map(reward => <div className="reward-history" key={reward._id}><span className="history-icon"><Icon name={reward.source === 'challenge' ? 'flag' : 'leaf'}/></span><div><strong>{reward.name}</strong><small>{reward.source} reward · {new Date(reward.awardedAt).toLocaleDateString()}</small></div><b>+{reward.points} pts</b></div>) : <Empty title="No rewards earned yet" text="Eligible activities and completed challenges appear here."/>}</section></>;
}

function AccountSettings({ user, onUpdateProfile, onChangePassword }) {
  const [profile, setProfile] = useState({ name: user.name || '', department: user.department || '' });
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const saveProfile = async event => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try { await onUpdateProfile(profile); setNotice('Profile updated successfully.'); }
    catch (saveError) { setError(saveError.message); }
    finally { setBusy(false); }
  };
  const savePassword = async event => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    if (password.newPassword !== password.confirmPassword) { setBusy(false); setError('The new passwords do not match.'); return; }
    try { const result = await onChangePassword({ currentPassword: password.currentPassword, newPassword: password.newPassword }); setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' }); setNotice(result.message); }
    catch (saveError) { setError(saveError.message); }
    finally { setBusy(false); }
  };
  return <><PageHeading title="Account settings" description="Review your account details and keep your password up to date."/><div className="account-grid">
    <form className="panel account-form" onSubmit={saveProfile}><div className="panel-heading"><div><h2>Profile details</h2><p>Your campus account information.</p></div></div><label className="field-label" htmlFor="profile-name">Full name</label><input id="profile-name" required maxLength={100} value={profile.name} onChange={event => setProfile({ ...profile, name: event.target.value })}/><label className="field-label" htmlFor="profile-email">Email address</label><input id="profile-email" value={user.email} readOnly/><label className="field-label" htmlFor="profile-department">Department</label><input id="profile-department" maxLength={80} value={profile.department} onChange={event => setProfile({ ...profile, department: event.target.value })}/><div className="account-meta"><span>Account role</span><strong>{user.role}</strong></div><button className="button primary" disabled={busy}>Save profile</button></form>
    <form className="panel account-form" onSubmit={savePassword}><div className="panel-heading"><div><h2>Change password</h2><p>Changing it signs out your other sessions.</p></div></div><label className="field-label" htmlFor="current-password">Current password</label><input id="current-password" type="password" autoComplete="current-password" required maxLength={128} value={password.currentPassword} onChange={event => setPassword({ ...password, currentPassword: event.target.value })}/><label className="field-label" htmlFor="new-password">New password</label><input id="new-password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password.newPassword} onChange={event => setPassword({ ...password, newPassword: event.target.value })}/><label className="field-label" htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password.confirmPassword} onChange={event => setPassword({ ...password, confirmPassword: event.target.value })}/><button className="button primary" disabled={busy}>Change password</button></form>
  </div>{error && <div className="form-error" role="alert">{error}</div>}{notice && <div className="success-message" role="status">{notice}</div>}</>;
}

function AdminDashboard({ dashboard, analytics, campusActivities, users, user, onCreateChallenge, onUpdateUserRole, loading }) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', target: '', duration: 7, points: 50 });
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  
  const categories = (dashboard?.categories || []).map(value => ({ key: value._id, name: categoryMeta[value._id]?.[0] || value._id, amount: Number(value.emissions || 0), color: categoryMeta[value._id]?.[2] || '#7b9b80' }));
  const create = async event => {
    event.preventDefault(); setError(''); setSaved(false);
    try {
      await onCreateChallenge({ ...form, duration: Number(form.duration), points: Number(form.points) });
      setForm({ title: '', description: '', target: '', duration: 7, points: 50 }); setShowForm(false); setSaved(true);
    } catch (createError) { setError(createError.message); }
  };
  return <><PageHeading eyebrow="CAMPUS SUSTAINABILITY" title="Campus insights" description="Review campus activity, emissions, and participation." action={user?.role === 'admin' && <button className="button primary" onClick={() => setShowForm(value => !value)}>{showForm ? 'Cancel' : 'Create challenge'}</button>}/>
    {saved && <div className="success-message" role="status">Challenge published successfully.</div>}
    {user?.role === 'admin' && showForm && <form className="panel create-challenge" onSubmit={create}><div className="panel-heading"><div><h2>Create a campus challenge</h2><p>Give your community a clear next step.</p></div></div><div className="field-row"><div><label className="field-label" htmlFor="challenge-title">Title</label><input id="challenge-title" required maxLength="48" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })}/></div><div><label className="field-label" htmlFor="challenge-target">Target</label><input id="challenge-target" required maxLength="36" value={form.target} onChange={event => setForm({ ...form, target: event.target.value })}/></div></div><label className="field-label" htmlFor="challenge-description">Description</label><textarea id="challenge-description" required maxLength="180" rows="2" value={form.description} onChange={event => setForm({ ...form, description: event.target.value })}/><div className="field-row"><div><label className="field-label" htmlFor="challenge-days">Duration (days)</label><input id="challenge-days" type="number" min="1" max="90" value={form.duration} onChange={event => setForm({ ...form, duration: event.target.value })}/></div><div><label className="field-label" htmlFor="challenge-points">Green points</label><input id="challenge-points" type="number" min="1" max="500" value={form.points} onChange={event => setForm({ ...form, points: event.target.value })}/></div></div><button className="button primary" disabled={loading}>Publish challenge</button>{error && <div className="form-error" role="alert">{error}</div>}</form>}
    <div className="stats-grid"><StatCard label="Registered users" value={dashboard?.users ?? '—'} icon="building" tone="mint" note={`${dashboard?.students ?? 0} students in the campus database`}/><StatCard label="Campus emissions" value={money(dashboard?.totalEmissions)} unit=" kg CO2e" icon="chart" tone="peach" note="From recorded activities"/><StatCard label="Activities logged" value={dashboard?.activityCount ?? '—'} icon="route" tone="blue" note="Campus-wide records"/><StatCard label="Challenge completions" value={dashboard?.completedChallenges ?? '—'} icon="flag" tone="gold" note="Recorded by participants"/></div>
    <div className="dashboard-grid admin-grid"><section className="panel"><div className="panel-heading"><div><h2>Estimated emissions</h2><p>Campus activity by category</p></div><span className="soft-badge">kg CO2e</span></div>{categories.length ? categories.map(category => <div className="breakdown-item" key={category.key}><div className="breakdown-top"><span><i style={{ background: category.color }}/>{category.name}</span><strong>{money(category.amount)} <small>kg</small></strong></div></div>) : <Empty title="No activity data yet" text="Campus emissions will appear when activities are recorded."/>}</section><section className="panel"><div className="panel-heading"><div><h2>Participation snapshot</h2><p>Student community engagement</p></div></div><div className="engagement-number">{dashboard?.students ? Math.round((dashboard.activeParticipants || 0) / dashboard.students * 100) : 0}<small>%</small></div><p className="muted-note">Students who have logged at least one activity</p><div className="progress-track engagement-track"><i style={{ width: `${dashboard?.students ? Math.min(100, (dashboard.activeParticipants || 0) / dashboard.students * 100) : 0}%` }}/></div><div className="engagement-detail"><span>Participating students</span><strong>{dashboard?.activeParticipants ?? '—'} / {dashboard?.students ?? '—'}</strong></div></section></div>
    <section className="panel admin-activity-panel"><div className="panel-heading"><div><h2>Recent campus activities</h2><p>Latest 12 of up to 200 records</p></div></div>{campusActivities.length ? <div className="campus-activity-list">{campusActivities.slice(0, 12).map(activity => <div className="campus-activity-row" key={activity._id}><div><strong>{activity.type}</strong><small>{activity.category} · {activity.user?.department || 'Campus'}</small></div><div className="campus-activity-user"><strong>{activity.user?.name || 'Campus member'}</strong><small>{new Date(activity.date).toLocaleDateString()}</small></div><strong className={activity.emissions < 0 ? 'negative' : ''}>{money(activity.emissions)} <small>kg CO2e</small></strong></div>)}</div> : <Empty title="No campus activities yet" text="Student activity records will appear here."/>}</section>
    {user?.role === 'admin' && <section className="panel admin-users"><div className="panel-heading"><div><h2>Registered community</h2><p>Manage roles for campus accounts.</p></div><span className="soft-badge">{users.length} members</span></div>{users.length ? users.map(member => <AdminUserRow key={member._id} member={member} currentUser={user} onChangeRole={onUpdateUserRole}/>) : <Empty title="No community accounts found" text="Registered accounts will appear here."/>}</section>}
    {analytics && <div className="admin-factor-note">Analytics include {analytics.daily?.length || 0} days of recent activity and {analytics.participation?.length || 0} participation statuses.</div>}
  </>;
}

function AdminUserRow({ member, currentUser, onChangeRole }) {
  const [role, setRole] = useState(member.role);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const update = async event => {
    const nextRole = event.target.value; setRole(nextRole); setSaving(true); setError('');
    try { await onChangeRole(member._id, nextRole); }
    catch (updateError) { setRole(member.role); setError(updateError.message); }
    finally { setSaving(false); }
  };
  return <div className="admin-user-entry"><div className="rank-row"><div className="rank-avatar">{member.name?.split(' ').map(part => part[0]).join('').slice(0, 2)}</div><div className="rank-name"><strong>{member.name}</strong><small>{member.email} · {member.department || 'Campus'}</small></div><strong className="rank-points">{Number(member.greenPoints || 0).toLocaleString()} <small>pts</small></strong></div><label className="sr-only" htmlFor={`member-role-${member._id}`}>Role for {member.name}</label><select id={`member-role-${member._id}`} className="role-select" value={role} onChange={update} disabled={saving || String(member._id) === String(currentUser.id)}><option value="student">Student</option><option value="faculty">Faculty</option><option value="admin">Admin</option></select>{saving && <small role="status">Saving role…</small>}{error && <small className="role-error" role="alert">{error}</small>}</div>;
}

function AuthPage({ onLogin, authError, initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '', department: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') || '');
  const navigate = useNavigate();
  const updateForm = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));

  const submit = async event => {
    event.preventDefault(); setError(''); setNotice('');
    if (mode === 'register' && form.password.length < 8) { setError('Use at least 8 characters for your password.'); return; }
    if (mode === 'register' && !form.name.trim()) { setError('Enter your name to create an account.'); return; }
    if (mode === 'forgot' && !/^\S+@\S+\.\S+$/.test(form.email.trim())) { setError('Enter a valid email address.'); return; }
    if (mode === 'reset' && !resetToken) { setError('This reset link is invalid or incomplete. Request a new password reset link.'); return; }
    if (mode === 'reset' && form.password.length < 8) { setError('Use at least 8 characters for your password.'); return; }
    if (mode === 'reset' && form.password !== form.confirmPassword) { setError('The passwords do not match.'); return; }

    setBusy(true);
    try {
      if (mode === 'forgot') {
        const result = await api.post('/api/auth/password/forgot', { email: form.email.trim().toLowerCase() });
        setNotice(result.message);
      } else if (mode === 'reset') {
        const result = await api.post('/api/auth/password/reset', { token: resetToken, password: form.password });
        window.history.replaceState(null, '', window.location.pathname);
        setNotice(result.message); setMode('reset-complete');
      } else {
        const credentials = mode === 'login'
          ? { email: form.email.trim().toLowerCase(), password: form.password }
          : { name: form.name.trim(), email: form.email.trim().toLowerCase(), password: form.password, department: form.department.trim() };
        const session = await api.post(`/api/auth/${mode}`, credentials);
        await onLogin(session); navigate('/', { replace: true });
      }
    } catch (submitError) { setError(submitError.message); }
    finally { setBusy(false); }
  };

  const heading = mode === 'login' ? 'Welcome back' : mode === 'register' ? 'Join your campus' : mode === 'forgot' ? 'Reset your password' : mode === 'reset-complete' ? 'Password updated' : 'Choose a new password';
  const description = mode === 'login' ? 'Sign in to keep your green momentum going.' : mode === 'register' ? 'Create an account and start tracking your impact.' : mode === 'forgot' ? 'Enter your registered email address and we will send a reset link if an account matches.' : mode === 'reset-complete' ? 'Your password has been updated successfully.' : 'Choose a new password for your EcoTrack account.';
  return <div className="auth-screen"><div className="auth-visual"><a className="brand auth-brand" href="/"><span className="brand-mark">e</span><span>ecotrack<small>CAMPUS SUSTAINABILITY</small></span></a><div className="auth-copy"><div className="eyebrow">A GREENER CAMPUS STARTS HERE</div><h1>Track today.<br/><em>Reduce tomorrow.</em></h1><p>Small choices, shared by many, can change the way our campus cares for the planet.</p><div className="auth-stat"><span><Icon name="sparkles"/></span><div><strong>Make your impact visible.</strong><small>One day, one choice, one greener campus.</small></div></div></div><div className="auth-landscape"><span><Icon name="tree" size={90}/></span><span><Icon name="leaf" size={72}/></span><span><Icon name="tree" size={90}/></span><span><Icon name="leaf" size={72}/></span></div><div className="auth-copyright">CAMPUS SUSTAINABILITY</div></div><div className="auth-form-area"><form className="auth-form" onSubmit={submit}><div className="eyebrow">WELCOME TO ECOTRACK</div><h2>{heading}</h2><p>{description}</p>
    {mode === 'register' && <><label className="field-label" htmlFor="auth-name">Full name</label><input id="auth-name" name="name" autoComplete="name" required value={form.name} onChange={updateForm} placeholder="Your name"/><label className="field-label" htmlFor="auth-department">Department <span className="optional">OPTIONAL</span></label><input id="auth-department" name="department" value={form.department} onChange={updateForm} placeholder="e.g. Environmental Studies"/><small className="role-note">Student accounts can register here. Contact an administrator for faculty or admin access.</small></>}
    {['login', 'register', 'forgot'].includes(mode) && <><label className="field-label" htmlFor="auth-email">{mode === 'forgot' ? 'Registered email address' : 'Campus email'}</label><input id="auth-email" name="email" type="email" required autoComplete="email" value={form.email} onChange={updateForm} placeholder="you@campus.edu"/></>}
    {['login', 'register', 'reset'].includes(mode) && <><label className="field-label" htmlFor="auth-password">{mode === 'reset' ? 'New password' : 'Password'}</label><input id="auth-password" name="password" type="password" required minLength={mode === 'login' ? 1 : 8} maxLength={128} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={updateForm} placeholder={mode === 'login' ? 'Your password' : 'At least 8 characters'}/>{mode === 'login' && <div className="forgot-password-row"><Link className="forgot-password-link" to="/forgot-password">Forgot password?</Link></div>}{mode === 'reset' && <><label className="field-label" htmlFor="auth-confirm-password">Confirm new password</label><input id="auth-confirm-password" name="confirmPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={form.confirmPassword} onChange={updateForm} placeholder="Enter the new password again"/></>}</>}
    {mode === 'reset' && !resetToken && <div className="form-error" role="alert">This reset link is invalid or incomplete. <Link to="/forgot-password">Request a new link</Link>.</div>}
    {(error || (mode === 'login' ? authError : '')) && <div className="form-error" role="alert">{error || authError}</div>}{notice && <div className="success-message" role="status">{notice}</div>}
    {mode !== 'reset-complete' ? <button className="button primary full auth-submit" disabled={busy || (mode === 'reset' && !resetToken)}>{busy ? mode === 'forgot' ? 'Requesting link...' : mode === 'reset' ? 'Updating password...' : 'Connecting...' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Update password'}</button> : <Link className="button primary full auth-submit auth-link-button" to="/login">Return to sign in</Link>}
    <div className="auth-switch">{mode === 'register' ? <>Already have an account? <button type="button" onClick={() => { setMode('login'); setError(''); setNotice(''); }}>Sign in</button></> : mode === 'login' ? <>New to EcoTrack? <button type="button" onClick={() => { setMode('register'); setError(''); setNotice(''); }}>Create an account</button></> : mode === 'forgot' ? <>Remembered your password? <Link to="/login">Sign in</Link></> : mode === 'reset-complete' ? null : <Link to="/forgot-password">Request a new reset link</Link>}</div><div className="auth-prototype">Your account is securely verified by the EcoTrack campus API.</div></form><div className="auth-bottom">By continuing, you are helping build a more sustainable campus.</div></div></div>;
}
export default App;

