import { RequestHandler } from "express";
import { getPool } from "../db.js";

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export const getSettings: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: "Database not available." });
    }
    const userId = (req.headers['x-user-id'] as string) || "anonymous";

    const result = await pool.query(
      `SELECT settings FROM user_settings WHERE user_id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      res.json({});
    } else {
      res.json(result.rows[0].settings);
    }
  } catch (error: any) {
    console.error("Error getting settings:", error);
    res.status(500).json({ error: error.message });
  }
};

export const updateSettings: RequestHandler = async (req, res) => {
  try {
    const pool = getPool();
    if (!pool) {
      return res.status(503).json({ error: "Database not available." });
    }
    const userId = (req.headers['x-user-id'] as string) || "anonymous";
    const updates = req.body;

    const currentRes = await pool.query(
      `SELECT settings FROM user_settings WHERE user_id = $1`,
      [userId]
    );

    let newSettings = updates;
    if (currentRes.rows.length > 0) {
      newSettings = { ...currentRes.rows[0].settings, ...updates };
    }

    await pool.query(
      `INSERT INTO user_settings (user_id, settings) 
       VALUES ($1, $2)
       ON CONFLICT (user_id) 
       DO UPDATE SET settings = $2, updated_at = CURRENT_TIMESTAMP`,
      [userId, JSON.stringify(newSettings)]
    );

    res.json({ message: "Settings updated successfully", settings: newSettings });
  } catch (error: any) {
    console.error("Error updating settings:", error);
    res.status(500).json({ error: error.message });
  }
};
