const socket = io();

const gameCodeEl = document.getElementById('gameCode');
const playersListEl = document.getElementById('players');
const questionIndexInput = document.getElementById('qIndex');
const questionTitleEl = document.getElementById('questionTitle');
const resultsTableContainer = document.getElementById('resultsTableContainer');
const leaderboardContainer = document.getElementById('leaderboardContainer');

let currentGameCode = null;

document.getElementById('createGame').addEventListener('click', () => {
  socket.emit('create_game');
});

socket.on('game_created', ({ gameCode }) => {
  currentGameCode = gameCode;
  gameCodeEl.textContent = gameCode;
  playersListEl.innerHTML = '';
  questionTitleEl.textContent = '';
  resultsTableContainer.innerHTML = '';
  leaderboardContainer.innerHTML = '';
});

socket.on('player_joined', ({ playerName }) => {
  const li = document.createElement('li');
  li.textContent = playerName;
  playersListEl.appendChild(li);
});

document.getElementById('startQ').addEventListener('click', () => {
  if (!currentGameCode) {
    alert("Créez d'abord une partie.");
    return;
  }
  const index = Number(questionIndexInput.value);
  if (isNaN(index)) {
    alert("Merci de saisir un index de question valide (0, 1, 2, ...).");
    return;
  }
  socket.emit('start_question', { gameCode: currentGameCode, questionIndex: index });
  questionTitleEl.textContent = "Question envoyée. Les joueurs sont en train de répondre…";
  resultsTableContainer.innerHTML = '';
});

document.getElementById('showResults').addEventListener('click', () => {
  if (!currentGameCode) {
    alert("Créez d'abord une partie.");
    return;
  }
  socket.emit('get_results', { gameCode: currentGameCode });
});

socket.on('results', (payload) => {
  const { question, choices, correctIndex, results } = payload;

  questionTitleEl.textContent = question;

  const table = document.createElement('table');
  table.className = 'results-table';

  const thead = document.createElement('thead');
  thead.innerHTML = `
    <tr>
      <th>Joueur</th>
      <th>A répondu</th>
      <th>Choix</th>
      <th>Correct</th>
      <th>Score total</th>
    </tr>
  `;
  table.appendChild(thead);

  const tbody = document.createElement('tbody');

  results.forEach((r) => {
    const tr = document.createElement('tr');

    const tdName = document.createElement('td');
    tdName.textContent = r.name;

    const tdAnswered = document.createElement('td');
    let tagAnswered = document.createElement('span');
    tagAnswered.className = 'tag ' + (r.answered ? 'tag-ok' : 'tag-na');
    tagAnswered.textContent = r.answered ? 'Oui' : 'Non';
    tdAnswered.appendChild(tagAnswered);

    const tdChoice = document.createElement('td');
    if (typeof r.choiceIndex === 'number') {
      tdChoice.textContent = choices[r.choiceIndex] || `Option ${r.choiceIndex + 1}`;
    } else {
      tdChoice.textContent = '—';
    }

    const tdCorrect = document.createElement('td');
    let tagCorrect = document.createElement('span');
    tagCorrect.className = 'tag ' + (r.correct ? 'tag-ok' : (r.answered ? 'tag-ko' : 'tag-na'));
    if (!r.answered) {
      tagCorrect.textContent = 'N/R';
    } else if (r.correct) {
      tagCorrect.textContent = '✔';
    } else {
      tagCorrect.textContent = '✖';
    }
    tdCorrect.appendChild(tagCorrect);

    const tdScore = document.createElement('td');
    tdScore.textContent = r.score;

    tr.appendChild(tdName);
    tr.appendChild(tdAnswered);
    tr.appendChild(tdChoice);
    tr.appendChild(tdCorrect);
    tr.appendChild(tdScore);

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  resultsTableContainer.innerHTML = '';
  resultsTableContainer.appendChild(table);
});

socket.on('leaderboard', (list) => {
  const ul = document.createElement('ul');
  ul.className = 'leaderboard-list';

  list.forEach((p) => {
    const li = document.createElement('li');
    const nameSpan = document.createElement('span');
    nameSpan.textContent = p.name;
    const scoreSpan = document.createElement('span');
    scoreSpan.textContent = p.score + ' pts';
    li.appendChild(nameSpan);
    li.appendChild(scoreSpan);
    ul.appendChild(li);
  });

  leaderboardContainer.innerHTML = '';
  leaderboardContainer.appendChild(ul);
});

socket.on('error_message', ({ message }) => {
  alert(message);
});
