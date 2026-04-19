import express from "express";
import http from "http";
import cors from "cors";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { dbQuery } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import teacherRoutes from "./routes/teacherRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import { setSocketIO } from "./services/socketRegistry.js";

dotenv.config();

const app = express();
const server = http.createServer(app);

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.use("/api/auth", authRoutes);
app.use("/api/teacher", teacherRoutes);
app.use("/api/student", studentRoutes);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL,
    methods: ["GET", "POST"],
  },
});

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error("Missing auth token"));
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = payload;
    return next();
  } catch (error) {
    return next(new Error("Invalid auth token"));
  }
});

io.on("connection", async (socket) => {
  try {
    if (socket.user.role === "teacher") {
      const result = await dbQuery(
        `SELECT id FROM batches WHERE teacher_id = $1`,
        [socket.user.roleId]
      );

      result.rows.forEach((row) => {
        socket.join(`batch:${row.id}`);
      });
    } else {
      const result = await dbQuery(
        `SELECT batch_id FROM batch_members WHERE student_id = $1`,
        [socket.user.roleId]
      );

      result.rows.forEach((row) => {
        socket.join(`batch:${row.batch_id}`);
      });
    }

    socket.on("batch:join-room", (batchId) => {
      socket.join(`batch:${Number(batchId)}`);
    });
  } catch (error) {
    socket.emit("socket:error", "Failed to subscribe to batch updates.");
  }
});

setSocketIO(io);

const port = Number(process.env.PORT || 5000);
server.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
