import React from 'React';
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import Login from "./pages/Login.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import TeacherDashboard from "./pages/TeacherDashboard.jsx";
import ParentDashboard from "./pages/ParentDashboard.jsx";

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  async function loadProfile(userId) {
    setErrorMsg("");
    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, role, is_active")
      .eq("id", userId)
      .single();

    if (error || !data) {
      setProfile(null);
      setErrorMsg("Could not load user profile.");
      setLoading(false);
      return;
    }

    if (!data.is_active) {
      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);
      setErrorMsg("Your account is inactive. Please contact the school administrator.");
      setLoading(false);
      return;
    }

    setProfile(data);
    setLoading(false);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        loadProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        setLoading(true);
        loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  }

  if (loading) {
    return (
      <div style={{ padding: "2rem", fontFamily: "sans-serif" }}>
        Loading portal...
      </div>
    );
  }

  if (!session || !profile) {
    return <Login externalError={errorMsg} />;
  }

  if (profile.role === "admin") {
    return <AdminDashboard profile={profile} onSignOut={handleSignOut} />;
  }

  if (profile.role === "teacher") {
    return <TeacherDashboard profile={profile} onSignOut={handleSignOut} />;
  }

  if (profile.role === "parent") {
    return <ParentDashboard profile={profile} onSignOut={handleSignOut} />;
  }

  return (
    <div style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      <p>Unsupported role: {profile.role}</p>
      <button onClick={handleSignOut}>Sign out</button>
    </div>
  );
}
