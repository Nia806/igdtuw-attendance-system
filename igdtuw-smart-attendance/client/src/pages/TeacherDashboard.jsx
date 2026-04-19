import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import { connectSocket, disconnectSocket, getSocket } from "../services/socket";
import { useAuth } from "../context/AuthContext";

const TeacherDashboard = () => {
  const { token, user, logout } = useAuth();
  const [batches, setBatches] = useState([]);
  const [batchName, setBatchName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const loadBatches = async () => {
    const response = await api.get("/teacher/batches");
    setBatches(response.data.batches);
  };

  useEffect(() => {
    loadBatches().catch(() => setMessage("Failed to load batches."));
  }, []);

  useEffect(() => {
    const socket = connectSocket(token);
    if (!socket) return;

    socket.on("attendance:count-updated", ({ batchId, sessionId, count }) => {
      setBatches((prev) =>
        prev.map((batch) =>
          batch.id === batchId
            ? {
                ...batch,
                active_session_id: sessionId,
                active_attendance_count: count,
              }
            : batch
        )
      );
    });

    socket.on("attendance:session-status", ({ batchId, sessionId, isActive }) => {
      setBatches((prev) =>
        prev.map((batch) =>
          batch.id === batchId
            ? {
                ...batch,
                active_session_id: isActive ? sessionId : null,
                active_attendance_count: isActive ? batch.active_attendance_count || 0 : 0,
              }
            : batch
        )
      );
    });

    return () => {
      disconnectSocket();
    };
  }, [token]);

  const handleCreateBatch = async (event) => {
    event.preventDefault();
    setMessage("");

    try {
      setLoading(true);
      await api.post("/teacher/batches", { name: batchName });
      setBatchName("");
      await loadBatches();
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not create batch.");
    } finally {
      setLoading(false);
    }
  };

  const startAttendance = async (batchId) => {
    try {
      await api.post(`/teacher/batches/${batchId}/sessions/start`);
      await loadBatches();
      const socket = getSocket();
      if (socket) socket.emit("batch:join-room", batchId);
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not start attendance.");
    }
  };

  const endAttendance = async (sessionId) => {
    try {
      await api.post(`/teacher/sessions/${sessionId}/end`);
      await loadBatches();
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not end attendance.");
    }
  };

  const activeCount = useMemo(
    () => batches.filter((batch) => batch.active_session_id).length,
    [batches]
  );

  return (
    <div className="dashboard-page">
      <header className="dashboard-header">
        <div>
          <h2>Teacher Dashboard</h2>
          <p>{user.email}</p>
        </div>
        <div className="chip-row">
          <span className="chip">Active Sessions: {activeCount}</span>
          <button className="secondary" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      <section className="panel">
        <h3>Create Batch</h3>
        <form className="horizontal-form" onSubmit={handleCreateBatch}>
          <input
            type="text"
            placeholder="Enter batch name (e.g., CSE-2A)"
            value={batchName}
            onChange={(e) => setBatchName(e.target.value)}
            required
          />
          <button disabled={loading}>{loading ? "Creating..." : "Create"}</button>
        </form>
        {message && <p className="error-banner">{message}</p>}
      </section>

      <section className="panel">
        <h3>Your Batches</h3>
        <div className="grid">
          {batches.map((batch) => (
            <article key={batch.id} className="batch-card">
              <h4>{batch.name}</h4>
              <p>Batch Code: {batch.code}</p>
              <p>
                Status: {batch.active_session_id ? <strong>Attendance Active</strong> : "Inactive"}
              </p>
              <p>Live Count: {batch.active_attendance_count || 0}</p>
              {batch.active_session_id ? (
                <button
                  className="danger"
                  onClick={() => endAttendance(batch.active_session_id)}
                >
                  End Attendance
                </button>
              ) : (
                <button onClick={() => startAttendance(batch.id)}>Start Attendance</button>
              )}
            </article>
          ))}
          {batches.length === 0 && <p className="empty-state">No batches created yet.</p>}
        </div>
      </section>
    </div>
  );
};

export default TeacherDashboard;
