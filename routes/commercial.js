const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const commercial = require('../middleware/commercial');
const uploadVisit = require('../middleware/uploadVisit');

// Toutes les routes nécessitent d'être commercial
router.use(auth);
router.use(commercial);

// ---------------------------------------------------------------------
// GET /api/commercial/dashboard — Stats du jour + objectifs
// ---------------------------------------------------------------------
router.get('/dashboard', async (req, res) => {
  try {
    const commercialId = req.user.id;
    const today = new Date().toISOString().slice(0, 10);

    // Visites du jour
    const visitsToday = await pool.query(
      `SELECT COUNT(*) AS count FROM field_visits
       WHERE commercial_id = $1 AND DATE(visit_date) = $2`,
      [commercialId, today]
    );

    // Visites en attente de validation
    const pendingVisits = await pool.query(
      `SELECT COUNT(*) AS count FROM field_visits
       WHERE commercial_id = $1 AND status = 'pending'`,
      [commercialId]
    );

    // Prospects assignés (total + par statut)
    const prospectsStats = await pool.query(
      `SELECT 
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'signed') AS signed,
        COUNT(*) FILTER (WHERE status IN ('meeting', 'trial')) AS in_progress
       FROM prospects WHERE assigned_to = $1`,
      [commercialId]
    );

    // Objectif en cours (celui qui couvre aujourd'hui)
    const objective = await pool.query(
      `SELECT * FROM commercial_objectives
       WHERE commercial_id = $1
       AND period_start <= $2
       AND period_end >= $2
       ORDER BY period_start DESC LIMIT 1`,
      [commercialId, today]
    );

    // Commissions du mois (en attente + approuvées)
    const commissions = await pool.query(
      `SELECT 
        COALESCE(SUM(CASE WHEN status = 'pending' THEN amount ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END), 0) AS approved,
        COALESCE(SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END), 0) AS paid
       FROM commissions
       WHERE commercial_id = $1
       AND created_at >= DATE_TRUNC('month', NOW())`,
      [commercialId]
    );

    // 5 dernières visites
    const recentVisits = await pool.query(
      `SELECT fv.id, fv.visit_date, fv.outcome, fv.status,
              p.school_name AS prospect_name
       FROM field_visits fv
       LEFT JOIN prospects p ON p.id = fv.prospect_id
       WHERE fv.commercial_id = $1
       ORDER BY fv.visit_date DESC LIMIT 5`,
      [commercialId]
    );

    // Prochaines actions
    const nextActions = await pool.query(
      `SELECT fv.id, fv.next_action, fv.next_action_date,
              p.school_name AS prospect_name
       FROM field_visits fv
       LEFT JOIN prospects p ON p.id = fv.prospect_id
       WHERE fv.commercial_id = $1
       AND fv.next_action_date IS NOT NULL
       AND fv.next_action_date >= $2
       ORDER BY fv.next_action_date ASC
       LIMIT 5`,
      [commercialId, today]
    );

    res.json({
      visits_today: parseInt(visitsToday.rows[0].count),
      pending_visits: parseInt(pendingVisits.rows[0].count),
      prospects: {
        total: parseInt(prospectsStats.rows[0].total),
        signed: parseInt(prospectsStats.rows[0].signed),
        in_progress: parseInt(prospectsStats.rows[0].in_progress),
      },
      objective: objective.rows[0] || null,
      commissions: {
        pending: parseInt(commissions.rows[0].pending),
        approved: parseInt(commissions.rows[0].approved),
        paid: parseInt(commissions.rows[0].paid),
      },
      recent_visits: recentVisits.rows,
      next_actions: nextActions.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement du dashboard.' });
  }
});

// ---------------------------------------------------------------------
// GET /api/commercial/profile — Profil du commercial connecté
// ---------------------------------------------------------------------
router.get('/profile', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, phone, zone, commission_rate, hired_at, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Profil introuvable.' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

// ---------------------------------------------------------------------
// GET /api/commercial/prospects — Écoles assignées au commercial
// ---------------------------------------------------------------------
router.get('/prospects', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, school_name, city, address, contact_name, contact_phone,
              contact_email, status, expected_students, notes
       FROM prospects
       WHERE assigned_to = $1
       ORDER BY school_name ASC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement des écoles.' });
  }
});

// ---------------------------------------------------------------------
// POST /api/commercial/prospects — Créer une nouvelle école
// ---------------------------------------------------------------------
router.post('/prospects', async (req, res) => {
  try {
    const { school_name, city, address, contact_name, contact_phone, contact_email, expected_students } = req.body;
    if (!school_name) {
      return res.status(400).json({ error: 'Le nom de l\'école est requis.' });
    }
    const result = await pool.query(
      `INSERT INTO prospects
        (school_name, city, address, contact_name, contact_phone, contact_email, expected_students, assigned_to, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
       RETURNING *`,
      [school_name, city || null, address || null, contact_name || null,
       contact_phone || null, contact_email || null, expected_students || null, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la création de l\'école.' });
  }
});

// ---------------------------------------------------------------------
// GET /api/commercial/forms/active — Formulaire actif à utiliser
// ---------------------------------------------------------------------
router.get('/forms/active', async (req, res) => {
  try {
    const template = await pool.query(
      `SELECT * FROM form_templates WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1`
    );
    if (template.rows.length === 0) {
      return res.json({ template: null, fields: [] });
    }
    const fields = await pool.query(
      `SELECT * FROM form_fields WHERE form_template_id = $1 ORDER BY order_index ASC`,
      [template.rows[0].id]
    );
    res.json({ template: template.rows[0], fields: fields.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement du formulaire.' });
  }
});

// ---------------------------------------------------------------------
// POST /api/commercial/visits — Soumettre une visite
// ---------------------------------------------------------------------
router.post('/visits', uploadVisit.single('photo'), async (req, res) => {
  try {
    const {
      prospect_id,
      form_template_id,
      visit_type,
      outcome,
      duration_minutes,
      gps_lat,
      gps_lng,
      gps_accuracy,
      answers,          // string JSON envoyé par le client
      notes,
      next_action,
      next_action_date,
    } = req.body;

    if (!prospect_id) {
      return res.status(400).json({ error: 'L\'école est requise.' });
    }

    // Vérifier que l'école est bien assignée au commercial
    const check = await pool.query(
      'SELECT id FROM prospects WHERE id = $1 AND assigned_to = $2',
      [prospect_id, req.user.id]
    );
    if (check.rows.length === 0) {
      return res.status(403).json({ error: 'Cette école ne vous est pas assignée.' });
    }

    // Parser les réponses JSON
    let parsedAnswers = {};
    if (answers) {
      try { parsedAnswers = JSON.parse(answers); }
      catch { parsedAnswers = {}; }
    }

    const photoUrl = req.file ? `/uploads/visits/${req.file.filename}` : null;

    const result = await pool.query(
      `INSERT INTO field_visits
        (commercial_id, prospect_id, form_template_id, visit_type, outcome,
         duration_minutes, gps_lat, gps_lng, gps_accuracy, photo_url,
         answers, notes, next_action, next_action_date, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'pending')
       RETURNING *`,
      [
        req.user.id,
        prospect_id,
        form_template_id || null,
        visit_type || null,
        outcome || null,
        duration_minutes ? parseInt(duration_minutes) : null,
        gps_lat ? parseFloat(gps_lat) : null,
        gps_lng ? parseFloat(gps_lng) : null,
        gps_accuracy ? parseFloat(gps_accuracy) : null,
        photoUrl,
        JSON.stringify(parsedAnswers),
        notes || null,
        next_action || null,
        next_action_date || null,
      ]
    );

    // Mettre à jour le statut du prospect selon l'issue
    if (outcome === 'signed') {
      await pool.query(
        `UPDATE prospects SET status = 'signed', updated_at = NOW() WHERE id = $1`,
        [prospect_id]
      );
    } else if (outcome === 'positive') {
      await pool.query(
        `UPDATE prospects SET status = 'meeting', updated_at = NOW() WHERE id = $1 AND status = 'new'`,
        [prospect_id]
      );
    } else if (outcome === 'neutral') {
      await pool.query(
        `UPDATE prospects SET status = 'contacted', updated_at = NOW() WHERE id = $1 AND status = 'new'`,
        [prospect_id]
      );
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de l\'enregistrement de la visite.' });
  }
});

// ---------------------------------------------------------------------
// POST /api/commercial/daily-report — Soumettre le point du jour
// ---------------------------------------------------------------------
router.post('/daily-report', async (req, res) => {
  try {
    const {
      report_date,
      visits_count,
      prospects_contacted,
      meetings_done,
      deals_signed,
      km_traveled,
      expenses,
      mood,
      blockers,
      summary,
    } = req.body;

    if (!report_date) {
      return res.status(400).json({ error: 'La date est requise.' });
    }

    const result = await pool.query(
      `INSERT INTO daily_reports
        (commercial_id, report_date, visits_count, prospects_contacted, meetings_done,
         deals_signed, km_traveled, expenses, mood, blockers, summary)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (commercial_id, report_date)
       DO UPDATE SET
         visits_count = EXCLUDED.visits_count,
         prospects_contacted = EXCLUDED.prospects_contacted,
         meetings_done = EXCLUDED.meetings_done,
         deals_signed = EXCLUDED.deals_signed,
         km_traveled = EXCLUDED.km_traveled,
         expenses = EXCLUDED.expenses,
         mood = EXCLUDED.mood,
         blockers = EXCLUDED.blockers,
         summary = EXCLUDED.summary,
         submitted_at = NOW()
       RETURNING *`,
      [
        req.user.id,
        report_date,
        visits_count || 0,
        prospects_contacted || 0,
        meetings_done || 0,
        deals_signed || 0,
        km_traveled || null,
        expenses || null,
        mood || null,
        blockers || null,
        summary || null,
      ]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de l\'enregistrement du point.' });
  }
});

// ---------------------------------------------------------------------
// GET /api/commercial/daily-report/:date — Lire le point d'un jour
// ---------------------------------------------------------------------
router.get('/daily-report/:date', async (req, res) => {
  try {
    const { date } = req.params;
    const result = await pool.query(
      `SELECT * FROM daily_reports
       WHERE commercial_id = $1 AND report_date = $2`,
      [req.user.id, date]
    );
    res.json(result.rows[0] || null);
  } catch (err) {
    console.error('[DAILY-REPORT GET] Erreur:', err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
});

module.exports = router;