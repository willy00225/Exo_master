const express = require('express');
const router = express.Router();
const pool = require('../../config/db');
const auth = require('../../middleware/auth');
const admin = require('../../middleware/admin');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { sendCommercialWelcomeEmail } = require('../../config/mailer');

router.use(auth);
router.use(admin);

// =====================================================================
// GET /api/admin/commercial/overview — Vue temps réel globale
// =====================================================================
router.get('/overview', async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);

    // Compteurs du jour
    const stats = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'commercial') AS commercials_total,
        (SELECT COUNT(*) FROM field_visits WHERE DATE(visit_date) = $1) AS visits_today,
        (SELECT COUNT(*) FROM field_visits WHERE status = 'pending') AS visits_pending,
        (SELECT COUNT(*) FROM prospects WHERE status = 'signed') AS schools_signed,
        (SELECT COUNT(*) FROM prospects) AS prospects_total,
        (SELECT COUNT(*) FROM field_visits WHERE DATE(visit_date) = $1 AND visit_date >= NOW() - INTERVAL '2 hours') AS active_last_2h
    `, [today]);

    // 10 dernières visites (live feed)
    const recentVisits = await pool.query(`
      SELECT
        fv.id, fv.visit_date, fv.outcome, fv.status,
        fv.gps_lat, fv.gps_lng, fv.photo_url,
        u.name AS commercial_name,
        p.school_name AS prospect_name,
        p.city AS prospect_city
      FROM field_visits fv
      LEFT JOIN users u ON u.id = fv.commercial_id
      LEFT JOIN prospects p ON p.id = fv.prospect_id
      ORDER BY fv.visit_date DESC
      LIMIT 10
    `);

    // Classement du mois (top 5)
    const leaderboard = await pool.query(`
      SELECT
        u.id, u.name, u.zone,
        COUNT(fv.id) AS visits_count,
        COUNT(fv.id) FILTER (WHERE fv.outcome = 'signed') AS signed_count
      FROM users u
      LEFT JOIN field_visits fv ON fv.commercial_id = u.id
        AND fv.visit_date >= DATE_TRUNC('month', NOW())
        AND fv.status = 'approved'
      WHERE u.role = 'commercial'
      GROUP BY u.id, u.name, u.zone
      ORDER BY signed_count DESC, visits_count DESC
      LIMIT 5
    `);

    // Objectifs actifs (progression)
    const objectives = await pool.query(`
      SELECT
        co.*,
        u.name AS commercial_name,
        (
          SELECT COUNT(*) FROM field_visits fv
          WHERE fv.commercial_id = co.commercial_id
            AND fv.visit_date BETWEEN co.period_start AND co.period_end
            AND fv.status = 'approved'
        ) AS visits_done,
        (
          SELECT COUNT(*) FROM field_visits fv
          WHERE fv.commercial_id = co.commercial_id
            AND fv.visit_date BETWEEN co.period_start AND co.period_end
            AND fv.outcome = 'signed'
            AND fv.status = 'approved'
        ) AS signings_done
      FROM commercial_objectives co
      JOIN users u ON u.id = co.commercial_id
      WHERE co.period_end >= $1
      ORDER BY co.period_end ASC
      LIMIT 10
    `, [today]);

    res.json({
      stats: stats.rows[0],
      recent_visits: recentVisits.rows,
      leaderboard: leaderboard.rows,
      objectives: objectives.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement de l\'overview.' });
  }
});

// =====================================================================
// GET /api/admin/commercial/commercials — Liste des commerciaux
// =====================================================================
router.get('/commercials', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id, u.name, u.email, u.phone, u.zone, u.commission_rate, u.hired_at,
        COUNT(fv.id) FILTER (WHERE DATE(fv.visit_date) = CURRENT_DATE) AS visits_today,
        COUNT(fv.id) FILTER (WHERE fv.status = 'pending') AS visits_pending,
        COUNT(p.id) FILTER (WHERE p.status = 'signed') AS schools_signed
      FROM users u
      LEFT JOIN field_visits fv ON fv.commercial_id = u.id
      LEFT JOIN prospects p ON p.assigned_to = u.id
      WHERE u.role = 'commercial'
      GROUP BY u.id
      ORDER BY u.name ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement des commerciaux.' });
  }
});

// =====================================================================
// GET /api/admin/commercial/visits — Toutes les visites avec filtres
// Query: ?status=pending&commercial_id=2&from=2026-01-01&to=2026-12-31&page=1&limit=20
// =====================================================================
router.get('/visits', async (req, res) => {
  try {
    const { status, commercial_id, from, to, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const params = [];
    const conditions = [];

    if (status) {
      params.push(status);
      conditions.push(`fv.status = $${params.length}`);
    }
    if (commercial_id) {
      params.push(commercial_id);
      conditions.push(`fv.commercial_id = $${params.length}`);
    }
    if (from) {
      params.push(from);
      conditions.push(`DATE(fv.visit_date) >= $${params.length}`);
    }
    if (to) {
      params.push(to);
      conditions.push(`DATE(fv.visit_date) <= $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await pool.query(
      `SELECT COUNT(*) FROM field_visits fv ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    params.push(parseInt(limit));
    const limitIdx = params.length;
    params.push(offset);
    const offsetIdx = params.length;

    const dataResult = await pool.query(`
      SELECT
        fv.*,
        u.name AS commercial_name,
        p.school_name AS prospect_name,
        p.city AS prospect_city,
        p.address AS prospect_address,
        ft.name AS form_name,
        validator.name AS validator_name
      FROM field_visits fv
      LEFT JOIN users u ON u.id = fv.commercial_id
      LEFT JOIN prospects p ON p.id = fv.prospect_id
      LEFT JOIN form_templates ft ON ft.id = fv.form_template_id
      LEFT JOIN users validator ON validator.id = fv.validated_by
      ${whereClause}
      ORDER BY fv.visit_date DESC
      LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `, params);

    res.json({
      visits: dataResult.rows,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit)),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement des visites.' });
  }
});

// =====================================================================
// PUT /api/admin/commercial/visits/:id/validate — Approuver une visite
// =====================================================================
router.put('/visits/:id/validate', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE field_visits
       SET status = 'approved', validated_by = $1, validated_at = NOW()
       WHERE id = $2 AND status = 'pending'
       RETURNING *`,
      [req.user.id, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Visite introuvable ou déjà traitée.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la validation.' });
  }
});

// =====================================================================
// PUT /api/admin/commercial/visits/:id/reject — Rejeter une visite
// =====================================================================
router.put('/visits/:id/reject', async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const result = await pool.query(
      `UPDATE field_visits
       SET status = 'rejected', validated_by = $1, validated_at = NOW(),
           rejection_reason = $2
       WHERE id = $3 AND status = 'pending'
       RETURNING *`,
      [req.user.id, reason || null, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Visite introuvable ou déjà traitée.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du rejet.' });
  }
});

// =====================================================================
// GET /api/admin/commercial/visits/:id — Détail complet d'une visite
// =====================================================================
router.get('/visits/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT
        fv.*,
        u.name AS commercial_name,
        u.email AS commercial_email,
        p.school_name AS prospect_name,
        p.city AS prospect_city,
        p.address AS prospect_address,
        p.contact_name AS prospect_contact,
        p.contact_phone AS prospect_phone,
        ft.name AS form_name,
        validator.name AS validator_name
      FROM field_visits fv
      LEFT JOIN users u ON u.id = fv.commercial_id
      LEFT JOIN prospects p ON p.id = fv.prospect_id
      LEFT JOIN form_templates ft ON ft.id = fv.form_template_id
      LEFT JOIN users validator ON validator.id = fv.validated_by
      WHERE fv.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Visite introuvable.' });
    }

    // Charger les champs du formulaire pour afficher les labels des réponses
    const formTemplateId = result.rows[0].form_template_id;
    let fields = [];
    if (formTemplateId) {
      const fieldsResult = await pool.query(
        'SELECT * FROM form_fields WHERE form_template_id = $1 ORDER BY order_index ASC',
        [formTemplateId]
      );
      fields = fieldsResult.rows;
    }

    res.json({ visit: result.rows[0], fields });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement de la visite.' });
  }
});

// =====================================================================
// OBJECTIFS
// =====================================================================

// GET /api/admin/commercial/objectives — Tous les objectifs
router.get('/objectives', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        co.*,
        u.name AS commercial_name,
        u.zone AS commercial_zone,
        (
          SELECT COUNT(*) FROM field_visits fv
          WHERE fv.commercial_id = co.commercial_id
            AND DATE(fv.visit_date) BETWEEN co.period_start AND co.period_end
            AND fv.status = 'approved'
        ) AS visits_done,
        (
          SELECT COUNT(*) FROM field_visits fv
          WHERE fv.commercial_id = co.commercial_id
            AND DATE(fv.visit_date) BETWEEN co.period_start AND co.period_end
            AND fv.outcome = 'signed' AND fv.status = 'approved'
        ) AS signings_done
      FROM commercial_objectives co
      JOIN users u ON u.id = co.commercial_id
      ORDER BY co.period_end DESC, co.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement des objectifs.' });
  }
});

// POST /api/admin/commercial/objectives — Créer un objectif
router.post('/objectives', async (req, res) => {
  try {
    const {
      commercial_id, period_start, period_end,
      target_visits, target_signings, target_schools, target_revenue
    } = req.body;

    if (!commercial_id || !period_start || !period_end) {
      return res.status(400).json({ error: 'Commercial et période requis.' });
    }
    if (period_start > period_end) {
      return res.status(400).json({ error: 'La date de début doit précéder la fin.' });
    }

    const result = await pool.query(
      `INSERT INTO commercial_objectives
        (commercial_id, period_start, period_end, target_visits, target_signings, target_schools, target_revenue, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        commercial_id, period_start, period_end,
        target_visits || 0, target_signings || 0, target_schools || 0, target_revenue || 0,
        req.user.id,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la création de l\'objectif.' });
  }
});

// PUT /api/admin/commercial/objectives/:id — Modifier
router.put('/objectives/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      period_start, period_end, target_visits, target_signings, target_schools, target_revenue
    } = req.body;

    const result = await pool.query(
      `UPDATE commercial_objectives SET
        period_start = COALESCE($1, period_start),
        period_end = COALESCE($2, period_end),
        target_visits = COALESCE($3, target_visits),
        target_signings = COALESCE($4, target_signings),
        target_schools = COALESCE($5, target_schools),
        target_revenue = COALESCE($6, target_revenue)
       WHERE id = $7 RETURNING *`,
      [period_start, period_end, target_visits, target_signings, target_schools, target_revenue, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Introuvable.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
});

// DELETE /api/admin/commercial/objectives/:id — Supprimer
router.delete('/objectives/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM commercial_objectives WHERE id = $1', [req.params.id]);
    res.json({ message: 'Objectif supprimé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
});

// =====================================================================
// COMMISSIONS
// =====================================================================

// GET /api/admin/commercial/commissions — Liste avec filtres
router.get('/commissions', async (req, res) => {
  try {
    const { status, commercial_id, month } = req.query;
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status);
      conditions.push(`c.status = $${params.length}`);
    }
    if (commercial_id) {
      params.push(commercial_id);
      conditions.push(`c.commercial_id = $${params.length}`);
    }
    if (month) {
      params.push(month);
      conditions.push(`TO_CHAR(c.created_at, 'YYYY-MM') = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await pool.query(`
      SELECT
        c.*,
        u.name AS commercial_name,
        p.school_name AS prospect_name
      FROM commissions c
      JOIN users u ON u.id = c.commercial_id
      LEFT JOIN prospects p ON p.id = c.prospect_id
      ${whereClause}
      ORDER BY c.created_at DESC
    `, params);

    // Totaux par statut
    const totals = await pool.query(`
      SELECT
        COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END), 0) AS approved,
        COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) AS paid
      FROM commissions
    `);

    res.json({
      commissions: result.rows,
      totals: totals.rows[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement des commissions.' });
  }
});

// POST /api/admin/commercial/commissions/auto-generate — Génère auto pour les visites signées
router.post('/commissions/auto-generate', async (req, res) => {
  try {
    // On cherche les visites validées avec outcome='signed', contract_value non null,
    // et qui n'ont pas encore de commission associée
    const candidates = await pool.query(`
      SELECT fv.id, fv.commercial_id, fv.prospect_id, fv.contract_value,
             u.commission_rate
      FROM field_visits fv
      JOIN users u ON u.id = fv.commercial_id
      LEFT JOIN commissions c ON c.visit_id = fv.id
      WHERE fv.outcome = 'signed'
        AND fv.status = 'approved'
        AND fv.contract_value IS NOT NULL
        AND fv.contract_value > 0
        AND u.commission_rate > 0
        AND c.id IS NULL
    `);

    const created = [];
    for (const row of candidates.rows) {
      const amount = Math.round(row.contract_value * (row.commission_rate / 100));
      const result = await pool.query(
        `INSERT INTO commissions
          (commercial_id, prospect_id, visit_id, amount, rate_applied, base_amount, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'pending') RETURNING *`,
        [row.commercial_id, row.prospect_id, row.id, amount, row.commission_rate, row.contract_value]
      );
      created.push(result.rows[0]);
    }

    res.json({
      message: `${created.length} commission(s) générée(s).`,
      created,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la génération.' });
  }
});

// POST /api/admin/commercial/commissions — Créer manuellement
router.post('/commissions', async (req, res) => {
  try {
    const { commercial_id, prospect_id, amount, notes } = req.body;
    if (!commercial_id || !amount) {
      return res.status(400).json({ error: 'Commercial et montant requis.' });
    }
    const result = await pool.query(
      `INSERT INTO commissions (commercial_id, prospect_id, amount, notes, status)
       VALUES ($1, $2, $3, $4, 'pending') RETURNING *`,
      [commercial_id, prospect_id || null, amount, notes || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la création.' });
  }
});

// PUT /api/admin/commercial/commissions/:id/approve — Approuver
router.put('/commissions/:id/approve', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE commissions SET status = 'approved', approved_by = $1, approved_at = NOW()
       WHERE id = $2 AND status = 'pending' RETURNING *`,
      [req.user.id, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Commission introuvable ou déjà traitée.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de l\'approbation.' });
  }
});

// PUT /api/admin/commercial/commissions/:id/pay — Marquer payée
router.put('/commissions/:id/pay', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE commissions SET status = 'paid', paid_at = NOW()
       WHERE id = $1 AND status = 'approved' RETURNING *`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Commission introuvable ou déjà payée.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du paiement.' });
  }
});

// PUT /api/admin/commercial/commissions/:id/cancel — Annuler
router.put('/commissions/:id/cancel', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE commissions SET status = 'cancelled'
       WHERE id = $1 AND status IN ('pending', 'approved') RETURNING *`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Commission introuvable.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de l\'annulation.' });
  }
});

// =====================================================================
// EXPORTS CSV
// =====================================================================

const csvEscape = (val) => {
  if (val === null || val === undefined) return '';
  const s = String(val).replace(/"/g, '""');
  return /[",\n]/.test(s) ? `"${s}"` : s;
};

// GET /api/admin/commercial/export/visits.csv — Export des visites
router.get('/export/visits.csv', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        fv.id, fv.visit_date, fv.visit_type, fv.outcome, fv.status,
        fv.duration_minutes, fv.gps_lat, fv.gps_lng, fv.contract_value,
        u.name AS commercial_name, u.zone,
        p.school_name, p.city
      FROM field_visits fv
      LEFT JOIN users u ON u.id = fv.commercial_id
      LEFT JOIN prospects p ON p.id = fv.prospect_id
      ORDER BY fv.visit_date DESC
    `);

    const headers = [
      'ID', 'Date', 'Commercial', 'Zone', 'École', 'Ville',
      'Type', 'Issue', 'Statut', 'Durée (min)', 'GPS Lat', 'GPS Lng',
      'Valeur contrat (FCFA)',
    ];
    const lines = [headers.join(',')];
    for (const r of result.rows) {
      lines.push([
        r.id, r.visit_date, r.commercial_name, r.zone, r.school_name, r.city,
        r.visit_type, r.outcome, r.status, r.duration_minutes,
        r.gps_lat, r.gps_lng, r.contract_value,
      ].map(csvEscape).join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="visites-${new Date().toISOString().slice(0,10)}.csv"`);
    res.send('\uFEFF' + lines.join('\n'));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de l\'export.' });
  }
});

// GET /api/admin/commercial/export/commissions.csv — Export des commissions
router.get('/export/commissions.csv', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        c.id, c.created_at, c.status, c.amount, c.rate_applied, c.base_amount,
        c.approved_at, c.paid_at,
        u.name AS commercial_name,
        p.school_name AS prospect_name
      FROM commissions c
      JOIN users u ON u.id = c.commercial_id
      LEFT JOIN prospects p ON p.id = c.prospect_id
      ORDER BY c.created_at DESC
    `);

    const headers = [
      'ID', 'Date création', 'Commercial', 'École', 'Statut',
      'Montant (FCFA)', 'Taux (%)', 'Base (FCFA)',
      'Date approbation', 'Date paiement',
    ];
    const lines = [headers.join(',')];
    for (const r of result.rows) {
      lines.push([
        r.id, r.created_at, r.commercial_name, r.prospect_name, r.status,
        r.amount, r.rate_applied, r.base_amount, r.approved_at, r.paid_at,
      ].map(csvEscape).join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="commissions-${new Date().toISOString().slice(0,10)}.csv"`);
    res.send('\uFEFF' + lines.join('\n'));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de l\'export.' });
  }
});

// =====================================================================
// PUT /api/admin/commercial/visits/:id/contract — Enregistrer la valeur du contrat
// =====================================================================
router.put('/visits/:id/contract', async (req, res) => {
  try {
    const { contract_value } = req.body;
    const result = await pool.query(
      `UPDATE field_visits SET contract_value = $1 WHERE id = $2 RETURNING *`,
      [contract_value || null, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Visite introuvable.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur.' });
  }
});

// =====================================================================
// CREATE COMMERCIAL — Admin crée un compte commercial
// =====================================================================
router.post('/create', async (req, res) => {
  try {
    const { name, email, phone, zone, commission_rate } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: 'Nom et email requis.' });
    }

    // Vérifier email unique
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Cet email est déjà utilisé.' });
    }

    // Générer mot de passe temporaire lisible (ex: Exo-A1B2C3D4)
    const tempPassword = 'Exo-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    // Créer l'utilisateur (email vérifié directement — c'est l'admin qui crée)
    const result = await pool.query(
      `INSERT INTO users
        (name, email, password, role, email_verified, phone, zone, commission_rate, hired_at)
       VALUES ($1, $2, $3, 'commercial', true, $4, $5, $6, CURRENT_DATE)
       RETURNING id, name, email, phone, zone, commission_rate, hired_at`,
      [name, email, hashedPassword, phone || null, zone || null, commission_rate || 0]
    );

    // Envoi email (non bloquant — l'admin a le mot de passe de toute façon)
    try {
      await sendCommercialWelcomeEmail({
        name,
        email,
        tempPassword,
        loginUrl: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/login`,
      });
    } catch (mailErr) {
      console.error('Erreur envoi email commercial:', mailErr.message);
    }

    res.status(201).json({
      user: result.rows[0],
      tempPassword, // ⚠️ renvoyé une seule fois à l'admin pour affichage
      message: 'Compte commercial créé. Email envoyé avec mot de passe temporaire.',
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la création.' });
  }
});

// =====================================================================
// RESET PASSWORD COMMERCIAL — Admin régénère un mot de passe temporaire
// =====================================================================
router.put('/:id/reset-password', async (req, res) => {
  try {
    const { id } = req.params;

    const check = await pool.query(
      "SELECT id, name, email FROM users WHERE id = $1 AND role = 'commercial'",
      [id]
    );
    if (check.rows.length === 0) {
      return res.status(404).json({ error: 'Commercial introuvable.' });
    }

    const tempPassword = 'Exo-' + crypto.randomBytes(4).toString('hex').toUpperCase();
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    await pool.query('UPDATE users SET password = $1 WHERE id = $2', [hashedPassword, id]);

    try {
      await sendCommercialWelcomeEmail({
        name: check.rows[0].name,
        email: check.rows[0].email,
        tempPassword,
        loginUrl: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/login`,
        isReset: true,
      });
    } catch (mailErr) {
      console.error('Erreur email reset:', mailErr.message);
    }

    res.json({
      tempPassword,
      message: 'Nouveau mot de passe généré et email envoyé.',
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur.' });
  }
});

module.exports = router;