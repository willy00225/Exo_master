const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const auth = require("../middleware/auth");
const webpush = require("../config/webpush");

// GET /api/notifications - Récupérer les notifications de l'utilisateur connecté
router.get("/", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      "SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC",
      [userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// [FIX] PUT /api/notifications/:id/read - Marquer une notification comme lue
// Route manquante : le frontend l'appelait, elle renvoyait 404, le badge restait bloqué.
// Note : "read" est un mot réservé PostgreSQL → on le met entre guillemets.
router.put("/:id/read", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const notifId = req.params.id;

    const result = await pool.query(
      `UPDATE notifications SET "read" = true
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [notifId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Notification non trouvée." });
    }

    res.json({ message: "Notification marquée comme lue." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

// POST /api/notifications/subscribe
router.post("/subscribe", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { endpoint, keys } = req.body;
    const { p256dh, auth: authKey } = keys;

    if (!endpoint || !p256dh || !authKey) {
      return res.status(400).json({ error: "Données d'abonnement invalides." });
    }

    await pool.query(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`,
      [userId, endpoint, p256dh, authKey]
    );

    res.status(201).json({ message: "Abonnement enregistré." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

// POST /api/notifications/unsubscribe
router.post("/unsubscribe", auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { endpoint } = req.body;

    await pool.query(
      "DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2",
      [userId, endpoint]
    );
    res.json({ message: "Abonnement supprimé." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur serveur." });
  }
});

module.exports = router;