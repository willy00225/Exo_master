const { Pool } = require("pg");

// Si DATABASE_URL est fournie (Railway), on l'utilise AVEC SSL
// Sinon, on utilise la configuration locale (développement)
const baseConfig = {
  max: 20,                          // ← par défaut 10 → 20 connexions simultanées
  idleTimeoutMillis: 30000,         // fermer les connexions idle après 30s
  connectionTimeoutMillis: 10000,   // timeout si pas de connexion dispo en 10s
  statement_timeout: 15000,         // timeout des requêtes lentes (anti-blocage)
};

const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        ...baseConfig,
      }
    : {
        user: "postgres",
        host: "localhost",
        database: "exo_master",
        password: "ReussiteForce@",
        port: 5432,
        ...baseConfig,
      }
);

// ✅ Gestion des erreurs inattendues (ex: ECONNRESET) pour éviter le crash du serveur
pool.on("error", (err) => {
  console.error("⚠️ Erreur inattendue du pool PostgreSQL :", err.message);
});

// Connexion initiale (vérification au démarrage, non bloquante)
pool.connect((err, client, release) => {
  if (err) {
    console.error("Erreur connexion initiale PostgreSQL :", err.message);
  } else {
    console.log("PostgreSQL connecté");
    release();
  }
});

module.exports = pool;