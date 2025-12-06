const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// Charger les questions depuis un fichier JSON
let questions = [];
try {
  const data = fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf8');
  questions = JSON.parse(data);
} catch (err) {
  console.error("Erreur de chargement du fichier questions.json :", err);
}

// Stockage simple en mémoire
// games = { code: { host, players, currentQuestionId, answers } }
const games = {};

function generateGameCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

io.on('connection', (socket) => {
  console.log('Client connecté :', socket.id);

  // Création d'une partie par l'admin
  socket.on('create_game', () => {
    const code = generateGameCode();
    games[code] = {
      host: socket.id,
      players: {}, // { socketId: { name, score } }
      currentQuestionId: null,
      answers: {} // { questionId: { socketId: choiceIndex } }
    };
    socket.join(code);
    socket.emit('game_created', { gameCode: code });
    console.log('Nouvelle partie créée :', code);
  });

  // Joueur qui rejoint une partie
  socket.on('join_game', ({ gameCode, playerName }) => {
    const code = (gameCode || '').toUpperCase();
    const game = games[code];
    if (!game) {
      socket.emit('error_message', { message: "Code de partie invalide." });
      return;
    }
    if (!playerName || !playerName.trim()) {
      socket.emit('error_message', { message: "Merci de saisir un nom de joueur." });
      return;
    }

    game.players[socket.id] = { name: playerName.trim(), score: 0 };
    socket.join(code);
    socket.emit('joined', { gameCode: code, playerName: playerName.trim() });

    // Informer l'admin qu'un nouveau joueur a rejoint
    io.to(game.host).emit('player_joined', { playerName: playerName.trim() });
    console.log(`Joueur "${playerName.trim()}" a rejoint la partie ${code}`);
  });

  // Admin lance une question (par index dans le tableau questions)
  socket.on('start_question', ({ gameCode, questionIndex }) => {
    const code = (gameCode || '').toUpperCase();
    const game = games[code];
    if (!game) return;

    const index = Number(questionIndex);
    if (isNaN(index) || index < 0 || index >= questions.length) {
      socket.emit('error_message', { message: "Index de question invalide." });
      return;
    }

    const q = questions[index];
    game.currentQuestionId = q.id;
    game.answers[q.id] = {};

    // Envoyer la question à tous les joueurs de la partie
    io.to(code).emit('question', {
      id: q.id,
      question: q.question,
      choices: q.choices
    });
    console.log(`Question ${q.id} envoyée à la partie ${code}`);
  });

  // Joueur répond à une question
  socket.on('submit_answer', ({ gameCode, questionId, choiceIndex }) => {
    const code = (gameCode || '').toUpperCase();
    const game = games[code];
    if (!game) return;

    if (!game.answers[questionId]) {
      game.answers[questionId] = {};
    }

    // On enregistre la réponse de ce joueur
    game.answers[questionId][socket.id] = choiceIndex;
    console.log(`Réponse reçue pour partie ${code}, question ${questionId}, joueur ${socket.id} -> choix ${choiceIndex}`);
  });

  // Admin demande les résultats de la question en cours
  socket.on('get_results', ({ gameCode }) => {
    const code = (gameCode || '').toUpperCase();
    const game = games[code];
    if (!game) return;

    const questionId = game.currentQuestionId;
    if (!questionId) {
      socket.emit('error_message', { message: "Aucune question en cours." });
      return;
    }

    const q = questions.find(qq => qq.id === questionId);
    if (!q) {
      socket.emit('error_message', { message: "Question introuvable." });
      return;
    }

    const answersForQuestion = game.answers[questionId] || {};

    const results = Object.entries(game.players).map(([socketId, player]) => {
      const choice = answersForQuestion[socketId];
      const hasAnswered = choice !== undefined;
      const isCorrect = hasAnswered && choice === q.correctIndex;

      if (isCorrect) {
        player.score += 1;
      }

      return {
        name: player.name,
        answered: hasAnswered,
        choiceIndex: choice,
        correct: isCorrect,
        score: player.score
      };
    });

    // Envoyer les résultats à l'admin
    io.to(game.host).emit('results', {
      question: q.question,
      choices: q.choices,
      correctIndex: q.correctIndex,
      results
    });

    // Mettre à jour et envoyer le classement à tous
    const leaderboard = Object.values(game.players)
      .sort((a, b) => b.score - a.score)
      .map(p => ({ name: p.name, score: p.score }));

    io.to(code).emit('leaderboard', leaderboard);
  });

  socket.on('disconnect', () => {
    console.log('Client déconnecté :', socket.id);
    // On pourrait ici nettoyer les parties et joueurs orphelins
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log("Serveur démarré sur http://localhost:" + PORT);
});
