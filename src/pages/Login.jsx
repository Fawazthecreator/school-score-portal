import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function Login({ externalError = "" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(externalError);

  useEffect(() => {
    setErrorMsg(externalError);
  }, [externalError]);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password, options: { redirectTo: window.location.origin }
    });

    if (error) {
      setErrorMsg(error.message || "Invalid email or password.");
      setSubmitting(false);
    }
  }
  async function handleReset(e) {
    e.preventDefault();

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    if (error) {
      setErrorMsg(error.message);
    }
  }
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.25rem",
        fontFamily: "sans-serif",
        backgroundColor: "#f4f6f9",
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: "100%",
          maxWidth: "380px",
          backgroundColor: "#ffffff",
          padding: "1.75rem",
          borderRadius: "10px",
          boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
        }}
      >
        <h1 style={{ margin: "0 0 0.4rem", fontSize: "1.4rem" }}>
          School Score Portal
        </h1>
        <p style={{ margin: "0 0 1.25rem", color: "#555", fontSize: "0.9rem" }}>
          Sign in with your assigned school account
        </p>

        {errorMsg && (
          <div
            style={{
              backgroundColor: "#fdecea",
              color: "#9f1239",
              padding: "0.65rem 0.75rem",
              borderRadius: "6px",
              marginBottom: "1rem",
              fontSize: "0.85rem",
            }}
          >
            {errorMsg}
          </div>
        )}

        <label style={{ display: "block", marginBottom: "0.35rem", fontSize: "0.85rem" }}>
          Email Address
        </label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@school.edu"
          style={{
            width: "100%",
            padding: "0.65rem",
            marginBottom: "1rem",
            borderRadius: "6px",
            border: "1px solid #cbd5e1",
            boxSizing: "border-box",
          }}
        />

        <label style={{ display: "block", marginBottom: "0.35rem", fontSize: "0.85rem" }}>
          Password
        </label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          style={{
            width: "100%",
            padding: "0.65rem",
            marginBottom: "1.25rem",
            borderRadius: "6px",
            border: "1px solid #cbd5e1",
            boxSizing: "border-box",
          }}
        />

          <button
    type="button"
    onClick={handleReset}
    style={{ display: 'block', marginTop: '1rem' }}
  >
    Forgot Password?
  </button>
        <button
          type="submit"
          disabled={submitting}
          style={{
            width: "100%",
            padding: "0.75rem",
            borderRadius: "6px",
            border: "none",
            backgroundColor: "#0f172a",
            color: "#ffffff",
            fontWeight: 600,
            cursor: submitting ? "not-allowed" : "pointer",
          }}
        >
          {submitting ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}
