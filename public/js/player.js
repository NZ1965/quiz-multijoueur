const socket = io();

let currentGameCode = null;
let hasAnsweredCurrentQuestion = false;

const gameCodeInput = document.getElementById('gameCode');
const playerNameInput = document.getElementById('playerName');
const joinBtn = document.getElementById('joinBtn');
const joinStatusEl = document.getElementById('joinStatus');
const questionEl = document.getElementById('question');
const choicesEl = document.getElementById('choices');

joinBtn.addEventListener('click', () => {
  const gameCode = (gameCodeInput.value || '').trim().toUpperCase();
  const playerName = (playerNameInput.value || '').trim();

  if (!gameCode || !playerName) {
    joinStatusEl.textContent = "Merci de saisir le code et votre nom.";
    joinStatusEl.style.color = '#f97373';
    return;
  }

  socket.emit('join_game', { gameCode, playerName });
});

socket.on('joined', ({ gameCode, playerName }) => {
  currentGameCode = gameCode;
  joinStatusEl.textContent = `Vous avez rejoint la partie ${gameCode} en tant que ${playerName}.`;
  joinStatusEl.style.color = '#4ade80';
});

socket.on('question', (q) => {
  hasAnsweredCurrentQuestion = false;
  questionEl.textContent = q.question;
  choicesEl.innerHTML = '';

  q.choices.forEach((choice, index) => {
    const btn = document.createElement('button');
    btn.className = 'choice-btn';
    btn.textContent = choice;
    btn.addEventListener('click', () => {
      if (hasAnsweredCurrentQuestion) return;
      hasAnsweredCurrentQuestion = true;
      socket.emit('submit_answer', {
        gameCode: currentGameCode,
        questionId: q.id,
        choiceIndex: index
      });
      Array.from(choicesEl.children).forEach((b) => {
        b.classList.add('disabled');
      });
    });
    choicesEl.appendChild(btn);
  });
});

socket.on('error_message', ({ message }) => {
  joinStatusEl.textContent = message;
  joinStatusEl.style.color = '#f97373';
});
