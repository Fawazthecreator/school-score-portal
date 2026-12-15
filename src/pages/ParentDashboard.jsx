import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function ParentDashboard({ profile, onSignOut }) {
  const [wards, setWards] = useState([]);
  const [selectedWardId, setSelectedWardId] = useState("");
  const [assignments, setAssignments] = useState([]);
  const [approvedScores, setApprovedScores] = useState([]);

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

    const wardIds = (links || []).map((row) => row.student_id);

    if (wardIds.length === 0) {
      setWards([]);
      setApprovedScores([]);
      setLoading(false);
      return;
    }

    const [studRes, scoreRes, assignRes] = await Promise.all([
      supabase
        .from("students")
        .select("id, full_name, admission_no, class_name")
        .in("id", wardIds)
        .order("full_name", { ascending: true }),
      supabase
        .from("scores")
        .select("id, student_id, assignment_id, test_score, exam_score, total_score, grade, status")
        .in("student_id", wardIds)
        .eq("status", "approved"),
      supabase
        .from("teacher_assignments")
        .select("id, class_name, subject_name, session_name, term_name"),
    ]);

    if (studRes.error || scoreRes.error || assignRes.error) {
      setErrorMsg("Failed to fetch approved results.");
      setLoading(false);
      return;
    }

    const wardList = studRes.data || [];
    setWards(wardList);
    setApprovedScores(scoreRes.data || []);
    setAssignments
