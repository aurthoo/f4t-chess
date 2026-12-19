/** Move list rendering */
class MoveListManager {
    moveListDiv;
    moveListPanel;
    gameState;
    constructor(moveListDiv, moveListPanel, gameState) {
        this.moveListDiv = moveListDiv;
        this.moveListPanel = moveListPanel;
        this.gameState = gameState;
    }
    /** Render the read-only move history with annotations. */
    render() {
        const moves = this.gameState.getHistory({ verbose: true });
        if (moves.length === 0) {
            if (this.moveListDiv)
                this.moveListDiv.innerHTML = 'No moves yet';
            if (this.moveListPanel)
                this.moveListPanel.style.display = 'none';
            return;
        }
        if (this.moveListPanel)
            this.moveListPanel.style.display = 'block';
        const rows = moves.map((move, index) => {
            const moveNumber = Math.floor(index / 2) + 1;
            const annotations = [];
            if (move.captured)
                annotations.push('Capture');
            if (move.san?.includes('#'))
                annotations.push('Checkmate');
            else if (move.san?.includes('+'))
                annotations.push('Check');
            if (move.promotion)
                annotations.push('Promotion');
            if (move.san?.includes('O-O') || move.san?.includes('0-0'))
                annotations.push('Castle');
            const annotationHtml = annotations.length
                ? `<span class="move-annotation">${annotations
                    .map((text) => `<span class="annotation-badge">${text}</span>`)
                    .join('')}</span>`
                : '';
            return `
        <div class="move-row${index === moves.length - 1 ? ' move-current' : ''}">
          <span class="move-number">${moveNumber}.</span>
          <span class="move-san">${move.san}</span>
          ${annotationHtml}
        </div>
      `;
        });
        if (this.moveListDiv) {
            this.moveListDiv.innerHTML = rows.join('');
            this.moveListDiv.scrollTop = this.moveListDiv.scrollHeight;
        }
    }
    /** Show the move list panel. */
    show() {
        if (this.moveListPanel)
            this.moveListPanel.style.display = 'block';
    }
    /** Hide the move list panel. */
    hide() {
        if (this.moveListPanel)
            this.moveListPanel.style.display = 'none';
    }
}
export { MoveListManager };
//# sourceMappingURL=move-list.js.map