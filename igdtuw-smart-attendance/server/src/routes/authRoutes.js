import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { dbQuery } from "../config/db.js";
import { resolveRoleByUserId } from "../services/roleService.js";

dotenv.config();

const router = express.Router();
const allowedDomain = "@igdtuw.ac.in";

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.endsWith(allowedDomain)) {
      return res.status(403).json({
        message: "Access denied: only @igdtuw.ac.in email addresses are allowed.",
      });
    }

    const userResult = await dbQuery(
      `SELECT id, email, password_hash
       FROM users
       WHERE email = $1`,
      [normalizedEmail]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const user = userResult.rows[0];
    const passwordOk = await bcrypt.compare(password, user.password_hash);

    if (!passwordOk) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const roleInfo = await resolveRoleByUserId(user.id);

    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: roleInfo.role,
        roleId: roleInfo.roleId,
      },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: roleInfo.role,
        roleId: roleInfo.roleId,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Login failed." });
  }
});

export default router;
