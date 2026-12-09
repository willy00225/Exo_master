// middleware/presence.js
const pool = require("../config/db");

// Cache en mémoire : { userId: timestampDuDernierUpdate }
// Objectif : 1 UPDATE par minute max par utilisateur (au lieu de 1 par requête)
const lastUpdateByUser = new Map();
const THROTTLE_MS = 60 * 1000;

// Nettoyage périodique pour éviter la croissance mémoire
setInterval(() => {
  const now = Date.now();
  for (const [userId, last] of lastUpdateByUser.entries()) {
    if (now - last > THROTTLE_MS * 5) lastUpdateByUser.delete(userId);
  }
}, THROTTLE_MS).unref?.();

module.exports = async (req, res, next) => {
  try {
    if (req.user && req.user.id) {
      const now = Date.now();
      const last = lastUpdateByUser.get(req.user.id) || 0;
      if (now - last > THROTTLE_MS) {
        lastUpdateByUser.set(req.user.id, now);
        // UPDATE conditionnel : ne réécrit que si last_seen date de plus de 60s
        // (sécurité multi-instance : si une autre instance a déjà écrit, on ne réécrit pas)
        await pool.query(
          `UPDATE users SET last_seen = NOW()
           WHERE id = $1
             AND (last_seen IS NULL OR last_seen < NOW() - INTERVAL '60 seconds')`,
          [req.user.id]
        );
      }
    }
  } catch (err) {
    console.error("Erreur mise à jour présence:", err);
  }
  next();
};