const pool = require('../config/db');

module.exports = async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [req.user.id]
    );
    
    if (result.rows.length === 0 || result.rows[0].role !== 'commercial') {
      return res.status(403).json({ 
        error: 'Accès réservé aux commerciaux.',
        code: 'NOT_COMMERCIAL'
      });
    }
    
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur.' });
  }
};