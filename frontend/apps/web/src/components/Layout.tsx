import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">EventBook</Link>
        <nav className="nav">
          <NavLink to="/" end>Events</NavLink>
          {user && <NavLink to="/my-bookings">My Bookings</NavLink>}
          {isAdmin && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        <div className="nav-right">
          {user ? (
            <>
              <span className="user-chip">{user.name} <small>({user.role})</small></span>
              <button className="btn btn-ghost" onClick={() => { logout(); nav("/login"); }}>Logout</button>
            </>
          ) : (
            <>
              <Link className="btn btn-ghost" to="/login">Login</Link>
              <Link className="btn btn-primary" to="/register">Sign up</Link>
            </>
          )}
        </div>
      </header>
      <main className="main">{children}</main>
      <footer className="footer">Event Ticket Booking System</footer>
    </div>
  );
}
