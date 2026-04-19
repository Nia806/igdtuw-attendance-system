import { useEffect, useState } from "react";
import api from "../services/api";
import { connectSocket, disconnectSocket, getSocket } from "../services/socket";
import { useAuth } from "../context/AuthContext";

const StudentDashboard = () => {
  const { token, user, logout } = useAuth();
  const [batches, setBatches] = useState([]);
  const [records, setRecords] = useState([]);
  const [batchCode, setBatchCode] = useState("");
  const [feedback, setFeedback] = useState("");

  const loadData = async () => {
    const [batchResponse, recordsResponse] = await Promise.all([
      api.get("/student/batches"),
      api.get("/student/attendance-records"),
    ]);
    setBatches(batchResponse.data.batches);
    setRecords(recordsResponse.data.records);
  };

  useEffect(() => {
    loadData().catch(() => setFeedback("Failed to load dashboard data."));
  }, []);

  useEffect(() => {
    const socket = connectSocket(token);
    if (!socket) return;

    socket.on("attendance:session-status", ({ batchId, sessionId, isActive }) => {
      setBatches((prev) =>
        prev.map((batch) =>
          batch.id === batchId
            ? {
                ...batch,
                active_session_id: isActive ? sessionId : null,
                already_marked: isActive ? batch.already_marked : false,
              }
            : batch
        )
      );
    });

    return () => disconnectSocket();
  }, [token]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    batches.forEach((batch) => {
      socket.emit("batch:join-room", batch.id);
    });
  }, [batches]);

  const joinBatch = async (event) => {
    event.preventDefault();
    setFeedback("");

    try {
      await api.post("/student/join-batch", { code: batchCode });
      setBatchCode("");
      await loadData();
      const socket = getSocket();
      if (socket) {
        const latest = await api.get("/student/batches");
        latest.data.batches.forEach((batch) => socket.emit("batch:join-room", batch.id));
      }
      setFeedback("Batch joined successfully.");
    } catch (error) {
      setFeedback(error.response?.data?.message || "Failed to join batch.");
    }
  };

  const markAttendance = async (sessionId) => {
    setFeedback("");
    try {
      await api.post(`/student/sessions/${sessionId}/mark`);
      await loadData();
      setFeedback("Attendance marked.");
    } catch (error) {
      setFeedback(error.response?.data?.message || "Failed to mark attendance.");
    }
  };

  return (
    <div className="dashboard-page">
      <header className="dashboard-header">
        <div>
          <h2>Student Dashboard</h2>
          <p>{user.email}</p>
        </div>
        <button className="secondary" onClick={logout}>
          Logout
        </button>
      </header>

      <section className="panel">
        <h3>Join Batch</h3>
        <form className="horizontal-form" onSubmit={joinBatch}>
          <input
            type="text"
            placeholder="Enter batch code"
            value={batchCode}
            onChange={(event) => setBatchCode(event.target.value.toUpperCase())}
            required
          />
          <button type="submit">Join</button>
        </form>
        {feedback && <p className="status-message">{feedback}</p>}
      </section>

      <section className="panel">
        <h3>Your Batches</h3>
        <div className="grid">
          {batches.map((batch) => {
            const canMark = Boolean(batch.active_session_id) && !batch.already_marked;
            return (
              <article key={batch.id} className="batch-card">
                <h4>{batch.name}</h4>
                <p>Batch Code: {batch.code}</p>
                <p>
                  Session: {batch.active_session_id ? "Active" : "Inactive"}
                </p>
                <button
                  disabled={!canMark}
                  onClick={() => markAttendance(batch.active_session_id)}
                >
                  {batch.already_marked ? "Already Marked" : "Mark Attendance"}
                </button>
              </article>
            );
          })}
          {batches.length === 0 && <p className="empty-state">You have not joined any batches yet.</p>}
        </div>
      </section>

      <section className="panel">
        <h3>Previous Attendance Records</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Batch</th>
                <th>Code</th>
                <th>Session</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  <td>{record.batch_name}</td>
                  <td>{record.batch_code}</td>
                  <td>#{record.session_id}</td>
                  <td>{new Date(record.timestamp).toLocaleString()}</td>
                </tr>
              ))}
              {records.length === 0 && (
                <tr>
                  <td colSpan="4" className="empty-cell">
                    No attendance records yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

export default StudentDashboard;
