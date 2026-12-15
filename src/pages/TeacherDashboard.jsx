import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

function computeGrade(total) {
  if (total >= 75) return "A1";
  if (total >= 70) return "B2";
  if (total >= 65) return "B3";
  if (total >= 60) return "C4";
  if (total >= 55) return "C5";
  if (total >= 50) return "C6";
  if (total >= 45) return "D7";
  if (total >= 40) return "E8";
  return "F9";
}

export default function TeacherDashboard({ profile, onSignOut }) {
  const [activeTab, setActiveTab] = useState("entry");
  const [assignments, setAssignments] = useState([]);
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState([]);

  const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [testScore, setTestScore] = useState("");
  const [examScore, setExamScore] = useState("");
  const [editingScoreId, setEditingScoreId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function loadTeacherData() {
    setLoading(true);
    setErrorMsg("");

    const [assignRes, studRes, scoreRes] = await Promise.all([
      supabase
        .from("teacher_assignments")
        .select("id, class_name, subject_name, session_name, term_name")
        .eq("teacher_id", profile.id),
      supabase
        .from("students")
        .select("id, full_name, admission_no, class_name")
        .order("full_name", { ascending: true }),
      supabase
        .from("scores")
        .select("id, student_id, assignment_id, test_score, exam_score, total_score, grade, status, rejection_note, updated_at")
        .eq("teacher_id", profile.id)
        .order("updated_at", { ascending: false }),
    ]);

    if (assignRes.error || studRes.error || scoreRes.error) {
      setErrorMsg("Failed to load teacher portal data. Check Supabase tables and RLS.");
      setLoading(false);
      return;
    }

    const assignList = assignRes.data || [];
    const studList = studRes.data || [];
    const scoreList = scoreRes.data || [];

    setAssignments(assignList);
    setStudents(studList);
    setRecords(scoreList);

    if (assignList.length > 0 && !selectedAssignmentId) {
      setSelectedAssignmentId(assignList[0].id);
    }
    if (studList.length > 0 && !selectedStudentId) {
      setSelectedStudentId(studList[0].id);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadTeacherData();
  }, [profile.id]);

  const parsedTest = Number(testScore);
  const parsedExam = Number(examScore);
  const hasValidTest = testScore !== "" && !Number.isNaN(parsedTest) && parsedTest >= 0 && parsedTest <= 40;
  const hasValidExam = examScore !== "" && !Number.isNaN(parsedExam) && parsedExam >= 0 && parsedExam <= 60;
  const previewTotal =
    (hasValidTest ? parsedTest : 0) + (hasValidExam ? parsedExam : 0);
  const previewGrade = computeGrade(previewTotal);

  function resetForm() {
    setEditingScoreId(null);
    setTestScore("");
    setExamScore("");
  }

  function startEditRecord(rec) {
    setEditingScoreId(rec.id);
    setSelectedAssignmentId(rec.assignment_id);
    setSelectedStudentId(rec.student_id);
    setTestScore(String(rec.test_score ?? ""));
    setExamScore(String(rec.exam_score ?? ""));
    setActiveTab("entry");
    setStatusMsg("");
    setErrorMsg("");
  }

  async function handleSaveScore(targetStatus) {
    setStatusMsg("");
    setErrorMsg("");

    if (!selectedAssignmentId || !selectedStudentId) {
      setErrorMsg("Please choose both an assignment and a student.");
      return;
    }
    if (!hasValidTest || !hasValidExam) {
      setErrorMsg("Test score must be 0–40 and Exam score must be 0–60.");
      return;
    }

    setSaving(true);

    const payload = {
      teacher_id: profile.id,
      assignment_id: selectedAssignmentId,
      student_id: selectedStudentId,
      test_score: parsedTest,
      exam_score: parsedExam,
      total_score: previewTotal,
      grade: previewGrade,
      status: targetStatus,
      rejection_note: targetStatus === "pending" ? null : undefined,
      updated_at: new Date().toISOString(),
    };

    const query = editingScoreId
      ? supabase.from("scores").update(payload).eq("id", editingScoreId).eq("teacher_id", profile.id)
      : supabase.from("scores").insert(payload);

    const { error } = await query;

    setSaving(false);

    if (error) {
      setErrorMsg(error.message || "Could not save score.");
      return;
    }

    setStatusMsg(
      targetStatus === "pending"
        ? "Score submitted for admin approval."
        : "Score saved as draft."
    );
    resetForm();
    await loadTeacherData();
  }

  const studentMap = Object.fromEntries(students.map((s) => [s.id, s]));
  const assignmentMap = Object.fromEntries(assignments.map((a) => [a.id, a]));

  const currentAssignment = assignmentMap[selectedAssignmentId];
  const filteredStudents = currentAssignment?.class_name
    ? students.filter((s) => s.class_name === currentAssignment.class_name)
    : students;
  const studentOptions = filteredStudents.length > 0 ? filteredStudents : students;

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
          <h1 style={{ margin: 0, fontSize: "1.35rem" }}>Teacher Dashboard</h1>
          <p style={{ margin: "0.2rem 0 0", color: "#555", fontSize: "0.9rem" }}>
            {profile.full_name || "Teacher"} • Role: {profile.role}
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
          onClick={() => setActiveTab("entry")}
          style={{
            flex: 1,
            padding: "0.65rem",
            borderRadius: "6px",
            border: "none",
            fontWeight: 600,
            backgroundColor: activeTab === "entry" ? "#0f172a" : "#e2e8f0",
            color: activeTab === "entry" ? "#ffffff" : "#0f172a",
            cursor: "pointer",
          }}
        >
          Score Entry
        </button>
        <button
          onClick={() => setActiveTab("records")}
          style={{
            flex: 1,
            padding: "0.65rem",
            borderRadius: "6px",
            border: "none",
            fontWeight: 600,
            backgroundColor: activeTab === "records" ? "#0f172a" : "#e2e8f0",
            color: activeTab === "records" ? "#ffffff" : "#0f172a",
            cursor: "pointer",
          }}
        >
          My Records ({records.length})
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
        <p>Loading records...</p>
      ) : activeTab === "entry" ? (
        <div
          style={{
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "10px",
            padding: "1.25rem",
          }}
        >
          <h2 style={{ margin: "0 0 1rem", fontSize: "1.1rem" }}>
            {editingScoreId ? "Edit / Resubmit Score" : "Enter Student Score"}
          </h2>

          <label style={{ display: "block", marginBottom: "0.35rem", fontSize: "0.85rem" }}>
            Class & Subject Assignment
          </label>
          <select
            value={selectedAssignmentId}
            onChange={(e) => setSelectedAssignmentId(e.target.value)}
            style={{
              width: "100%",
              padding: "0.65rem",
              marginBottom: "1rem",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              backgroundColor: "#fff",
            }}
          >
            {assignments.length === 0 ? (
              <option value="">No assignments found</option>
            ) : (
              assignments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.class_name} — {a.subject_name} ({a.term_name || "Term"})
                </option>
              ))
            )}
          </select>

          <label style={{ display: "block", marginBottom: "0.35rem", fontSize: "0.85rem" }}>
            Student
          </label>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            style={{
              width: "100%",
              padding: "0.65rem",
              marginBottom: "1rem",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              backgroundColor: "#fff",
            }}
          >
            {studentOptions.length === 0 ? (
              <option value="">No students found</option>
            ) : (
              studentOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} {s.admission_no ? `(${s.admission_no})` : ""}
                </option>
              ))
            )}
          </select>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem", marginBottom: "1rem" }}>
            <div>
              <label style={{ display: "block", marginBottom: "0.35rem", fontSize: "0.85rem" }}>
                Test Score (0–40)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="40"
                value={testScore}
                onChange={(e) => setTestScore(e.target.value)}
                placeholder="e.g. 32"
                style={{
                  width: "100%",
                  padding: "0.65rem",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", marginBottom: "0.35rem", fontSize: "0.85rem" }}>
                Exam Score (0–60)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="60"
                value={examScore}
                onChange={(e) => setExamScore(e.target.value)}
                placeholder="e.g. 48"
                style={{
                  width: "100%",
                  padding: "0.65rem",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  boxSizing: "border-box",
                }}
              />
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#f8fafc",
              padding: "0.75rem",
              borderRadius: "6px",
              marginBottom: "1.15rem",
              display: "flex",
              justifyContent: "space-between",
              fontSize: "0.95rem",
            }}
          >
            <span>
              Total: <strong>{previewTotal} / 100</strong>
            </span>
            <span>
              Grade: <strong>{previewGrade}</strong>
            </span>
          </div>

          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveScore("draft")}
              style={{
                flex: 1,
                padding: "0.7rem",
                borderRadius: "6px",
                border: "1px solid #0f172a",
                backgroundColor: "#ffffff",
                color: "#0f172a",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
              }}
            >
              Save Draft
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSaveScore("pending")}
              style={{
                flex: 1,
                padding: "0.7rem",
                borderRadius: "6px",
                border: "none",
                backgroundColor: "#0f172a",
                color: "#ffffff",
                fontWeight: 600,
                cursor: saving ? "not-allowed" : "pointer",
              }}
            >
              {saving ? "Submitting..." : "Submit for Approval"}
            </button>

            {editingScoreId && (
              <button
                type="button"
                onClick={resetForm}
                style={{
                  padding: "0.7rem 0.9rem",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#f1f5f9",
                  cursor: "pointer",
                }}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
          {records.length === 0 ? (
            <p style={{ color: "#555" }}>No score records yet.</p>
          ) : (
            records.map((rec) => {
              const student = studentMap[rec.student_id];
              const assignment = assignmentMap[rec.assignment_id];
              const canEdit = rec.status === "draft" || rec.status === "rejected";

              return (
                <div
                  key={rec.id}
                  style={{
                    backgroundColor: "#ffffff",
                    border: "1px solid #e2e8f0",
                    borderRadius: "8px",
                    padding: "0.95rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                    <strong>{student?.full_name || "Student"}</strong>
                    <span style={{ textTransform: "uppercase", fontSize: "0.75rem", fontWeight: 700 }}>
                      {rec.status}
                    </span>
                  </div>

                  <p style={{ margin: "0.25rem 0 0.5rem", color: "#555", fontSize: "0.85rem" }}>
                    {assignment
                      ? `${assignment.class_name} • ${assignment.subject_name}`
                      : "Assignment"}
                  </p>

                  <p style={{ margin: 0, fontSize: "0.9rem" }}>
                    Test: <strong>{rec.test_score}</strong> | Exam: <strong>{rec.exam_score}</strong> | Total:{" "}
                    <strong>{rec.total_score}</strong> ({rec.grade})
                  </p>

                  {rec.rejection_note && (
                    <p
                      style={{
                        margin: "0.5rem 0 0",
                        padding: "0.5rem",
                        backgroundColor: "#fff1f2",
                        color: "#9f1239",
                        borderRadius: "6px",
                        fontSize: "0.82rem",
                      }}
                    >
                      Admin Note: {rec.rejection_note}
                    </p>
                  )}

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => startEditRecord(rec)}
                      style={{
                        marginTop: "0.65rem",
                        padding: "0.45rem 0.75rem",
                        borderRadius: "6px",
                        border: "1px solid #0f172a",
                        backgroundColor: "#ffffff",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {rec.status === "rejected" ? "Fix & Resubmit" : "Edit Draft"}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
