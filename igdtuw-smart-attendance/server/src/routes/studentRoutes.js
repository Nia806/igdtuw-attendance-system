import express from "express";
import { dbQuery } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { emitAttendanceCount } from "../services/attendanceRealtime.js";

const router = express.Router();

router.use(authenticate, requireRole("student"));

router.post("/join-batch", async (req, res) => {
  try {
    const { code } = req.body;

    if (!code || !code.trim()) {
      return res.status(400).json({ message: "Batch code is required." });
    }

    const batchResult = await dbQuery(
      `SELECT id, name, code FROM batches WHERE code = $1`,
      [code.trim().toUpperCase()]
    );

    if (batchResult.rows.length === 0) {
      return res.status(404).json({ message: "Invalid batch code." });
    }

    const batch = batchResult.rows[0];

    await dbQuery(
      `INSERT INTO batch_members (batch_id, student_id)
       VALUES ($1, $2)
       ON CONFLICT (batch_id, student_id) DO NOTHING`,
      [batch.id, req.user.roleId]
    );

    return res.json({ message: "Joined batch successfully.", batch });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to join batch." });
  }
});

router.get("/batches", async (req, res) => {
  try {
    const result = await dbQuery(
      `SELECT b.id,
              b.name,
              b.code,
              s.id AS active_session_id,
              EXISTS (
                SELECT 1
                FROM attendance_records ar
                WHERE ar.session_id = s.id
                  AND ar.student_id = $1
              ) AS already_marked
       FROM batch_members bm
       JOIN batches b ON b.id = bm.batch_id
       LEFT JOIN attendance_sessions s ON s.batch_id = b.id AND s.is_active = TRUE
       WHERE bm.student_id = $1
       ORDER BY b.created_at DESC`,
      [req.user.roleId]
    );

    return res.json({ batches: result.rows });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to fetch student batches." });
  }
});

router.post("/sessions/:sessionId/mark", async (req, res) => {
  try {
    const sessionId = Number(req.params.sessionId);

    const sessionResult = await dbQuery(
      `SELECT s.id, s.batch_id, s.is_active
       FROM attendance_sessions s
       WHERE s.id = $1`,
      [sessionId]
    );

    if (sessionResult.rows.length === 0) {
      return res.status(404).json({ message: "Attendance session not found." });
    }

    const session = sessionResult.rows[0];
    if (!session.is_active) {
      return res.status(409).json({ message: "Attendance session has ended." });
    }

    const membership = await dbQuery(
      `SELECT 1
       FROM batch_members
       WHERE batch_id = $1 AND student_id = $2`,
      [session.batch_id, req.user.roleId]
    );

    if (membership.rows.length === 0) {
      return res.status(403).json({ message: "You are not a member of this batch." });
    }

    const insertResult = await dbQuery(
      `INSERT INTO attendance_records (student_id, batch_id, session_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (session_id, student_id) DO NOTHING
       RETURNING id, timestamp`,
      [req.user.roleId, session.batch_id, sessionId]
    );

    if (insertResult.rows.length === 0) {
      return res.status(409).json({ message: "Attendance already marked for this session." });
    }

    await emitAttendanceCount(session.batch_id, sessionId);

    return res.status(201).json({
      message: "Attendance marked successfully.",
      record: insertResult.rows[0],
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to mark attendance." });
  }
});

router.get("/attendance-records", async (req, res) => {
  try {
    const result = await dbQuery(
      `SELECT ar.id,
              ar.timestamp,
              ar.session_id,
              b.id AS batch_id,
              b.name AS batch_name,
              b.code AS batch_code
       FROM attendance_records ar
       JOIN batches b ON b.id = ar.batch_id
       WHERE ar.student_id = $1
       ORDER BY ar.timestamp DESC`,
      [req.user.roleId]
    );

    return res.json({ records: result.rows });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to fetch attendance records." });
  }
});

export default router;
