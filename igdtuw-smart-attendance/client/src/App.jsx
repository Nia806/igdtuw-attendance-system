import { Navigate, Route, Routes } from "react-router-dom";
import { useEffect } from "react";
import LoginPage from "./pages/LoginPage";
import TeacherDashboard from "./pages/TeacherDashboard";
import StudentDashboard from "./pages/StudentDashboard";
import { useAuth } from "./context/AuthContext";
import { setAuthToken } from "./services/api";

const Protected = ({ role, children }) => {
  const { isAuthenticated, user } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (role && user?.role !== role) {
    return <Navigate to={user?.role === "teacher" ? "/teacher" : "/student"} replace />;
  }

  return children;
};

function App() {
  const { token, user } = useAuth();

  useEffect(() => {
    setAuthToken(token);
  }, [token]);

  return (
    <Routes>
      <Route
        path="/"
        element={
          user ? (
            <Navigate to={user.role === "teacher" ? "/teacher" : "/student"} replace />
          ) : (
            <LoginPage />
          )
        }
      />
      <Route
        path="/teacher"
        element={
          <Protected role="teacher">
            <TeacherDashboard />
          </Protected>
        }
      />
      <Route
        path="/student"
        element={
          <Protected role="student">
            <StudentDashboard />
          </Protected>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
