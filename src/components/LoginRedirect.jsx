import React from "react";
import { Navigate, useLocation } from "react-router-dom";

// Sends a visitor who is not signed in to the login page, remembering the page
// they asked for so they land back on it after signing in.
export default function LoginRedirect() {
  const location = useLocation();
  const target = location.pathname + location.search;
  const to =
    target && target !== "/" ? `/login?returnTo=${encodeURIComponent(target)}` : "/login";
  return <Navigate to={to} replace />;
}