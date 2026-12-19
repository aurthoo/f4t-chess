/** Move list rendering and navigation */

class MoveListManager {
  constructor(moveListDiv, moveListPanel, gameState, boardUI, networkManager) {
    this.moveListDiv = moveListDiv;
    this.moveListPanel = moveListPanel;
    this.gameState = gameState;
    this.boardUI = boardUI;
    this.networkManager = networkManager;
  }

  /** Render move list UI */
  render() {
    const moves = this.gameState.getHistory({ verbose: true });

    if (moves.length === 0) {
      this.moveListDiv.innerHTML = 'No moves yet';
      this.moveListPanel.style.display = 'none';
      return;
    }

    this.moveListPanel.style.display = 'block';
    let html = '';

    moves.forEach((move, index) => {
      const san = move.san;
      const moveNumber = Math.floor(index / 2) + 1;
      const isWhiteMove = index % 2 === 0;

      // Add annotation based on move type
      let annotation = '';
      if (move.captured) {
        annotation = ' (capture)';
      }

      // Highlight the move if it's the current position boundary
      const isCurrent = index === this.gameState.getHistory().length - 1;

      html += `<div style="padding: 2px 4px; border-radius: 3px; margin: 2px 0;
        cursor: pointer; color: ${isCurrent ? 'var(--accent)' : 'var(--muted-foreground)'}"
        onclick="window.navigateToMove(${index})">
        <span style="width: 30px;">${moveNumber}.</span>
        <span>${san}${annotation}</span>
      </div>`;
    });

    this.moveListDiv.innerHTML = html;

    // Expose navigateToMove globally for onclick handlers
    window.navigateToMove = (moveIndex) => this.navigateToMove(moveIndex);
  }

  /** Navigate to move at given index */
  navigateToMove(moveIndex) {
    const moves = this.gameState.getHistory({ verbose: true });
    if (moveIndex < 0 || moveIndex >= moves.length) return;

    // Replay moves up to the selected index
    // We need to reset the game and replay
    const currentFen = this.gameState.getFEN();
    
    // Create a temporary game to replay
    const tempGame = new Chess();
    for (let i = 0; i <= moveIndex; i++) {
      tempGame.move(moves[i]);
    }

    // Load the position
    this.gameState.loadFEN(tempGame.fen());
    this.boardUI.setPosition(tempGame.fen(), false);
    this.boardUI.clearHighlights();

    // Update UI
    if (this.networkManager && this.networkManager.uiCallbacks && this.networkManager.uiCallbacks.onStateLoad) {
      this.networkManager.uiCallbacks.onStateLoad();
    }

    // Hide move list
    this.moveListPanel.style.display = 'none';
  }

  /** Show move list panel */
  show() {
    this.moveListPanel.style.display = 'block';
  }

  /** Hide move list panel */
  hide() {
    this.moveListPanel.style.display = 'none';
  }
}

export { MoveListManager };
