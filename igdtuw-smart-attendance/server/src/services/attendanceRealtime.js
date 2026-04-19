import { getSocketIO } from "./socketRegistry.js";
import { dbQuery } from "../config/db.js";

export const emitSessionStatus = (batchId, payload) => {
  const io = getSocketIO();
  if (!io) return;
  io.to(`batch:${batchId}`).emit("attendance:session-status", payload);
};

export const emitAttendanceCount = async (batchId, sessionId) => {
  const io = getSocketIO();
  if (!io) return;

  const countResult = await dbQuery(
    `SELECT COUNT(*)::int AS count
     FROM attendance_records
     WHERE session_id = $1`,
    [sessionId]
  );

  io.to(`batch:${batchId}`).emit("attendance:count-updated", {
    batchId,
    sessionId,
    count: countResult.rows[0].count,
  });
};
