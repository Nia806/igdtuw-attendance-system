import express from "express";
import { dbQuery } from "../config/db.js";
import { authenticate, requireRole } from "../middleware/auth.js";
import { generateBatchCode } from "../utils/batchCode.js";
import {
  emitAttendanceCount,
  emitSessionStatus,
} from "../services/attendanceRealtime.js";

const router = express.Router();

router.use(authenticate, requireRole("teacher"));

router.get("/batches", async (req, res) => {
  try {
    const batchesResult = await dbQuery(
      `SELECT b.id,
              b.name,
              b.code,
              b.created_at,
              s.id AS active_session_id,
              COALESCE(COUNT(ar.id), 0)::int AS active_attendance_count
       FROM batches b
       LEFT JOIN attendance_sessions s ON s.batch_id = b.id AND s.is_active = TRUE
       LEFT JOIN attendance_records ar ON ar.session_id = s.id
       WHERE b.teacher_id = $1
       GROUP BY b.id, s.id
       ORDER BY b.created_at DESC`,
      [req.user.roleId]
    );

    return res.json({ batches: batchesResult.rows });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to fetch batches." });
  }
});

router.post("/batches", async (req, res) => {
  try {
    const { name } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Batch name is required." });
    }

    let code = generateBatchCode();
    for (let attempts = 0; attempts < 5; attempts += 1) {
      const exists = await dbQuery(`SELECT 1 FROM batches WHERE code = $1`, [code]);
      if (exists.rows.length === 0) break;
      code = generateBatchCode();
    }

    const created = await dbQuery(
      `INSERT INTO batches (name, code, teacher_id)
       VALUES ($1, $2, $3)
       RETURNING id, name, code, created_at`,
      [name.trim(), code, req.user.roleId]
    );

    return res.status(201).json({ batch: created.rows[0] });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to create batch." });
  }
});

router.post("/batches/:batchId/sessions/start", async (req, res) => {
  try {
    const batchId = Number(req.params.batchId);

    const ownership = await dbQuery(
      `SELECT id FROM batches WHERE id = $1 AND teacher_id = $2`,
      [batchId, req.user.roleId]
    );

    if (ownership.rows.length === 0) {
      return res.status(404).json({ message: "Batch not found." });
    }

    const existingActive = await dbQuery(
      `SELECT id FROM attendance_sessions WHERE batch_id = $1 AND is_active = TRUE`,
      [batchId]
    );

    if (existingActive.rows.length > 0) {
      return res.status(409).json({ message: "An attendance session is already active for this batch." });
    }

    const sessionResult = await dbQuery(
      `INSERT INTO attendance_sessions (batch_id, started_by, is_active)
       VALUES ($1, $2, TRUE)
       RETURNING id, batch_id, started_at, is_active`,
      [batchId, req.user.roleId]
    );

    const session = sessionResult.rows[0];

    emitSessionStatus(batchId, {
      batchId,
      sessionId: session.id,
      isActive: true,
      startedAt: session.started_at,
    });

    await emitAttendanceCount(batchId, session.id);

    return res.status(201).json({ session });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to start session." });
  }
});

router.post("/sessions/:sessionId/end", async (req, res) => {
  try {
    const sessionId = Number(req.params.sessionId);

    const sessionResult = await dbQuery(
      `SELECT s.id, s.batch_id, s.is_active
       FROM attendance_sessions s
       JOIN batches b ON b.id = s.batch_id
       WHERE s.id = $1 AND b.teacher_id = $2`,
      [sessionId, req.user.roleId]
    );

    if (sessionResult.rows.length === 0) {
      return res.status(404).json({ message: "Session not found." });
    }

    const session = sessionResult.rows[0];
    if (!session.is_active) {
      return res.status(409).json({ message: "Session is already ended." });
    }

    await dbQuery(
      `UPDATE attendance_sessions
       SET is_active = FALSE, ended_at = NOW()
       WHERE id = $1`,
      [sessionId]
    );

    emitSessionStatus(session.batch_id, {
      batchId: session.batch_id,
      sessionId,
      isActive: false,
    });

    return res.json({ message: "Attendance session ended." });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to end session." });
  }
});

export default router;
