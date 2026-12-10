const express = require("express");
const router = express.Router();
const pool = require("../config/db");
const auth = require("../middleware/auth");
const subscription = require("../middleware/subscription");
const presence = require("../middleware/presence");
// [NOTIF] Helper qui insère dans la table notifications + envoie le web push
const { createNotification } = require("../utils/notificationHelper");

router.use(auth);
router.use(presence);
router.use(subscription);

// [FIX] Fallback time_limit si absent
const calculateTimeLimit = (difficulty, questionCount) => {
  const baseTime = { easy: 45, medium: 60, hard: 90, very_hard: 120 };
  return (baseTime[difficulty] || 60) * questionCount;
};

// ------------------------------------------------------------------
// GET /api/challenges/pending – Défis reçus et envoyés en cours
// ------------------------------------------------------------------
router.get("/pending", async (req, res) => {
  try {
    const userId = req.user.id;

    const received = await pool.query(
      `SELECT c.id, c.challenger_id, c.challenged_id, c.quiz_id, c.status,
              c.challenger_score, c.challenged_score,
              u.name AS challenger_name, q.title AS quiz_title,
              EXISTS (
                SELECT 1 FROM quiz_attempts qa
                WHERE qa.challenge_id = c.id
                  AND qa.user_id = $1
                  AND qa.completed_at IS NOT NULL
              ) AS has_played
       FROM challenges c
       JOIN users u ON c.challenger_id = u.id
       JOIN quizzes q ON c.quiz_id = q.id
       WHERE c.challenged_id = $1
         AND c.winner_id IS NULL
         AND (
           (c.status = 'pending'  AND c.created_at  > NOW() - INTERVAL '24 hours')
           OR
           (c.status = 'accepted' AND COALESCE(c.accepted_at, c.created_at) > NOW() - INTERVAL '72 hours')
         )
       ORDER BY c.created_at DESC`,
      [userId]
    );

    const sent = await pool.query(
      `SELECT c.id, c.challenger_id, c.challenged_id, c.quiz_id, c.status,
              c.challenger_score, c.challenged_score,
              u.name AS challenged_name, q.title AS quiz_title,
              EXISTS (
                SELECT 1 FROM quiz_attempts qa
                WHERE qa.challenge_id = c.id
                  AND qa.user_id = $1
                  AND qa.completed_at IS NOT NULL
              ) AS has_played
       FROM challenges c
       JOIN users u ON c.challenged_id = u.id
       JOIN quizzes q ON c.quiz_id = q.id
       WHERE c.challenger_id = $1
         AND c.winner_id IS NULL
         AND (
           (c.status = 'pending'  AND c.created_at  > NOW() - INTERVAL '24 hours')
           OR
           (c.status = 'accepted' AND COALESCE(c.accepted_at, c.created_at) > NOW() - INTERVAL '72 hours')
         )
       ORDER BY c.created_at DESC`,
      [userId]
    );

    res.json({ received: received.rows, sent: sent.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la récupération des défis." });
  }
});

// ------------------------------------------------------------------
// GET /api/challenges/history – Historique des défis terminés
// ------------------------------------------------------------------
router.get("/history", async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      `SELECT c.id, c.challenger_id, c.challenged_id, c.quiz_id,
              c.challenger_score, c.challenged_score, c.winner_id,
              u1.name AS challenger_name, u2.name AS challenged_name,
              q.title AS quiz_title
       FROM challenges c
       JOIN users u1 ON c.challenger_id = u1.id
       JOIN users u2 ON c.challenged_id = u2.id
       JOIN quizzes q ON c.quiz_id = q.id
       WHERE (c.challenger_id = $1 OR c.challenged_id = $1)
         AND c.status = 'completed'
       ORDER BY c.completed_at DESC`,
      [userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la récupération de l'historique." });
  }
});

// ------------------------------------------------------------------
// POST /api/challenges – Créer un défi
// [FIX PRINCIPAL] Anti-doublon PAR PAIRE, plus PAR CIBLE.
// A peut défier B et C simultanément. A ne peut PAS défier 2× le même B.
// ------------------------------------------------------------------
router.post("/", async (req, res) => {
  try {
    const { challenged_id, quiz_id } = req.body;
    const challengerId = req.user.id;

    if (!challenged_id || !quiz_id) {
      return res.status(400).json({ error: "Paramètres manquants." });
    }
    if (parseInt(challenged_id) === parseInt(challengerId)) {
      return res.status(400).json({ error: "Tu ne peux pas te défier toi-même." });
    }

    const existingChallenge = await pool.query(
      `SELECT id FROM challenges
       WHERE (
         (challenger_id = $1 AND challenged_id = $2)
         OR
         (challenger_id = $2 AND challenged_id = $1)
       )
         AND winner_id IS NULL
         AND (
           (status = 'pending'  AND created_at  > NOW() - INTERVAL '24 hours')
           OR
           (status = 'accepted' AND COALESCE(accepted_at, created_at) > NOW() - INTERVAL '72 hours')
         )
       LIMIT 1`,
      [challengerId, challenged_id]
    );

    if (existingChallenge.rows.length > 0) {
      const userRes = await pool.query("SELECT name FROM users WHERE id = $1", [challenged_id]);
      const name = userRes.rows[0]?.name || "Cet élève";
      return res.status(400).json({
        error: `Vous avez déjà un défi en cours avec ${name}. Terminez-le ou annulez-le avant d'en lancer un nouveau.`,
      });
    }

    const result = await pool.query(
      `INSERT INTO challenges (challenger_id, challenged_id, quiz_id, status)
       VALUES ($1, $2, $3, 'pending') RETURNING *`,
      [challengerId, challenged_id, quiz_id]
    );

    // [NOTIF] Notifier le destinataire qu'il vient de recevoir un défi
    try {
      const info = await pool.query(
        `SELECT u.name AS challenger_name, q.title AS quiz_title
         FROM users u, quizzes q
         WHERE u.id = $1 AND q.id = $2`,
        [challengerId, quiz_id]
      );
      const challengerName = info.rows[0]?.challenger_name || "Un élève";
      const quizTitle = info.rows[0]?.quiz_title || "un quiz";
      await createNotification({
        userId: challenged_id,
        message: `⚔️ ${challengerName} te défie sur "${quizTitle}"`,
        type: "challenge",
        link: "/student/challenges",
      });
    } catch (notifErr) {
      console.error("[challenges] Erreur notification défi reçu:", notifErr.message);
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la création du défi." });
  }
});

// ------------------------------------------------------------------
// DELETE /api/challenges/:id – Annuler un défi envoyé
// [NEW] Le challenger peut retirer son défi tant que personne n'a joué.
// ------------------------------------------------------------------
router.delete("/:id", async (req, res) => {
  try {
    const challengeId = req.params.id;
    const userId = req.user.id;

    const challenge = await pool.query(
      `SELECT * FROM challenges WHERE id = $1 AND challenger_id = $2`,
      [challengeId, userId]
    );

    if (challenge.rows.length === 0) {
      return res.status(404).json({ error: "Défi non trouvé ou tu n'en es pas l'auteur." });
    }

    const c = challenge.rows[0];

    if (!['pending', 'accepted'].includes(c.status)) {
      return res.status(400).json({ error: "Ce défi ne peut plus être annulé." });
    }
    if (c.challenger_score !== null || c.challenged_score !== null) {
      return res.status(400).json({ error: "Un joueur a déjà joué, le défi ne peut plus être annulé." });
    }

    await pool.query(
      `UPDATE challenges SET status = 'cancelled', completed_at = NOW() WHERE id = $1`,
      [challengeId]
    );

    // [NOTIF] Informer le destinataire que le défi a été retiré
    try {
      const info = await pool.query(
        `SELECT u.name FROM users u WHERE u.id = $1`,
        [userId]
      );
      const challengerName = info.rows[0]?.name || "Ton adversaire";
      await createNotification({
        userId: c.challenged_id,
        message: `🗑️ ${challengerName} a annulé son défi`,
        type: "challenge",
        link: "/student/challenges",
      });
    } catch (notifErr) {
      console.error("[challenges] Erreur notification annulation:", notifErr.message);
    }

    res.json({ message: "Défi annulé." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de l'annulation du défi." });
  }
});

// ------------------------------------------------------------------
// GET /api/challenges/available-opponents
// ------------------------------------------------------------------
router.get("/available-opponents", async (req, res) => {
  try {
    const userId = req.user.id;
    const { subject_id, chapter_id, page = 1, limit = 10, search = '' } = req.query;

    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 10;
    const offset = (pageNum - 1) * limitNum;

    const userGroup = await pool.query(
      `SELECT group_id FROM user_groups WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    if (userGroup.rows.length === 0) {
      return res.json({ opponents: [], total: 0, page: pageNum, totalPages: 0 });
    }

    const groupId = userGroup.rows[0].group_id;

    let whereClause = `
      FROM users u
      JOIN user_groups ug ON u.id = ug.user_id
      WHERE ug.group_id = $1
        AND u.id <> $2
        AND u.role = 'student'
    `;
    const params = [groupId, userId];

    if (subject_id) {
      whereClause += ` AND EXISTS (
        SELECT 1 FROM quizzes q
        WHERE q.group_id = $1
          AND q.subject_id = $${params.length + 1}
          AND ($${params.length + 2}::int IS NULL OR q.chapter_id = $${params.length + 2})
      )`;
      params.push(subject_id, chapter_id || null);
    }
    if (search.trim()) {
      whereClause += ` AND u.name ILIKE $${params.length + 1}`;
      params.push(`%${search.trim()}%`);
    }

    const finalQuery = `
      SELECT u.id, u.name, u.last_seen,
             (u.last_seen > NOW() - INTERVAL '5 minutes') AS is_online,
             COUNT(*) OVER() AS full_count
      ${whereClause}
      ORDER BY is_online DESC, u.name ASC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;
    params.push(limitNum, offset);

    const result = await pool.query(finalQuery, params);
    const total = result.rows.length > 0 ? parseInt(result.rows[0].full_count) : 0;
    const opponents = result.rows.map(({ full_count, ...rest }) => rest);

    res.json({
      opponents,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la récupération des adversaires." });
  }
});

// ------------------------------------------------------------------
// PUT /api/challenges/:id/accept
// ------------------------------------------------------------------
router.put("/:id/accept", async (req, res) => {
  try {
    const challengeId = req.params.id;
    const userId = req.user.id;
    const challenge = await pool.query(
      `SELECT * FROM challenges WHERE id = $1 AND challenged_id = $2`,
      [challengeId, userId]
    );
    if (challenge.rows.length === 0) return res.status(404).json({ error: "Challenge non trouvé." });

    await pool.query(
      `UPDATE challenges SET status = 'accepted', accepted_at = NOW() WHERE id = $1`,
      [challengeId]
    );

    // [NOTIF] Informer le challenger que son défi a été accepté
    try {
      const info = await pool.query(
        `SELECT u.name FROM users u WHERE u.id = $1`,
        [userId]
      );
      const challengedName = info.rows[0]?.name || "Ton adversaire";
      await createNotification({
        userId: challenge.rows[0].challenger_id,
        message: `✅ ${challengedName} a accepté ton défi`,
        type: "challenge",
        link: "/student/challenges",
      });
    } catch (notifErr) {
      console.error("[challenges] Erreur notification acceptation:", notifErr.message);
    }

    res.json({ message: "Défi accepté." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de l'acceptation." });
  }
});

// ------------------------------------------------------------------
// PUT /api/challenges/:id/decline
// ------------------------------------------------------------------
router.put("/:id/decline", async (req, res) => {
  try {
    const challengeId = req.params.id;
    const userId = req.user.id;
    const challenge = await pool.query(
      `SELECT * FROM challenges WHERE id = $1 AND challenged_id = $2`,
      [challengeId, userId]
    );
    if (challenge.rows.length === 0) return res.status(404).json({ error: "Challenge non trouvé." });

    await pool.query(
      `UPDATE challenges SET status = 'declined' WHERE id = $1`,
      [challengeId]
    );

    // [NOTIF] Informer le challenger que son défi a été refusé
    try {
      const info = await pool.query(
        `SELECT u.name FROM users u WHERE u.id = $1`,
        [userId]
      );
      const challengedName = info.rows[0]?.name || "Ton adversaire";
      await createNotification({
        userId: challenge.rows[0].challenger_id,
        message: `❌ ${challengedName} a refusé ton défi`,
        type: "challenge",
        link: "/student/challenges",
      });
    } catch (notifErr) {
      console.error("[challenges] Erreur notification refus:", notifErr.message);
    }

    res.json({ message: "Défi refusé." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors du refus." });
  }
});

// ------------------------------------------------------------------
// POST /api/challenges/:id/start
// ------------------------------------------------------------------
router.post("/:id/start", async (req, res) => {
  try {
    const challengeId = req.params.id;
    const userId = req.user.id;
    const challenge = await pool.query(
      `SELECT c.*, q.title, q.difficulty_filter, q.question_count, q.time_limit
       FROM challenges c
       JOIN quizzes q ON c.quiz_id = q.id
       WHERE c.id = $1
         AND (c.challenger_id = $2 OR c.challenged_id = $2)`,
      [challengeId, userId]
    );
    if (challenge.rows.length === 0) return res.status(404).json({ error: "Challenge non trouvé." });

    if (challenge.rows[0].status !== 'accepted') {
      return res.status(400).json({ error: "Ce défi n'est pas encore accepté." });
    }

    const challengeData = challenge.rows[0];

    const existingAttempt = await pool.query(
      `SELECT id, completed_at FROM quiz_attempts
       WHERE user_id = $1 AND challenge_id = $2`,
      [userId, challengeId]
    );
    if (existingAttempt.rows.some(r => r.completed_at)) {
      return res.status(400).json({ error: "Vous avez déjà traité ce défi." });
    }

    const questionsResult = await pool.query(
      `SELECT qb.*
       FROM question_bank qb
       JOIN quiz_questions qq ON qb.id = qq.question_id
       WHERE qq.quiz_id = $1
       ORDER BY qq.question_id
       LIMIT $2`,
      [challengeData.quiz_id, challengeData.question_count]
    );
    const questions = questionsResult.rows;
    if (questions.length === 0) return res.status(404).json({ error: "Aucune question disponible." });

    const questionsForStudent = questions.map(q => ({
      id: q.id,
      text: q.question_text,
      options: Array.isArray(q.options) ? q.options : (typeof q.options === 'string' ? q.options.split(' ').filter(Boolean) : []),
    }));

    const attempt = await pool.query(
      `INSERT INTO quiz_attempts (user_id, quiz_id, challenge_id, score, total_questions, started_at, questions)
       VALUES ($1, $2, $3, 0, $4, NOW(), $5) RETURNING id`,
      [userId, challengeData.quiz_id, challengeId, questions.length, JSON.stringify(questions)]
    );

    res.json({
      attempt_id: attempt.rows[0].id,
      title: challengeData.title,
      time_limit: challengeData.time_limit || calculateTimeLimit(challengeData.difficulty_filter, questions.length),
      questions: questionsForStudent,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors du démarrage du challenge." });
  }
});

// ------------------------------------------------------------------
// POST /api/challenges/:id/submit – Soumettre le score d'un challenge
// ------------------------------------------------------------------
router.post("/:id/submit", async (req, res) => {
  try {
    const challengeId = req.params.id;
    const userId = req.user.id;
    const { attempt_id, answers, time_spent } = req.body;

    // [FIX] Sanitize time_spent : éviter NaN / null / undefined
    const safeTimeSpent = Number.isFinite(Number(time_spent)) ? Math.max(0, parseInt(time_spent)) : 0;

    const challenge = await pool.query(
      `SELECT * FROM challenges WHERE id = $1
         AND (challenger_id = $2 OR challenged_id = $2)`,
      [challengeId, userId]
    );
    if (challenge.rows.length === 0) {
      return res.status(404).json({ error: "Challenge non trouvé." });
    }
    const chal = challenge.rows[0];

    // [FIX] Idempotence : si l'attempt existe déjà complétée, on renvoie le résultat
    // existant au lieu de renvoyer 400 (résout le bug du retry après timeout réseau).
    const attemptCheck = await pool.query(
      `SELECT * FROM quiz_attempts WHERE id = $1 AND user_id = $2 AND challenge_id = $3`,
      [attempt_id, userId, challengeId]
    );
    if (attemptCheck.rows.length === 0) {
      return res.status(400).json({ error: "Tentative invalide." });
    }
    const attempt = attemptCheck.rows[0];

    // Si déjà complétée ET que le score est déjà dans challenges → renvoyer le résultat
    const scoreAlreadySaved =
      (userId === chal.challenger_id && chal.challenger_score !== null) ||
      (userId === chal.challenged_id && chal.challenged_score !== null);

    if (attempt.completed_at && scoreAlreadySaved) {
      const questions = attempt.questions;
      const corrections = questions.map((q) => {
        const userAnswer = answers?.find(a => a.questionId === q.id);
        const selectedOption = userAnswer ? userAnswer.selectedOption : null;
        const correctIndex = q.correct_option;
        let correct = (selectedOption === correctIndex);
        if (!correct && selectedOption !== null && selectedOption !== undefined) {
          const parseNum = (v) => {
            if (typeof v === 'number') return v;
            if (typeof v === 'string') return Number(v.replace(',', '.'));
            return NaN;
          };
          const cv = parseNum(q.options[correctIndex]);
          const sv = parseNum(q.options[selectedOption]);
          if (!isNaN(cv) && !isNaN(sv)) correct = cv === sv;
        }
        return {
          questionId: q.id,
          text: q.question_text,
          options: q.options,
          correctOption: correctIndex,
          explanation: q.explanation || "",
          selectedOption,
          isCorrect: correct,
        };
      });
      return res.json({
        score: attempt.score,
        total: questions.length,
        percentage: questions.length > 0 ? Math.round((attempt.score / questions.length) * 100) : 0,
        corrections,
        _idempotent: true,
      });
    }

    if (attempt.completed_at && !scoreAlreadySaved) {
      await pool.query(
        `UPDATE challenges SET ${userId === chal.challenger_id ? 'challenger_score' : 'challenged_score'} = $1, ${userId === chal.challenger_id ? 'challenger_time' : 'challenged_time'} = $2 WHERE id = $3`,
        [attempt.score, safeTimeSpent, challengeId]
      );
      console.warn(`[submit] Réparation : attempt ${attempt_id} était complétée sans score côté challenge ${challengeId}. Score=${attempt.score}.`);
    }

    const questions = attempt.questions;
    const parseNumeric = (val) => {
      if (typeof val === 'number') return val;
      if (typeof val === 'string') return Number(val.replace(',', '.'));
      return NaN;
    };

    let score = 0;
    const corrections = questions.map((q) => {
      const userAnswer = answers.find(a => a.questionId === q.id);
      const selectedOption = userAnswer ? userAnswer.selectedOption : null;
      const correctIndex = q.correct_option;
      let correct = (selectedOption === correctIndex);
      if (!correct && selectedOption !== null && selectedOption !== undefined) {
        const correctValue = parseNumeric(q.options[correctIndex]);
        const selectedValue = parseNumeric(q.options[selectedOption]);
        if (!isNaN(correctValue) && !isNaN(selectedValue)) correct = correctValue === selectedValue;
      }
      if (correct) score++;
      return {
        questionId: q.id,
        text: q.question_text,
        options: q.options,
        correctOption: correctIndex,
        explanation: q.explanation || "",
        selectedOption,
        isCorrect: correct,
      };
    });

    // [NOTIF] Trackers pour la notification de résultat (renseignés après COMMIT)
    let challengeCompleted = false;
    let finalChal = null;

    // [FIX] Transaction atomique : attempt + challenge + winner mis à jour ensemble,
    // ou aucun des trois. Évite l'état incohérent observé (attempt complétée sans score challenge).
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      await client.query(
        `UPDATE quiz_attempts SET score = $1, time_spent = $2, completed_at = NOW() WHERE id = $3`,
        [score, safeTimeSpent, attempt_id]
      );

      if (userId === chal.challenger_id) {
        await client.query(
          `UPDATE challenges SET challenger_score = $1, challenger_time = $2 WHERE id = $3`,
          [score, safeTimeSpent, challengeId]
        );
      } else {
        await client.query(
          `UPDATE challenges SET challenged_score = $1, challenged_time = $2 WHERE id = $3`,
          [score, safeTimeSpent, challengeId]
        );
      }

      const updated = await client.query(`SELECT * FROM challenges WHERE id = $1`, [challengeId]);
      const updatedChal = updated.rows[0];
      if (updatedChal.challenger_score !== null && updatedChal.challenged_score !== null) {
        let winner_id = null;
        if (updatedChal.challenger_score > updatedChal.challenged_score) winner_id = updatedChal.challenger_id;
        else if (updatedChal.challenged_score > updatedChal.challenger_score) winner_id = updatedChal.challenged_id;
        await client.query(
          `UPDATE challenges SET winner_id = $1, status = 'completed', completed_at = NOW() WHERE id = $2`,
          [winner_id, challengeId]
        );
        // [NOTIF] On mémorise qu'on vient de terminer le duel
        challengeCompleted = true;
        finalChal = {
          challenger_id: updatedChal.challenger_id,
          challenged_id: updatedChal.challenged_id,
          challenger_score: updatedChal.challenger_score,
          challenged_score: updatedChal.challenged_score,
          winner_id,
        };
      }

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      console.error('[submit] Transaction échouée, rollback effectué:', txErr);
      throw txErr;
    } finally {
      client.release();
    }

    // [NOTIF] Si le duel vient de se terminer, notifier les DEUX joueurs
    if (challengeCompleted && finalChal) {
      try {
        const info = await pool.query(
          `SELECT u1.name AS challenger_name, u2.name AS challenged_name
           FROM users u1, users u2
           WHERE u1.id = $1 AND u2.id = $2`,
          [finalChal.challenger_id, finalChal.challenged_id]
        );
        const cName = info.rows[0]?.challenger_name || "Joueur 1";
        const dName = info.rows[0]?.challenged_name || "Joueur 2";
        let resultMsg;
        if (finalChal.winner_id === finalChal.challenger_id) {
          resultMsg = `🏆 Duel terminé : ${cName} gagne ${finalChal.challenger_score}-${finalChal.challenged_score}`;
        } else if (finalChal.winner_id === finalChal.challenged_id) {
          resultMsg = `🏆 Duel terminé : ${dName} gagne ${finalChal.challenged_score}-${finalChal.challenger_score}`;
        } else {
          resultMsg = `⚔️ Match nul ${finalChal.challenger_score}-${finalChal.challenged_score} entre ${cName} et ${dName}`;
        }
        await createNotification({
          userId: finalChal.challenger_id,
          message: resultMsg,
          type: "challenge",
          link: "/student/challenges",
        });
        await createNotification({
          userId: finalChal.challenged_id,
          message: resultMsg,
          type: "challenge",
          link: "/student/challenges",
        });
      } catch (notifErr) {
        console.error("[challenges] Erreur notification résultat:", notifErr.message);
      }
    }

    res.json({
      score,
      total: questions.length,
      percentage: Math.round((score / questions.length) * 100),
      corrections,
    });
  } catch (err) {
    console.error('[submit] Erreur:', {
      url: req.originalUrl,
      body: { attempt_id: req.body?.attempt_id, time_spent: req.body?.time_spent, answersCount: req.body?.answers?.length },
      message: err.message,
      stack: err.stack,
    });
    res.status(500).json({ error: "Erreur lors de la soumission." });
  }
});

// ------------------------------------------------------------------
// GET /api/challenges/:id/status
// ------------------------------------------------------------------
router.get("/:id/status", async (req, res) => {
  try {
    const challengeId = req.params.id;
    const userId = req.user.id;
    const result = await pool.query(
      `SELECT c.*,
              u1.name AS challenger_name,
              u2.name AS challenged_name
       FROM challenges c
       JOIN users u1 ON c.challenger_id = u1.id
       JOIN users u2 ON c.challenged_id = u2.id
       WHERE c.id = $1
         AND (c.challenger_id = $2 OR c.challenged_id = $2)`,
      [challengeId, userId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Challenge non trouvé." });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la récupération du statut." });
  }
});

// ------------------------------------------------------------------
// 💬 Messagerie d'un challenge
// ------------------------------------------------------------------
router.get("/:challengeId/messages", async (req, res) => {
  try {
    const { challengeId } = req.params;
    const userId = req.user.id;
    const challenge = await pool.query(
      `SELECT challenger_id, challenged_id FROM challenges WHERE id = $1`,
      [challengeId]
    );
    if (challenge.rows.length === 0) return res.status(404).json({ error: "Challenge non trouvé." });
    const { challenger_id, challenged_id } = challenge.rows[0];
    if (userId !== challenger_id && userId !== challenged_id) {
      return res.status(403).json({ error: "Vous ne participez pas à ce challenge." });
    }
    const result = await pool.query(
      `SELECT cm.id, cm.sender_id, u.name AS sender_name, cm.message, cm.created_at
       FROM challenge_messages cm
       JOIN users u ON cm.sender_id = u.id
       WHERE cm.challenge_id = $1
       ORDER BY cm.created_at ASC`,
      [challengeId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de la récupération des messages." });
  }
});

router.post("/:challengeId/messages", async (req, res) => {
  try {
    const { challengeId } = req.params;
    const userId = req.user.id;
    const { message } = req.body;
    if (!message || message.trim() === "") {
      return res.status(400).json({ error: "Le message ne peut pas être vide." });
    }
    const challenge = await pool.query(
      `SELECT challenger_id, challenged_id FROM challenges WHERE id = $1`,
      [challengeId]
    );
    if (challenge.rows.length === 0) return res.status(404).json({ error: "Challenge non trouvé." });
    const { challenger_id, challenged_id } = challenge.rows[0];
    if (userId !== challenger_id && userId !== challenged_id) {
      return res.status(403).json({ error: "Vous ne participez pas à ce challenge." });
    }
    const result = await pool.query(
      `INSERT INTO challenge_messages (challenge_id, sender_id, message)
       VALUES ($1, $2, $3)
       RETURNING id, challenge_id, sender_id, message, created_at`,
      [challengeId, userId, message.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erreur lors de l'envoi du message." });
  }
});

module.exports = router;