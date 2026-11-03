const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const admin = require('../middleware/admin');

// Toutes ces routes nécessitent d'être admin
router.use(auth);
router.use(admin);

// ---------------------------------------------------------------------
// GET /api/forms — Lister les formulaires (avec pagination serveur)
// Query: ?page=1&limit=10
// ---------------------------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
    const offset = (page - 1) * limit;

    // Compte total (cast en int pour renvoyer un number natif)
    const countResult = await pool.query(
      'SELECT COUNT(*)::int AS total FROM form_templates'
    );
    const total = countResult.rows[0].total;

    // Page demandée (COUNT casté en int)
    const result = await pool.query(
      `
      SELECT 
        ft.*,
        COUNT(ff.id)::int AS fields_count
      FROM form_templates ft
      LEFT JOIN form_fields ff ON ff.form_template_id = ft.id
      GROUP BY ft.id
      ORDER BY ft.created_at DESC
      LIMIT $1 OFFSET $2
      `,
      [limit, offset]
    );

    res.json({
      forms: result.rows,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement des formulaires.' });
  }
});

// ---------------------------------------------------------------------
// GET /api/forms/:id — Détail d'un formulaire avec ses champs
// ---------------------------------------------------------------------
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const templateResult = await pool.query(
      'SELECT * FROM form_templates WHERE id = $1',
      [id]
    );

    if (templateResult.rows.length === 0) {
      return res.status(404).json({ error: 'Formulaire introuvable.' });
    }

    const fieldsResult = await pool.query(
      'SELECT * FROM form_fields WHERE form_template_id = $1 ORDER BY order_index ASC',
      [id]
    );

    res.json({
      ...templateResult.rows[0],
      fields: fieldsResult.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du chargement du formulaire.' });
  }
});

// ---------------------------------------------------------------------
// POST /api/forms — Créer un nouveau formulaire (vide)
// ---------------------------------------------------------------------
router.post('/', async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Le nom du formulaire est requis.' });
    }

    const result = await pool.query(
      `INSERT INTO form_templates (name, description, created_by)
       VALUES ($1, $2, $3) RETURNING *`,
      [name, description || null, req.user.id]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la création du formulaire.' });
  }
});

// ---------------------------------------------------------------------
// PUT /api/forms/:id — Mettre à jour nom/description
// ---------------------------------------------------------------------
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, is_active } = req.body;

    const result = await pool.query(
      `UPDATE form_templates 
       SET name = COALESCE($1, name),
           description = COALESCE($2, description),
           is_active = COALESCE($3, is_active),
           updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [name, description, is_active, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Formulaire introuvable.' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour.' });
  }
});

// ---------------------------------------------------------------------
// DELETE /api/forms/:id — Supprimer un formulaire (cascade sur les champs)
// ---------------------------------------------------------------------
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'DELETE FROM form_templates WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Formulaire introuvable.' });
    }

    res.json({ message: 'Formulaire supprimé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la suppression.' });
  }
});

// ---------------------------------------------------------------------
// PATCH /api/forms/:id/toggle-active — Basculer actif/inactif
// ---------------------------------------------------------------------
router.patch('/:id/toggle-active', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `UPDATE form_templates 
       SET is_active = NOT is_active, updated_at = NOW()
       WHERE id = $1 RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Formulaire introuvable.' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors du basculement du statut.' });
  }
});

// ---------------------------------------------------------------------
// POST /api/forms/:id/fields — Ajouter un champ au formulaire
// ---------------------------------------------------------------------
router.post('/:id/fields', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      label,
      field_type,
      options,
      placeholder,
      help_text,
      is_required,
    } = req.body;

    if (!label || !field_type) {
      return res.status(400).json({ error: 'Label et type sont requis.' });
    }

    // Déterminer l'ordre : on met à la fin
    const orderResult = await pool.query(
      'SELECT COALESCE(MAX(order_index), -1) + 1 AS next_order FROM form_fields WHERE form_template_id = $1',
      [id]
    );
    const nextOrder = orderResult.rows[0].next_order;

    const result = await pool.query(
      `INSERT INTO form_fields 
       (form_template_id, label, field_type, options, placeholder, help_text, is_required, order_index)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        id,
        label,
        field_type,
        options ? JSON.stringify(options) : null,
        placeholder || null,
        help_text || null,
        is_required || false,
        nextOrder,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de l'ajout du champ." });
  }
});

// ---------------------------------------------------------------------
// PUT /api/forms/fields/:fieldId — Mettre à jour un champ
// ---------------------------------------------------------------------
router.put('/fields/:fieldId', async (req, res) => {
  try {
    const { fieldId } = req.params;
    const {
      label,
      field_type,
      options,
      placeholder,
      help_text,
      is_required,
      order_index,
    } = req.body;

    const result = await pool.query(
      `UPDATE form_fields SET
        label = COALESCE($1, label),
        field_type = COALESCE($2, field_type),
        options = COALESCE($3, options),
        placeholder = COALESCE($4, placeholder),
        help_text = COALESCE($5, help_text),
        is_required = COALESCE($6, is_required),
        order_index = COALESCE($7, order_index)
       WHERE id = $8 RETURNING *`,
      [
        label,
        field_type,
        options ? JSON.stringify(options) : null,
        placeholder,
        help_text,
        is_required,
        order_index,
        fieldId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Champ introuvable.' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la mise à jour du champ.' });
  }
});

// ---------------------------------------------------------------------
// DELETE /api/forms/fields/:fieldId — Supprimer un champ
// ---------------------------------------------------------------------
router.delete('/fields/:fieldId', async (req, res) => {
  try {
    const { fieldId } = req.params;
    const result = await pool.query(
      'DELETE FROM form_fields WHERE id = $1 RETURNING id',
      [fieldId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Champ introuvable.' });
    }

    res.json({ message: 'Champ supprimé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la suppression du champ.' });
  }
});

// ---------------------------------------------------------------------
// POST /api/forms/:id/reorder — Réorganiser les champs
// Body: { orders: [{ id: 1, order_index: 0 }, ...] }
// ---------------------------------------------------------------------
router.post('/:id/reorder', async (req, res) => {
  try {
    const { orders } = req.body;
    if (!Array.isArray(orders)) {
      return res.status(400).json({ error: 'Format invalide.' });
    }

    // Mise à jour en transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const { id, order_index } of orders) {
        await client.query(
          'UPDATE form_fields SET order_index = $1 WHERE id = $2',
          [order_index, id]
        );
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }

    res.json({ message: 'Ordre mis à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur lors de la réorganisation.' });
  }
});

module.exports = router;