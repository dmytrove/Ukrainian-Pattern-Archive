// Pattern Detection Web Worker
class PatternDetectionWorker {
  constructor() {
    this.setupMessageHandlers();
  }

  setupMessageHandlers() {
    self.onmessage = (event) => {
      const { type, data } = event.data;
      
      try {
        switch (type) {
          case 'DETECT_GROUPS':
            this.handleDetectGroups(data);
            break;
          case 'FIND_MINIMAL_PATTERN':
            this.handleFindMinimalPattern(data);
            break;
          case 'PROCESS_MATRIX':
            this.handleProcessMatrix(data);
            break;
          default:
            this.sendError(`Unknown message type: ${type}`);
        }
      } catch (error) {
        this.sendError(error.message);
      }
    };
  }

  handleDetectGroups({ matrix, patternThreshold, requestId }) {
    const groups = this.detectGroups(matrix, patternThreshold);
    this.sendResult('DETECT_GROUPS_COMPLETE', { groups, requestId });
  }

  handleFindMinimalPattern({ groupMatrix, threshold, minHeight, maxHeight, requestId }) {
    const pattern = this.findMinimalPattern(groupMatrix, threshold, minHeight, maxHeight);
    this.sendResult('FIND_MINIMAL_PATTERN_COMPLETE', { pattern, requestId });
  }

  handleProcessMatrix({ imageData, gridSize, palette, requestId }) {
    const matrix = this.processImageToMatrix(imageData, gridSize, palette);
    this.sendResult('PROCESS_MATRIX_COMPLETE', { matrix, requestId });
  }

  processImageToMatrix(imageData, gridSize, palette) {
    const { data, width, height } = imageData;
    const cellWidth = width / gridSize.width;
    const cellHeight = height / gridSize.height;
    const matrix = [];

    for (let row = 0; row < gridSize.height; row++) {
      const matrixRow = [];
      for (let col = 0; col < gridSize.width; col++) {
        const x = Math.floor(col * cellWidth + cellWidth / 2);
        const y = Math.floor(row * cellHeight + cellHeight / 2);
        
        const pixelIndex = (y * width + x) * 4;
        const r = data[pixelIndex];
        const g = data[pixelIndex + 1];
        const b = data[pixelIndex + 2];
        
        const closestColor = this.findClosestColor([r, g, b], palette);
        matrixRow.push(closestColor.symbol);
      }
      matrix.push(matrixRow);
    }

    return matrix;
  }

  findClosestColor(rgb, palette) {
    let closestColor = palette.colors[0];
    let minDistance = Infinity;

    palette.colors.forEach((color) => {
      const paletteRgb = this.hexToRgb(color.hex);
      const distance = this.getColorDistance(rgb, paletteRgb);
      if (distance < minDistance) {
        minDistance = distance;
        closestColor = color;
      }
    });

    return closestColor;
  }

  hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
      : [0, 0, 0];
  }

  getColorDistance(color1, color2) {
    return Math.sqrt(
      Math.pow(color1[0] - color2[0], 2) + 
      Math.pow(color1[1] - color2[1], 2) + 
      Math.pow(color1[2] - color2[2], 2)
    );
  }

  detectGroups(matrix, patternThreshold) {
    if (matrix.length === 0) return [];

    const visited = Array(matrix.length)
      .fill(null)
      .map(() => Array(matrix[0].length).fill(false));
    const groups = [];
    let groupId = 1;

    for (let row = 0; row < matrix.length; row++) {
      for (let col = 0; col < matrix[0].length; col++) {
        if (!visited[row][col] && matrix[row][col] !== "W") {
          const groupCells = this.findConnectedCells(matrix, row, col, visited);

          if (groupCells.length > 0) {
            const rows = groupCells.map((cell) => cell.row);
            const cols = groupCells.map((cell) => cell.col);

            const bounds = {
              minRow: Math.min(...rows),
              maxRow: Math.max(...rows),
              minCol: Math.min(...cols),
              maxCol: Math.max(...cols),
            };

            const group = {
              id: groupId++,
              cells: groupCells,
              bounds,
              width: bounds.maxCol - bounds.minCol + 1,
              height: bounds.maxRow - bounds.minRow + 1,
            };

            const groupMatrix = this.extractGroupMatrix(group, matrix);
            const minimalPattern = this.findMinimalPattern(groupMatrix, patternThreshold);
            if (minimalPattern) {
              group.minimalPattern = minimalPattern;
            }

            groups.push(group);
          }
        }
      }
    }

    return groups.sort((a, b) => a.bounds.minRow - b.bounds.minRow || a.bounds.minCol - b.bounds.minCol);
  }

  findConnectedCells(matrix, startRow, startCol, visited) {
    const group = [];
    const stack = [{ row: startRow, col: startCol }];

    while (stack.length > 0) {
      const { row, col } = stack.pop();

      if (visited[row][col] || matrix[row][col] === "W") continue;

      visited[row][col] = true;
      group.push({ row, col, symbol: matrix[row][col] });

      // Check all cells within 2-cell distance
      for (let r = Math.max(0, row - 2); r <= Math.min(matrix.length - 1, row + 2); r++) {
        for (let c = Math.max(0, col - 2); c <= Math.min(matrix[0].length - 1, col + 2); c++) {
          if (!visited[r][c] && matrix[r][c] !== "W" && this.isWithinDistance(row, col, r, c, 2)) {
            stack.push({ row: r, col: c });
          }
        }
      }
    }

    return group;
  }

  isWithinDistance(row1, col1, row2, col2, maxDistance) {
    return Math.abs(row1 - row2) <= maxDistance && Math.abs(col1 - col2) <= maxDistance;
  }

  extractGroupMatrix(group, matrix) {
    const bounds = group.customBounds || group.bounds;
    const width = bounds.maxCol - bounds.minCol + 1;
    const height = bounds.maxRow - bounds.minRow + 1;
    const groupMatrix = [];

    for (let row = 0; row < height; row++) {
      const matrixRow = [];
      for (let col = 0; col < width; col++) {
        const actualRow = bounds.minRow + row;
        const actualCol = bounds.minCol + col;
        const cell = group.cells.find((c) => c.row === actualRow && c.col === actualCol);
        matrixRow.push(cell ? cell.symbol : "W");
      }
      groupMatrix.push(matrixRow);
    }

    return groupMatrix;
  }

  findMinimalPattern(groupMatrix, threshold, minHeight, maxHeight) {
    const height = groupMatrix.length;
    const width = groupMatrix[0]?.length || 0;

    if (height === 0 || width === 0) return null;

    let bestPattern = null;
    let bestScore = 0;

    const minPatternHeight = minHeight || height;
    const maxPatternHeight = maxHeight || height;

    for (let patternHeight = minPatternHeight; patternHeight <= Math.min(maxPatternHeight, height); patternHeight++) {
      for (let patternWidth = 1; patternWidth <= width; patternWidth++) {
        const horizontalReps = width / patternWidth;
        const verticalReps = height / patternHeight;

        if (horizontalReps < 2 && verticalReps < 2) continue;

        const candidatePattern = [];
        for (let row = 0; row < patternHeight; row++) {
          candidatePattern.push(groupMatrix[row].slice(0, patternWidth));
        }

        let totalComparisons = 0;
        let totalMatches = 0;

        for (let startCol = 0; startCol + patternWidth <= width; startCol += patternWidth) {
          for (let startRow = 0; startRow + patternHeight <= height; startRow += patternHeight) {
            const testPattern = [];
            for (let row = 0; row < patternHeight; row++) {
              testPattern.push(groupMatrix[startRow + row].slice(startCol, startCol + patternWidth));
            }

            const similarity = this.calculatePatternSimilarity(candidatePattern, testPattern);
            totalMatches += similarity * patternHeight * patternWidth;
            totalComparisons += patternHeight * patternWidth;
          }
        }

        const confidence = totalComparisons > 0 ? totalMatches / totalComparisons : 0;

        if (confidence >= threshold) {
          const score = confidence / (patternWidth * patternHeight);
          if (score > bestScore) {
            bestScore = score;
            bestPattern = {
              width: patternWidth,
              height: patternHeight,
              pattern: candidatePattern,
              confidence,
              repetitions: {
                horizontal: Math.floor(width / patternWidth),
                vertical: Math.floor(height / patternHeight),
              },
            };
          }
        }
      }
    }

    return bestPattern;
  }

  calculatePatternSimilarity(pattern1, pattern2) {
    if (pattern1.length !== pattern2.length || pattern1[0]?.length !== pattern2[0]?.length) {
      return 0;
    }

    let matches = 0;
    let total = 0;

    for (let row = 0; row < pattern1.length; row++) {
      for (let col = 0; col < pattern1[0].length; col++) {
        if (pattern1[row][col] === pattern2[row][col]) {
          matches++;
        }
        total++;
      }
    }

    return total > 0 ? matches / total : 0;
  }

  sendResult(type, data) {
    self.postMessage({ type, data });
  }

  sendError(message) {
    self.postMessage({ type: 'ERROR', error: message });
  }
}

// Initialize the worker
new PatternDetectionWorker();