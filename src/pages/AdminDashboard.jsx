import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function AdminDashboard({ profile, onSignOut }) {
  const [activeTab, setActiveTab] = useState("approvals");
  const [pendingScores, setPendingScores] = useState([]);
  const [students, setStudents] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [users, setUsers] = useState([]);
  const [rejectNotes, setRejectNotes] = useState({});

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function loadAdminData() {
    setLoading(true);
    setErrorMsg("");

    const [scoresRes, studRes, assignRes, usersRes] = await Promise.all([
      supabase
        .from("scores")
        .select("id, student_id, assignment_id, teacher_id, test_score, exam_score, total_score, grade, status, updated_at")
        .eq("status", "pending")
        .order("updated_at", { ascending: true }),
      supabase
        .from("students")
        .select("id, full_name, admission_no, class_name"),
      supabase
        .from("teacher_assignments")
        .select("id, class_name, subject_name, term_name"),
      supabase
        .from("profiles")
        .select("id, full_name, role, is_active")
        .order("full_name", { ascending: true }),
    ]);

    if (scoresRes.error || studRes.error || assignRes.error || usersRes.error) {
      setErrorMsg("Could not load admin data. Check Supabase tables and RLS policies.");
      setLoading(false);
      return;
    }

    setPendingScores(scoresRes.data || []);
    setStudents(studRes.data || []);
    setAssignments(assignRes.data || []);
    setUsers(usersRes.data || []);
    setLoading(false);
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  async function handleApprove(scoreId) {
    setStatusMsg("");
    setErrorMsg("");
    setBusyId(scoreId);

    const { error } = await supabase
      .from("scores")
      .update({
        status: "approved",
        rejection_note: null,
        approved_by: profile.id,
        approved_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", scoreId);

    setBusyId(null);

    if (error) {
      setErrorMsg(error.message || "Failed to approve score.");
      return;
    }

    setStatusMsg("Score approved.");
    await loadAdminData();
  }

  async function handleReject(scoreId) {
    setStatusMsg("");
    setErrorMsg("");
    const note = (rejectNotes[scoreId] || "").trim();

    if (!note) {
      setErrorMsg("Please enter a rejection note before rejecting a score.");
      return;
    }

    setBusyId(scoreId);

    const { error } = await supabase
      .from("scores")
      .update({
        status: "rejected",
        rejection_note: note,
        updated_at: new Date().toISOString(),
      })
      .eq("id", scoreId);

    setBusyId(null);

    if (error) {
      setErrorMsg(error.message || "Failed to reject score.");
      return;
    }

    setRejectNotes((prev) => ({ ...prev, [scoreId]: "" }));
    setStatusMsg("Score sent back to teacher with rejection note.");
    await loadAdminData();
  }

  async function handleToggleActive(targetUser) {
    setStatusMsg("");
    setErrorMsg("");
    setBusyId(targetUser.id);

    const { error } = await supabase
      .from("profiles")
      .update({ is_active: !targetUser.is_active })
      .eq("id", targetUser.id);

    setBusyId(null);

    if (error) {
      setErrorMsg(error.message || "Could not update user status.");
      return;
    }

    setStatusMsg(
      `${targetUser.full_name || "User"} is now ${!targetUser.is_active ? "active" : "inactive"}.`
    );
    await loadAdminData();
  }

  async function handleRoleChange(userId, nextRole) {
    setStatusMsg("");
    setErrorMsg("");
    setBusyId(userId);

    const { error } = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", userId);

    setBusyId(null);

    if (error) {
      setErrorMsg(error.message || "Could not update user role.");
      return;
    }

    setStatusMsg("User role updated.");
    await loadAdminData();
  }

  const studentMap = Object.fromEntries(students.map((s) => [s.id, s]));
  const assignmentMap = Object.fromEntries(assignments.map((a) => [a.id, a]));
  const userMap = Object.fromEntries(users.map((u) => [u.id, u]));

  return (
    <div style={{ maxWidth: "740px", margin: "0 auto", padding: "1.25rem", fontFamily: "sans-serif" }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.75rem",
          marginBottom: "1rem",
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "1.35rem" }}>Admin Dashboard</h1>
          <p style={{ margin: "0.2rem 0 0", color: "#555", fontSize: "0.9rem" }}>
            {profile.full_name || "Administrator"} • Role: {profile.role}
          </p>
        </div>
        <button
          onClick={onSignOut}
          style={{
            padding: "0.5rem 0.9rem",
            borderRadius: "6px",
            border: "1px solid #cbd5e1",
            backgroundColor: "#ffffff",
            cursor: "pointer",
          }}
        >
          Sign Out
        </button>
      </header>

      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1.25rem" }}>
        <button
          onClick={() => setActiveTab("approvals")}
          style={{
            flex: 1,
            padding: "0.65rem",
            borderRadius: "6px",
            border: "none",
            fontWeight: 600,
            backgroundColor: activeTab === "approvals" ? "#0f172a" : "#e2e8f0",
            color: activeTab === "approvals" ? "#ffffff" : "#0f172a",
            cursor: "pointer",
          }}
        >
          Pending Approvals ({pendingScores.length})
        </button>
        <button
          onClick={() => setActiveTab("users")}
          style={{
            flex: 1,
            padding: "0.65rem",
            borderRadius: "6px",
            border: "none",
            fontWeight: 600,
            backgroundColor: activeTab === "users" ? "#0f172a" : "#e2e8f0",
            color: activeTab === "users" ? "#ffffff" : "#0f172a",
            cursor: "pointer",
          }}
        >
          Users ({users.length})
        </button>
      </div>

      {statusMsg && (
        <div
          style={{
            backgroundColor: "#ecfdf5",
            color: "#065f46",
            padding: "0.7rem",
            borderRadius: "6px",
            marginBottom: "1rem",
            fontSize: "0.9rem",
          }}
        >
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            backgroundColor: "#fdecea",
            color: "#9f1239",
            padding: "0.7rem",
            borderRadius: "6px",
            marginBottom: "1rem",
            fontSize: "0.9rem",
          }}
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <p>Loading admin console...</p>
      ) : activeTab === "approvals" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          {pendingScores.length === 0 ? (
            <p style={{ color: "#555" }}>No pending scores waiting for review.</p>
          ) : (
            pendingScores.map((sc) => {
              const student = studentMap[sc.student_id];
              const assignment = assignmentMap[sc.assignment_id];
              const teacher = userMap[sc.teacher_id];
              const isBusy = busyId === sc.id;

              return (
                <div
                  key={sc.id}
                  style={{
                    backgroundColor: "#ffffff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "8px",
                    padding: "1rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                    <strong>{student?.full_name || "Student"}</strong>
                    <span style={{ fontSize: "0.8rem", color: "#555" }}>
                      Teacher: {teacher?.full_name || "Staff"}
                    </span>
                  </div>

                  <p style={{ margin: "0.25rem 0 0.5rem", color: "#555", fontSize: "0.85rem" }}>
                    {assignment
                      ? `${assignment.class_name} • ${assignment.subject_name}`
                      : "Assignment"}
                  </p>

                  <p style={{ margin: "0 0 0.75rem", fontSize: "0.9rem" }}>
                    Test: <strong>{sc.test_score}</strong> | Exam: <strong>{sc.exam_score}</strong> | Total:{" "}
                    <strong>{sc.total_score}</strong> ({sc.grade})
                  </p>

                  <input
                    type="text"
                    value={rejectNotes[sc.id] || ""}
                    onChange={(e) =>
                      setRejectNotes((prev) => ({ ...prev, [sc.id]: e.target.value }))
                    }
                    placeholder="Reason for rejection (required if rejecting)"
                    style={{
                      width: "100%",
                      padding: "0.55rem",
                      marginBottom: "0.65rem",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      boxSizing: "border-box",
                      fontSize: "0.85rem",
                    }}
                  />

                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(sc.id)}
                      style={{
                        flex: 1,
                        padding: "0.6rem",
                        borderRadius: "6px",
                        border: "none",
                        backgroundColor: "#15803d",
                        color: "#ffffff",
                        fontWeight: 600,
                        cursor: isBusy ? "not-allowed" : "pointer",
                      }}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReject(sc.id)}
                      style={{
                        flex: 1,
                        padding: "0.6rem",
                        borderRadius: "6px",
                        border: "none",
                        backgroundColor: "#b91c1c",
                        color: "#ffffff",
                        fontWeight: 600,
                        cursor: isBusy ? "not-allowed" : "pointer",
                      }}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {users.map((u) => {
            const isBusy = busyId === u.id;
            return (
              <div
                key={u.id}
                style={{
                  backgroundColor: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "8px",
                  padding: "0.9rem",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.75rem",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <strong>{u.full_name || "Unnamed User"}</strong>
                  <div style={{ fontSize: "0.82rem", color: "#555" }}>
                    Status: {u.is_active ? "Active" : "Inactive"}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                  <select
                    value={u.role}
                    disabled={isBusy}
                    onChange={(e) => handleRoleChange(u.id, e.target.value)}
                    style={{
                      padding: "0.45rem",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      backgroundColor: "#fff",
                    }}
                  >
                    <option value="admin">admin</option>
                    <option value="teacher">teacher</option>
                    <option value="parent">parent</option>
                  </select>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleActive(u)}
                    style={{
                      padding: "0.45rem 0.75rem",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      backgroundColor: u.is_active ? "#fff1f2" : "#ecfdf5",
                      color: u.is_active ? "#9f1239" : "#065f46",
                      fontWeight: 600,
                      cursor: isBusy ? "not-allowed" : "pointer",
                    }}
                  >
                    {u.is_active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
