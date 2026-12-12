import { NavLink } from "react-router-dom";

const links = [
  { name: "Dashboard", path: "/", icon: "🏠" },
  { name: "Add Activity", path: "/add-activity", icon: "➕" },
  { name: "My Footprint", path: "/footprint", icon: "📊" },
  { name: "AI Eco Assistant", path: "/recommendations", icon: "🤖" },
  { name: "Green Challenges", path: "/challenges", icon: "🌱" },
  { name: "Leaderboard", path: "/leaderboard", icon: "🏆" },
  { name: "My Rewards", path: "/rewards", icon: "🎖️" },
  { name: "Admin Dashboard", path: "/admin", icon: "🏢" }
];

function Sidebar() {
  return (
    <aside className="sidebar">
      <h2>🌱 EcoTrack</h2>
      <p>Campus Sustainability</p>

      <nav>
        {links.map((link) => (
          <NavLink
            key={link.path}
            to={link.path}
            end={link.path === "/"}
          >
            {link.icon} {link.name}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        Track Today. Reduce Tomorrow.
      </div>
    </aside>
  );
}

export default Sidebar;