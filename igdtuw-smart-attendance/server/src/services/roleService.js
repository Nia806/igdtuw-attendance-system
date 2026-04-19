import { dbQuery } from "../config/db.js";

export const resolveRoleByUserId = async (userId) => {
  const teacherMatch = await dbQuery(
    `SELECT id FROM teachers WHERE user_id = $1`,
    [userId]
  );

  if (teacherMatch.rows.length > 0) {
    return {
      role: "teacher",
      roleId: teacherMatch.rows[0].id,
    };
  }

  const studentMatch = await dbQuery(
    `SELECT id FROM students WHERE user_id = $1`,
    [userId]
  );

  if (studentMatch.rows.length === 0) {
    throw new Error("No role mapping found for this account.");
  }

  return {
    role: "student",
    roleId: studentMatch.rows[0].id,
  };
};
