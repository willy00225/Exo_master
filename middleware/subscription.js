const pool = require("../config/db");

// Cache en mémoire : { userId: { checkedAt, valid } }
// Objectif : 1 SELECT au lieu de 1-2 SELECT par requête, sur une fenêtre de 60s
const subscriptionCache = new Map();
const CACHE_TTL_MS = 60 * 1000;

// Nettoyage périodique
setInterval(() => {
  const now = Date.now();
  for (const [userId, entry] of subscriptionCache.entries()) {
    if (now - entry.checkedAt > CACHE_TTL_MS * 5) subscriptionCache.delete(userId);
  }
}, CACHE_TTL_MS).unref?.();

module.exports = async function (req, res, next) {
  const userId = req.user.id;
  const now = Date.now();

  // Cache HIT sur résultat POSITIF uniquement.
  // (Un résultat négatif n'est pas caché : si l'élève vient de payer, on veut le laisser passer tout de suite.)
  const cached = subscriptionCache.get(userId);
  if (cached && cached.valid && now - cached.checkedAt < CACHE_TTL_MS) {
    return next();
  }

  try {
    const user = await pool.query(
      "SELECT role, subscription_expires, school_id FROM users WHERE id = $1",
      [userId]
    );

    if (user.rows.length === 0) {
      return res.status(404).json({ error: "Utilisateur non trouvé." });
    }

    // Admin/prof : laisse passer + cache positif
    if (user.rows[0].role !== 'student') {
      subscriptionCache.set(userId, { valid: true, checkedAt: now });
      return next();
    }

    // Abonnement individuel actif
    let expires = user.rows[0].subscription_expires;
    if (expires && new Date(expires) >= new Date()) {
      subscriptionCache.set(userId, { valid: true, checkedAt: now });
      return next();
    }

    // Abonnement école actif
    const schoolId = user.rows[0].school_id;
    if (schoolId) {
      const school = await pool.query(
        "SELECT subscription_expires FROM schools WHERE id = $1",
        [schoolId]
      );
      if (school.rows.length > 0 && school.rows[0].subscription_expires && new Date(school.rows[0].subscription_expires) >= new Date()) {
        subscriptionCache.set(userId, { valid: true, checkedAt: now });
        return next();
      }
    }

    // Pas d'abonnement valide — on ne cache PAS (l'élève doit pouvoir réessayer après paiement)
    return res.status(403).json({
      error: "Abonnement expiré ou inexistant. Veuillez souscrire un abonnement.",
    });
  } catch (err) {
    console.error("Erreur middleware subscription:", err.message);
    res.status(500).json({ error: "Erreur serveur lors de la vérification de l'abonnement." });
  }
};