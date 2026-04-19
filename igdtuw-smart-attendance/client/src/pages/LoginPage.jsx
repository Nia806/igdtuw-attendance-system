import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

const LoginPage = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    try {
      setLoading(true);
      const response = await api.post("/auth/login", {
        email,
        password,
      });

      login({ token: response.data.token, user: response.data.user });
      navigate(response.data.user.role === "teacher" ? "/teacher" : "/student", {
        replace: true,
      });
    } catch (err) {
      setError(err.response?.data?.message || "Unable to login. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card glow-card">
        <h1>IGDTUW Smart Attendance System</h1>
        <p>Sign in using your official institute account.</p>

        <form onSubmit={handleSubmit} className="stack-md">
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="yourname@igdtuw.ac.in"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
            />
          </label>

          {error && <div className="error-banner">{error}</div>}

          <button type="submit" disabled={loading}>
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <div className="demo-note">
          <strong>Demo users:</strong>
          <span>teacher1@igdtuw.ac.in / password123</span>
          <span>student1@igdtuw.ac.in / password123</span>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
