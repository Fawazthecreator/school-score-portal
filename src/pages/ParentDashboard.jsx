import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function ParentDashboard({ profile, onSignOut }) {
  const [children, setChildren] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("ALL");
  const [scores, setScores] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  async function loadParentData() {
    setLoading(true);
    setErrorMsg("");

    const { data: links, error: linkErr } = await supabase
      .from("parent_students")
      .select("student_id")
      .eq("parent_id", profile.id);

    if (linkErr) {
      setErrorMsg("Could not load linked student records.");
      setLoading(false);
      return;
    }

    const studentIds = (links || []).map((row) => row.student_id);
    if (studentIds.length === 0) {
      setChildren([]);
      setScores([]);
      setLoading(false);
      return;
    }

    const [studRes, scoreRes, assignRes] = await Promise.all([
      supabase
        .from("students")
        .select("id, full_name, admission_no, class_name")
        .in("id", studentIds)
        .order("full_name", { ascending: true }),
      supabase
        .from("scores")
        .select("id, student_id, assignment_id, test_score, exam_score, total_score, grade, status, updated_at")
        .in("student_id", studentIds)
        .eq("status", "approved")
        .order("updated_at", { ascending: false }),
      supabase
        .from("teacher_assignments")
        .select("id, class_name, subject_name, session_name, term_name"),
    ]);

    if (studRes.error || scoreRes.error || assignRes.error) {
      setErrorMsg("Failed to load approved results.");
      setLoading(false);
      return;
    }

    const studList = studRes.data || [];
    setChildren(studList);
    setScores(scoreRes.data || []);
    setAssignments(assignRes.data || []);

    if (studList.length > 0 && !selectedStudentId) {
      setSelectedStudentId(studList[0].id);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadParentData();
  }, [profile.id]);

  const assignmentMap = Object.fromEntries(assignments.map((a) => [a.id, a]));

  const terms = Array.from(
    new Set(
      assignments
        .map((a) => a.term_name)
        .filter((t) => Boolean(t && t.trim()))
    )
  );

  const visibleScores = scores.filter((sc) => {
    const matchesChild = !selectedStudentId || sc.student_id === selectedStudentId;
    const assign = assignmentMap[sc.assignment_id];
    const matchesTerm = selectedTerm === "ALL" || assign?.term_name === selectedTerm;
    return matchesChild && matchesTerm;
  });

  const activeChild = children.find((c) => c.id === selectedStudentId);

  return (
    <div style={{ maxWidth: "680px", margin: "0 auto", padding: "1.25rem", fontFamily: "sans-serif" }}>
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
          <h1 style={{ margin: 0, fontSize: "1.35rem" }}>Parent Results Portal</h1>
          <p style={{ margin: "0.2rem 0 0", color: "#555", fontSize: "0.9rem" }}>
            {profile.full_name || "Parent"} • Role: {profile.role}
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
        <p>Loading results...</p>
      ) : children.length === 0 ? (
        <div
          style={{
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "8px",
            padding: "1rem",
            color: "#555",
          }}
        >
          No students are linked to your account yet. Please contact the school administrator.
        </div>
      ) : (
        <>
          <div
            style={{
              backgroundColor: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "1rem",
              marginBottom: "1rem",
              display: "grid",
              gridTemplateColumns: terms.length > 0 ? "1fr 1fr" : "1fr",
              gap: "0.75rem",
            }}
          >
            <div>
              <label style={{ display: "block", marginBottom: "0.35rem", fontSize: "0.85rem" }}>
                Select Child
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                style={{
                  width: "100%",
                  padding: "0.6rem",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#fff",
                }}
              >
                {children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.full_name} {child.class_name ? `(${child.class_name})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {terms.length > 0 && (
              <div>
                <label style={{ display: "block", marginBottom: "0.35rem", fontSize: "0.85rem" }}>
                  Term
                </label>
                <select
                  value={selectedTerm}
                  onChange={(e) => setSelectedTerm(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "0.6rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#fff",
                  }}
                >
                  <option value="ALL">All Terms</option>
                  {terms.map((term) => (
                    <option key={term} value={term}>
                      {term}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {activeChild && (
            <p style={{ margin: "0 0 0.75rem", fontSize: "0.9rem", color: "#334155" }}>
              Showing approved scores for <strong>{activeChild.full_name}</strong>
              {activeChild.admission_no ? ` • Adm No: ${activeChild.admission_no}` : ""}
            </p>
          )}

          {visibleScores.length === 0 ? (
            <div
              style={{
                backgroundColor: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "8px",
                padding: "1rem",
                color: "#555",
              }}
            >
              No approved scores published yet for this selection.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
              {visibleScores.map((sc) => {
                const assign = assignmentMap[sc.assignment_id];
                return (
                  <div
                    key={sc.id}
                    style={{
                      backgroundColor: "#ffffff",
                      border: "1px solid #e2e8f0",
                      borderRadius: "8px",
                      padding: "0.95rem",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                      <strong>{assign?.subject_name || "Subject"}</strong>
                      <strong>Grade: {sc.grade}</strong>
                    </div>
                    <p style={{ margin: "0.25rem 0 0.5rem", color: "#555", fontSize: "0.85rem" }}>
                      {assign?.class_name || ""}
                      {assign?.term_name ? ` • ${assign.term_name}` : ""}
                      {assign?.session_name ? ` (${assign.session_name})` : ""}
                    </p>
                    <p style={{ margin: 0, fontSize: "0.9rem" }}>
                      Test: <strong>{sc.test_score}</strong> | Exam: <strong>{sc.exam_score}</strong> | Total:{" "}
                      <strong>{sc.total_score}</strong>
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
