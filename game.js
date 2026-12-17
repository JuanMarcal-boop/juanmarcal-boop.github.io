// Four in a row. The file has two parts:
//   1. Rules: functions that only look at the board, with no HTML.
//   2. Page: draws the board and reacts to clicks and keys.

// ---------- 1. Rules ----------

const ROWS = 6;
const COLUMNS = 7;
const EMPTY = 0;
const YELLOW = 1; // the person who starts
const RED = 2;    // the computer, or the friend

// board[row][column]. Row 0 is the top, row 5 is the bottom.
function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLUMNS).fill(EMPTY));
}

// Row where a disc lands in this column, or -1 when the column is full.
function landingRow(board, column) {
  for (let row = ROWS - 1; row >= 0; row--) {
    if (board[row][column] === EMPTY) return row;
  }
  return -1;
}

function openColumns(board) {
  const columns = [];
  for (let column = 0; column < COLUMNS; column++) {
    if (landingRow(board, column) !== -1) columns.push(column);
  }
  return columns;
}

// Returns the four winning cells of a player, or null.
function findFour(board, player) {
  const directions = [[0, 1], [1, 0], [1, 1], [1, -1]]; // right, down, two diagonals
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      for (const [rowStep, columnStep] of directions) {
        const cells = [0, 1, 2, 3].map((i) => [row + i * rowStep, column + i * columnStep]);
        // "?." avoids an error when the line goes outside the board.
        if (cells.every(([r, c]) => board[r]?.[c] === player)) return cells;
      }
    }
  }
  return null;
}

// Tries a move, checks the result, and undoes it.
function winsWith(board, column, player) {
  const row = landingRow(board, column);
  if (row === -1) return false;
  board[row][column] = player;
  const wins = findFour(board, player) !== null;
  board[row][column] = EMPTY;
  return wins;
}

// After RED plays here, can YELLOW win by playing on top of it?
function givesAwayWin(board, column) {
  const row = landingRow(board, column);
  board[row][column] = RED;
  const gives = winsWith(board, column, YELLOW);
  board[row][column] = EMPTY;
  return gives;
}

// The computer's rules, in order. They are explained on the page.
function chooseColumn(board) {
  const open = openColumns(board);

  const win = open.find((column) => winsWith(board, column, RED));
  if (win !== undefined) return win;

  const block = open.find((column) => winsWith(board, column, YELLOW));
  if (block !== undefined) return block;

  const safe = open.filter((column) => !givesAwayWin(board, column));
  const options = safe.length > 0 ? safe : open;

  const center = (COLUMNS - 1) / 2;
  const distance = (column) => Math.abs(column - center);
  const shortest = Math.min(...options.map(distance));
  const best = options.filter((column) => distance(column) === shortest);
  return best[Math.floor(Math.random() * best.length)]; // left or right, at random
}

// ---------- 2. Page ----------

const boardElement = document.getElementById("board");
const statusElement = document.getElementById("status");
const scoreElement = document.getElementById("score");

let board, turn, finished, winningCells, lastMove, computerTimer;
let againstComputer = true;
const score = loadScore();

// The browser can block localStorage, so a failure here must not stop the game.
function loadScore() {
  try {
    const saved = JSON.parse(localStorage.getItem("four-in-a-row-score"));
    if (Number.isInteger(saved?.you) && Number.isInteger(saved?.computer)) return saved;
  } catch {}
  return { you: 0, computer: 0 };
}
function saveScore() {
  try { localStorage.setItem("four-in-a-row-score", JSON.stringify(score)); } catch {}
}

function startGame() {
  clearTimeout(computerTimer); // cancels a computer move that was waiting
  board = createBoard();
  turn = YELLOW;
  finished = false;
  winningCells = [];
  lastMove = null;
  statusElement.textContent = againstComputer
    ? "You are yellow. Pick a column."
    : "Yellow starts. Pick a column.";
  draw();
}

function play(column) {
  const row = landingRow(board, column);
  if (finished || row === -1) return;

  board[row][column] = turn;
  lastMove = [row, column];
  const four = findFour(board, turn);

  if (four) {
    finished = true;
    winningCells = four;
    if (againstComputer) {
      if (turn === YELLOW) score.you++; else score.computer++;
      saveScore();
      statusElement.textContent = turn === YELLOW ? "You win!" : "The computer wins.";
    } else {
      statusElement.textContent = turn === YELLOW ? "Yellow wins!" : "Red wins!";
    }
  } else if (openColumns(board).length === 0) {
    finished = true;
    statusElement.textContent = "It's a draw. The board is full.";
  } else {
    const computerPlayed = againstComputer && turn === RED;
    turn = turn === YELLOW ? RED : YELLOW;
    if (againstComputer && turn === RED) {
      statusElement.textContent = "Computer's turn.";
      computerTimer = setTimeout(() => play(chooseColumn(board)), 650);
    } else if (computerPlayed) {
      statusElement.textContent = `The computer played column ${column + 1}. Your turn.`;
    } else {
      statusElement.textContent = turn === YELLOW ? "Yellow's turn." : "Red's turn.";
    }
  }
  draw();
}

// Creates the seven columns once. draw() only updates them.
function createColumns() {
  for (let column = 0; column < COLUMNS; column++) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "column";
    for (let row = 0; row < ROWS; row++) {
      const cell = document.createElement("span");
      cell.className = "cell";
      button.append(cell);
    }
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-disabled") !== "true") play(column);
    });
    boardElement.append(button);
  }
}

function draw() {
  const waiting = finished || (againstComputer && turn === RED);
  const names = { [EMPTY]: "empty", [YELLOW]: "yellow", [RED]: "red" };
  boardElement.classList.toggle("red-turn", turn === RED);

  [...boardElement.children].forEach((button, column) => {
    const next = landingRow(board, column);
    // aria-disabled keeps the keyboard focus, which "disabled" would lose.
    button.setAttribute("aria-disabled", String(waiting || next === -1));
    const discs = board.map((row) => names[row[column]]).filter((name) => name !== "empty").reverse();
    button.setAttribute("aria-label",
      `Column ${column + 1}. ${discs.length ? "From the bottom: " + discs.join(", ") : "Empty"}.`);

    [...button.children].forEach((cell, row) => {
      cell.className = row === next ? "cell next" : "cell";
      cell.replaceChildren();
      const player = board[row][column];
      if (player === EMPTY) return;

      const disc = document.createElement("span");
      disc.className = `disc ${names[player]}`;
      if (winningCells.some(([r, c]) => r === row && c === column)) disc.classList.add("win");
      if (lastMove && lastMove[0] === row && lastMove[1] === column) {
        disc.classList.add("drop");
        disc.style.setProperty("--fall", row + 1);
      }
      cell.append(disc);
    });
  });

  scoreElement.textContent = againstComputer
    ? `Score: you ${score.you}, computer ${score.computer}`
    : "";
}

// Left and right arrows move between columns.
boardElement.addEventListener("keydown", (event) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step) return;
  const buttons = [...boardElement.children];
  const current = buttons.indexOf(document.activeElement);
  buttons[(current + step + COLUMNS) % COLUMNS].focus();
  event.preventDefault();
});

document.getElementById("new-game").addEventListener("click", startGame);
document.querySelectorAll('input[name="mode"]').forEach((input) => {
  input.addEventListener("change", () => {
    againstComputer = input.value === "computer";
    startGame();
  });
});

createColumns();
// Some browsers remember the selected option after a reload.
againstComputer = document.querySelector('input[name="mode"]:checked').value === "computer";
startGame();
