import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import api from '../../services/api';
import Button from '../../components/common/Button';
import {
  Timer, CheckCircle, XCircle, ArrowLeft, Trophy, Swords,
  Send, MessageCircle, ChevronRight, ChevronLeft,
  Crown, Shield, Sparkles
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const formatExplanation = (text) => {
  if (!text) return null;
  const lines = text.split('\n').filter(line => line.trim() !== '');
  return lines.map((line, i) => {
    let className = "mb-1 leading-relaxed text-slate-300";
    if (/^(Étape\s?\d+|Etape\s?\d+|\d+\.|Phase \d+|Conclusion|En conclusion|Donc|Ainsi|Résultat final)/i.test(line)) {
      className += " font-semibold text-cyan-300 mt-2";
    }
    return <p key={i} className={className}>{line}</p>;
  });
};

const normalizeOptions = (options) => {
  if (Array.isArray(options)) return options;
  if (typeof options === 'string') return options.split(' ').filter(Boolean);
  return [];
};

const formatRelativeTime = (timestamp) => {
  if (!timestamp) return '';
  const now = new Date();
  const msgTime = new Date(timestamp);
  const diffInSeconds = Math.floor((now - msgTime) / 1000);
  if (diffInSeconds < 5) return "à l'instant";
  if (diffInSeconds < 60) return `il y a ${diffInSeconds} sec`;
  if (diffInSeconds < 3600) return `il y a ${Math.floor(diffInSeconds / 60)} min`;
  if (diffInSeconds < 86400) return `il y a ${Math.floor(diffInSeconds / 3600)} h`;
  return msgTime.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

const CircularTimer = ({ timeLeft, totalTime }) => {
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const progress = timeLeft / totalTime;
  const strokeDashoffset = circumference * (1 - progress);
  const color = timeLeft <= 10 ? '#ef4444' : timeLeft <= 30 ? '#f59e0b' : '#8b5cf6';

  return (
    <div className="relative w-14 h-14">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 56 56">
        <circle cx="28" cy="28" r={radius} fill="none" stroke="#ffffff20" strokeWidth="4" />
        <circle
          cx="28" cy="28" r={radius} fill="none" stroke={color} strokeWidth="4"
          strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset}
          style={{ transition: 'stroke-dashoffset 0.5s linear, stroke 0.5s' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center font-mono text-sm font-semibold text-white">
        {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
      </div>
    </div>
  );
};

const QuizGame = ({ quizId, challengeId, onBack }) => {
  const { user } = useAuth();
  const [attemptId, setAttemptId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [timeLimit, setTimeLimit] = useState(600);
  const [timeLeft, setTimeLeft] = useState(600);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);
  const [challengeResult, setChallengeResult] = useState(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const timerRef = useRef(null);
  const handleSubmitRef = useRef(() => {});

  const [currentIndex, setCurrentIndex] = useState(0);
  const [chatOpen, setChatOpen] = useState(false);

  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastReadMessageId, setLastReadMessageId] = useState(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const messagesEndRef = useRef(null);
  const chatPollingRef = useRef(null);
  const chatContainerRef = useRef(null);

  const isChallenge = !!challengeId;
  const MAX_MESSAGE_LENGTH = 500;

  useEffect(() => {
    const startUrl = challengeId
      ? `/challenges/${challengeId}/start`
      : `/quizzes/${quizId}/start`;

    setInitialLoading(true);
    setLoadError(null);
    api.post(startUrl)
      .then(res => {
        const rawQuestions = res.data.questions || [];
        const safeQuestions = rawQuestions.map(q => ({
          ...q,
          options: normalizeOptions(q.options),
        }));
        setAttemptId(res.data.attempt_id);
        setQuestions(safeQuestions);
        setTimeLimit(res.data.time_limit);
        setTimeLeft(res.data.time_limit);
        setInitialLoading(false);
      })
      .catch(err => {
        console.error(err);
        const msg = err.response?.data?.error || err.message || "Erreur lors du chargement du quiz.";
        setLoadError(msg);
        setInitialLoading(false);
      });

    return () => clearInterval(timerRef.current);
  }, [quizId, challengeId]);

  useEffect(() => {
    if (!isChallenge) return;

    const fetchMessages = async () => {
      try {
        const res = await api.get(`/challenges/${challengeId}/messages`);
        const newMessages = res.data;
        if (lastReadMessageId && newMessages.length > 0) {
          const unread = newMessages.filter(msg =>
            msg.id > lastReadMessageId && msg.sender_id !== user?.id
          );
          if (unread.length > 0) setUnreadCount(prev => prev + unread.length);
        } else if (newMessages.length > 0) {
          setLastReadMessageId(newMessages[newMessages.length - 1].id);
        }
        setMessages(newMessages);
        setChatError(null);
        setRetryCount(0);
      } catch (err) {
        console.error(err);
        setRetryCount(prev => prev + 1);
        if (retryCount >= 3) {
          setChatError("Connexion instable. Tentative de reconnexion...");
          setTimeout(() => setRetryCount(0), 5000);
        } else {
          setChatError("Impossible de charger les messages. Nouvelle tentative...");
        }
      }
    };

    fetchMessages();
    chatPollingRef.current = setInterval(fetchMessages, 5000);

    const handleVisibilityChange = () => {
      if (document.hidden) {
        if (chatPollingRef.current) clearInterval(chatPollingRef.current);
      } else {
        fetchMessages();
        chatPollingRef.current = setInterval(fetchMessages, 5000);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (chatPollingRef.current) clearInterval(chatPollingRef.current);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [challengeId, isChallenge, lastReadMessageId, retryCount, user?.id]);

  useEffect(() => {
    if (messagesEndRef.current && shouldAutoScroll) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, shouldAutoScroll]);

  const handleChatScroll = () => {
    if (chatContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 50;
      setShouldAutoScroll(isNearBottom);
      if (isNearBottom && messages.length > 0) {
        setUnreadCount(0);
        setLastReadMessageId(messages[messages.length - 1].id);
      }
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const trimmedMessage = newMessage.trim();
    if (!trimmedMessage || sending) return;
    if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      setChatError(`Le message ne peut pas dépasser ${MAX_MESSAGE_LENGTH} caractères.`);
      return;
    }

    const tempMessage = {
      id: `temp-${Date.now()}`,
      sender_id: user.id,
      sender_name: user.name || 'Vous',
      message: trimmedMessage,
      created_at: new Date().toISOString(),
      isTemp: true
    };

    setMessages(prev => [...prev, tempMessage]);
    setNewMessage('');
    setSending(true);
    setChatError(null);
    setShouldAutoScroll(true);

    try {
      const res = await api.post(`/challenges/${challengeId}/messages`, { message: trimmedMessage });
      setMessages(prev => prev.map(msg => msg.id === tempMessage.id ? { ...res.data, sender_name: user.name || 'Vous' } : msg));
      setLastReadMessageId(res.data.id);
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
      setMessages(prev => prev.filter(msg => msg.id !== tempMessage.id));
      setNewMessage(trimmedMessage);
      setChatError("Erreur lors de l'envoi du message. Veuillez réessayer.");
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(e);
    }
  };

  const handleSubmit = useCallback(async () => {
    if (submitted || submitting) return;
    clearInterval(timerRef.current);
    setSubmitError(null);
    setSubmitting(true);

    const ansArray = Object.entries(answers).map(([qId, opt]) => ({
      questionId: parseInt(qId),
      selectedOption: opt,
    }));
    const submitUrl = challengeId
      ? `/challenges/${challengeId}/submit`
      : `/quizzes/${quizId}/submit`;
    try {
      const res = await api.post(submitUrl, {
        attempt_id: attemptId,
        answers: ansArray,
        time_spent: Number.isFinite(timeLimit - timeLeft) ? timeLimit - timeLeft : 0,
      });
      setResult(res.data);
      setSubmitted(true);

      if (challengeId && user) {
        try {
          const statusRes = await api.get(`/challenges/${challengeId}/status`);
          const status = statusRes.data;
          if (status.status === 'completed') {
            const isWinner = status.winner_id === user.id;
            const isDraw = !status.winner_id;
            setChallengeResult({ ...status, isWinner, isDraw });
          }
        } catch (err) {
          console.error('[QuizGame] Erreur status challenge:', err);
        }
      }
    } catch (err) {
      console.error('[QuizGame] Échec submit:', {
        url: submitUrl,
        payload: { attempt_id: attemptId, answersCount: ansArray.length, time_spent: timeLimit - timeLeft },
        status: err.response?.status,
        data: err.response?.data,
        message: err.message,
      });
      const msg =
        err.response?.data?.error ||
        err.response?.data?.message ||
        (err.response
          ? `Erreur ${err.response.status} — la soumission a échoué.`
          : 'Impossible de contacter le serveur. Vérifie ta connexion.');
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  }, [answers, attemptId, timeLimit, timeLeft, quizId, challengeId, submitted, submitting, user]);

  useEffect(() => {
    handleSubmitRef.current = handleSubmit;
  }, [handleSubmit]);

  useEffect(() => {
    if (initialLoading) return;
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          handleSubmitRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [initialLoading, quizId, challengeId]);

  const selectAnswer = (questionId, optionIndex) => {
    setAnswers(prev => ({ ...prev, [questionId]: optionIndex }));
  };

  const goToNext = () => {
    if (currentIndex < questions.length - 1) setCurrentIndex(prev => prev + 1);
  };

  const goToPrevious = () => {
    if (currentIndex > 0) setCurrentIndex(prev => prev - 1);
  };

  const currentQuestion = questions[currentIndex];
  const isLastQuestion = currentIndex === questions.length - 1;
  const progressPercent = questions.length > 0 ? ((currentIndex + 1) / questions.length) * 100 : 0;

  if (loadError) {
    return (
      <div className="flex items-center justify-center py-12 text-white">
        <div className="text-center space-y-4">
          <XCircle size={48} className="mx-auto text-red-400" />
          <p className="text-red-400 text-lg">{loadError}</p>
          <Button onClick={onBack}>Retour</Button>
        </div>
      </div>
    );
  }

  if (initialLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-400"></div>
          <p>Chargement du quiz...</p>
        </div>
      </div>
    );
  }

  // [GAME] Écran de résultat — mise en scène gaming moderne avec noms réels
  if (submitted && result) {
    const hasChallengeResult = challengeResult !== null;

    // [GAME] Identités et scores du point de vue du joueur connecté
    let isChallenger = false;
    let myName = 'Vous';
    let oppName = 'Adversaire';
    let myScore = 0;
    let oppScore = 0;

    if (hasChallengeResult) {
      isChallenger = user?.id === challengeResult.challenger_id;
      const challengerName = challengeResult.challenger_name || 'Challenger';
      const challengedName = challengeResult.challenged_name || 'Challenged';
      myName = isChallenger ? challengerName : challengedName;
      oppName = isChallenger ? challengedName : challengerName;
      myScore = isChallenger ? challengeResult.challenger_score : challengeResult.challenged_score;
      oppScore = isChallenger ? challengeResult.challenged_score : challengeResult.challenger_score;
    }

    // [GAME] Message de motivation pour le quiz solo
    const motivation =
      result.percentage >= 80 ? "Excellent ! Tu maîtrises ce chapitre, continue comme ça." :
      result.percentage >= 50 ? "Bon travail ! Encore un petit effort pour viser le sans-faute." :
      "Pas de panique — c'est en révisant qu'on progresse. Tu vas y arriver !";

    return (
      <div className="space-y-6 text-white">
        {isChallenge && hasChallengeResult && (
          <>
            {/* Bannière résultat — texte principal + nom du vainqueur */}
            <div className={`text-center p-6 rounded-2xl border overflow-hidden relative ${
              challengeResult.isWinner
                ? 'bg-gradient-to-b from-cyan-500/20 to-cyan-500/5 border-cyan-400/40 shadow-[0_0_40px_rgba(34,211,238,0.15)]'
                : challengeResult.isDraw
                ? 'bg-gradient-to-b from-amber-500/20 to-amber-500/5 border-amber-400/40 shadow-[0_0_40px_rgba(251,191,36,0.15)]'
                : 'bg-gradient-to-b from-red-500/15 to-red-500/5 border-red-400/30'
            }`}>
              {/* [GAME] Icône + titre + NOM DU VAINQUEUR explicitement nommé */}
              {challengeResult.isWinner ? (
                <>
                  <motion.div
                    initial={{ scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                    className="inline-block"
                  >
                    <Crown size={56} className="text-amber-300 drop-shadow-[0_0_20px_rgba(251,191,36,0.7)]" />
                  </motion.div>
                  <h2 className="text-3xl sm:text-4xl font-black mt-3 text-cyan-300 tracking-tight">
                    VICTOIRE !
                  </h2>
                  <p className="text-base text-slate-300 mt-2">
                    <Sparkles size={14} className="inline mr-1 text-amber-300" />
                    Le vainqueur est <strong className="text-white text-lg">{myName}</strong>
                    <span className="text-slate-500 text-sm"> (vous)</span>
                  </p>
                </>
              ) : challengeResult.isDraw ? (
                <>
                  <Swords size={56} className="mx-auto text-amber-400" />
                  <h2 className="text-3xl sm:text-4xl font-black mt-3 text-amber-300 tracking-tight">
                    MATCH NUL
                  </h2>
                  <p className="text-base text-slate-300 mt-2">
                    Aucun vainqueur — vous êtes à égalité parfaite.
                  </p>
                </>
              ) : (
                <>
                  <Shield size={56} className="mx-auto text-slate-300" />
                  <h2 className="text-3xl sm:text-4xl font-black mt-3 text-slate-200 tracking-tight">
                    DÉFAITE
                  </h2>
                  <p className="text-base text-slate-300 mt-2">
                    Le vainqueur est <strong className="text-white text-lg">{oppName}</strong>
                  </p>
                </>
              )}

              {/* [GAME] Podium — les deux joueurs nommés, côte à côte */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 md:gap-4 items-stretch mt-6">
                {/* Carte « Vous » */}
                <div className={`rounded-xl p-4 border transition-all ${
                  challengeResult.isWinner
                    ? 'bg-cyan-500/10 border-cyan-400/50 ring-2 ring-cyan-400/20'
                    : challengeResult.isDraw
                    ? 'bg-amber-500/10 border-amber-400/40'
                    : 'bg-white/5 border-white/10'
                }`}>
                  <div className="flex items-center justify-center gap-1 mb-1">
                    {challengeResult.isWinner && <Crown size={16} className="text-amber-300" />}
                    <p className="text-xs uppercase tracking-wider text-slate-400">
                      {challengeResult.isWinner ? 'Vainqueur' : challengeResult.isDraw ? 'Égalité' : 'Finaliste'}
                    </p>
                  </div>
                  <p className="font-bold text-white text-base truncate">{myName}</p>
                  <p className="text-[10px] text-slate-500 mb-2">(vous)</p>
                  <p className={`text-3xl font-black ${
                    challengeResult.isWinner ? 'text-cyan-300' : challengeResult.isDraw ? 'text-amber-300' : 'text-red-300'
                  }`}>
                    {myScore} <span className="text-sm font-medium text-slate-400">pts</span>
                  </p>
                </div>

                {/* VS central */}
                <div className="flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-600 to-cyan-600 flex items-center justify-center shadow-lg">
                    <span className="text-white font-black text-sm">VS</span>
                  </div>
                </div>

                {/* Carte « Adversaire » */}
                <div className={`rounded-xl p-4 border transition-all ${
                  !challengeResult.isWinner && !challengeResult.isDraw
                    ? 'bg-cyan-500/10 border-cyan-400/50 ring-2 ring-cyan-400/20'
                    : challengeResult.isDraw
                    ? 'bg-amber-500/10 border-amber-400/40'
                    : 'bg-white/5 border-white/10'
                }`}>
                  <div className="flex items-center justify-center gap-1 mb-1">
                    {!challengeResult.isWinner && !challengeResult.isDraw && <Crown size={16} className="text-amber-300" />}
                    <p className="text-xs uppercase tracking-wider text-slate-400">
                      {!challengeResult.isWinner && !challengeResult.isDraw ? 'Vainqueur' : challengeResult.isDraw ? 'Égalité' : 'Finaliste'}
                    </p>
                  </div>
                  <p className="font-bold text-white text-base truncate">{oppName}</p>
                  <p className="text-[10px] text-slate-500 mb-2">Adversaire</p>
                  <p className={`text-3xl font-black ${
                    !challengeResult.isWinner && !challengeResult.isDraw ? 'text-cyan-300' : challengeResult.isDraw ? 'text-amber-300' : 'text-red-300'
                  }`}>
                    {oppScore} <span className="text-sm font-medium text-slate-400">pts</span>
                  </p>
                </div>
              </div>

              {/* [GAME] Message final — célébration / respect / rebond */}
              {challengeResult.isWinner ? (
                <p className="text-sm text-cyan-200 mt-5">
                  Bravo champion ! Savoure ce moment — tu l'as pleinement mérité. De nouveaux adversaires t'attendent.
                </p>
              ) : challengeResult.isDraw ? (
                <p className="text-sm text-amber-200 mt-5">
                  Beau duel, à égalité parfaite. La revanche sera passionnante — lance le prochain défi !
                </p>
              ) : (
                <div className="mt-5 text-left bg-white/5 rounded-xl p-4 border border-white/10">
                  <p className="text-sm font-semibold text-white mb-2">Pour rebondir :</p>
                  <ul className="text-sm text-slate-300 space-y-1">
                    <li>• Revois les questions manquées ci-dessous</li>
                    <li>• Entraîne-toi sur le même chapitre pour consolider</li>
                    <li>• Lance un nouveau défi — la revanche t'attend !</li>
                  </ul>
                </div>
              )}
            </div>
          </>
        )}

        <div className="text-center space-y-4 bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-2xl font-bold">Résultat</h2>
          <p className="text-5xl font-bold text-violet-400">{result.score} / {result.total}</p>
          <p className="text-lg text-slate-400">{result.percentage}% de réussite</p>
          <p className="text-sm text-violet-300 italic">{motivation}</p>
        </div>

        <h3 className="text-xl font-semibold">Corrigé</h3>
        <div className="space-y-4">
          {result.corrections?.map((corr, idx) => (
            <div key={corr.questionId} className="bg-white/5 border border-white/10 rounded-2xl p-5">
              <div className="flex items-start gap-3">
                <span className={`mt-1 p-1 rounded-full ${corr.isCorrect ? 'bg-cyan-500/20 text-cyan-400' : 'bg-red-500/20 text-red-400'}`}>
                  {corr.isCorrect ? <CheckCircle size={18} /> : <XCircle size={18} />}
                </span>
                <div>
                  <p className="font-medium">{idx + 1}. {corr.text}</p>
                  <div className="mt-2 space-y-1">
                    {normalizeOptions(corr.options).map((opt, optIdx) => (
                      <div key={optIdx} className={`p-2 rounded-lg text-sm ${
                        optIdx === corr.correctOption
                          ? 'bg-cyan-500/10 border border-cyan-500/30 text-cyan-300'
                          : optIdx === corr.selectedOption && optIdx !== corr.correctOption
                          ? 'bg-red-500/10 border border-red-500/30 text-red-300'
                          : 'text-slate-400'
                      }`}>
                        {opt} {optIdx === corr.correctOption && '✓'}
                      </div>
                    ))}
                  </div>
                  {corr.explanation && (
                    <div className="mt-2 text-sm italic border-t border-white/10 pt-2">
                      {formatExplanation(corr.explanation)}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <Button onClick={onBack} className="w-full py-4">
          <ArrowLeft size={16} /> Retour aux défis
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-white max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors active:scale-95"
          aria-label="Retour"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1 mx-4">
          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-500 to-cyan-500 transition-[width] duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
        <CircularTimer timeLeft={timeLeft} totalTime={timeLimit} />
      </div>

      <motion.div
        key={currentQuestion.id}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6"
      >
        <p className="text-sm text-slate-400 mb-2">
          Question {currentIndex + 1} / {questions.length}
        </p>
        <h2 className="text-xl font-semibold mb-6">{currentQuestion.text}</h2>

        <div className="space-y-3">
          {currentQuestion.options.map((opt, optIdx) => (
            <button
              key={optIdx}
              onClick={() => selectAnswer(currentQuestion.id, optIdx)}
              className={`w-full flex items-center p-4 rounded-xl border transition-colors ${
                answers[currentQuestion.id] === optIdx
                  ? 'border-violet-400 bg-violet-500/20 text-white'
                  : 'border-white/10 text-slate-300 hover:bg-white/10 hover:border-white/20'
              }`}
            >
              <span className={`w-6 h-6 rounded-full border-2 mr-3 flex items-center justify-center ${
                answers[currentQuestion.id] === optIdx ? 'border-violet-400 bg-violet-500' : 'border-slate-500'
              }`}>
                {answers[currentQuestion.id] === optIdx && <CheckCircle size={14} className="text-white" />}
              </span>
              <span className="text-left flex-1">{opt}</span>
            </button>
          ))}
        </div>
      </motion.div>

      <div className="flex items-center justify-between">
        <button
          onClick={goToPrevious}
          disabled={currentIndex === 0}
          className="flex items-center gap-1 px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-slate-300 disabled:opacity-50 disabled:cursor-not-allowed active:scale-95 transition-transform"
        >
          <ChevronLeft size={18} /> Précédent
        </button>
        {!isLastQuestion ? (
          <button
            onClick={goToNext}
            className="flex items-center gap-1 px-4 py-2 rounded-lg bg-violet-600 text-white hover:bg-violet-700 transition-colors active:scale-95"
          >
            Suivant <ChevronRight size={18} />
          </button>
        ) : (
          <div className="flex flex-col items-end gap-2">
            {submitError && (
              <p className="text-sm text-red-400 max-w-xs text-right">{submitError}</p>
            )}
            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className={`px-6 py-2 text-lg ${submitting ? 'opacity-60 pointer-events-none' : ''}`}
            >
              {submitting ? 'Envoi en cours…' : 'Terminer le quiz'}
            </Button>
          </div>
        )}
      </div>

      {isChallenge && (
        <div className="fixed bottom-20 right-4 z-50">
          <button
            onClick={() => setChatOpen(!chatOpen)}
            className="relative p-3 bg-violet-600 rounded-full shadow-lg hover:bg-violet-700 transition-colors active:scale-95"
            aria-label={chatOpen ? 'Fermer le chat' : 'Ouvrir le chat'}
          >
            <MessageCircle size={24} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold px-1.5 rounded-full">
                {unreadCount}
              </span>
            )}
          </button>

          {chatOpen && (
            <div className="absolute bottom-16 right-0 w-80 bg-slate-900 border border-white/10 rounded-2xl p-4 shadow-2xl">
              <div className="flex items-center gap-2 mb-3">
                <MessageCircle size={18} className="text-violet-400" />
                <h4 className="font-semibold text-white">Discussion</h4>
              </div>
              {chatError && (
                <p className="text-xs text-red-400 mb-2">{chatError}</p>
              )}
              <div
                ref={chatContainerRef}
                onScroll={handleChatScroll}
                className="space-y-2 max-h-48 overflow-y-auto pr-1 mb-3"
              >
                {messages.length === 0 ? (
                  <p className="text-slate-500 text-xs italic text-center py-4">Aucun message</p>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.sender_id === user?.id ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] p-2 rounded-lg text-xs ${
                          msg.sender_id === user?.id
                            ? 'bg-violet-600 text-white rounded-br-none'
                            : 'bg-white/10 text-slate-300 rounded-bl-none'
                        }`}
                      >
                        <p className="font-semibold mb-0.5">
                          {msg.sender_id === user?.id ? 'Vous' : msg.sender_name}
                        </p>
                        <p className="break-words">{msg.message}</p>
                        <p className="text-[10px] opacity-70 mt-0.5">
                          {formatRelativeTime(msg.created_at)}
                        </p>
                      </div>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>
              <form onSubmit={handleSendMessage} className="flex gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Écrire..."
                  maxLength={MAX_MESSAGE_LENGTH}
                  className="flex-1 bg-white/5 border border-white/20 rounded-lg px-3 py-1.5 text-white text-sm placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                />
                <button
                  type="submit"
                  disabled={sending || !newMessage.trim()}
                  className="bg-violet-600 text-white p-2 rounded-lg disabled:opacity-50 active:scale-95 transition-transform"
                  aria-label="Envoyer le message"
                >
                  <Send size={16} />
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default QuizGame;