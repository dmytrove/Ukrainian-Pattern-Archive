/**
 * Automatic Pattern Classification System
 * Analyzes pattern matrices and assigns Ukrainian embroidery notation
 */

import {
  UkrainianEmbroideryPattern,
  PatternData,
  WallpaperGroup,
  UkrainianRegion,
  CrystallographicData,
  TopologicalData,
  GraphData,
  SemanticData,
  CulturalData,
  TRADITIONAL_MOTIFS,
  CULTURAL_MEANINGS
} from './ukrainian-embroidery-notation';

// ==================== Pattern Analysis ====================

export interface PatternMatrix {
  data: string[][];
  width: number;
  height: number;
}

export interface PatternFeatures {
  symmetries: SymmetryAnalysis;
  topology: TopologyAnalysis;
  motifs: MotifAnalysis;
  colors: ColorAnalysis;
}

export interface SymmetryAnalysis {
  hasVerticalMirror: boolean;
  hasHorizontalMirror: boolean;
  hasDiagonalMirror: boolean;
  hasRotation90: boolean;
  hasRotation180: boolean;
  estimatedGroup: WallpaperGroup;
  confidence: number;
}

export interface TopologyAnalysis {
  connectedComponents: number;
  holes: number;
  eulerCharacteristic: number;
  estimatedGenus: number;
}

export interface MotifAnalysis {
  detectedMotifs: DetectedMotif[];
  primaryMotif: string;
  confidence: number;
}

export interface DetectedMotif {
  type: string;
  confidence: number;
  positions: Array<{x: number, y: number}>;
  boundingBox: {x: number, y: number, width: number, height: number};
}

export interface ColorAnalysis {
  uniqueColors: string[];
  colorDistribution: Record<string, number>;
  dominantColor: string;
  complexity: number;
}

// ==================== Pattern Classifier ====================

export class PatternClassifier {
  
  /**
   * Automatically classify a pattern matrix and generate full notation
   */
  async classifyPattern(
    matrix: PatternMatrix, 
    metadata?: Partial<{
      region: UkrainianRegion;
      knownMotifs: string[];
      culturalContext: string[];
    }>
  ): Promise<UkrainianEmbroideryPattern> {
    
    // Analyze pattern features
    const features = this.analyzePatternFeatures(matrix);
    
    // Generate pattern data
    const patternData: PatternData = {
      sequence: this.generateSequenceNumber(),
      crystallographic: this.generateCrystallographicData(features.symmetries, matrix),
      topological: this.generateTopologicalData(features.topology),
      graph: this.generateGraphData(features, matrix),
      semantic: this.generateSemanticData(features.motifs, metadata?.knownMotifs),
      cultural: this.generateCulturalData(metadata?.region, metadata?.culturalContext)
    };
    
    return new UkrainianEmbroideryPattern(patternData);
  }

  /**
   * Analyze all pattern features
   */
  private analyzePatternFeatures(matrix: PatternMatrix): PatternFeatures {
    return {
      symmetries: this.analyzeSymmetries(matrix),
      topology: this.analyzeTopology(matrix),
      motifs: this.analyzeMotifs(matrix),
      colors: this.analyzeColors(matrix)
    };
  }

  // ==================== Symmetry Analysis ====================

  private analyzeSymmetries(matrix: PatternMatrix): SymmetryAnalysis {
    const { data, width, height } = matrix;
    
    // Check for mirror symmetries
    const hasVerticalMirror = this.checkVerticalMirror(data, width, height);
    const hasHorizontalMirror = this.checkHorizontalMirror(data, width, height);
    const hasDiagonalMirror = this.checkDiagonalMirror(data, width, height);
    
    // Check for rotational symmetries
    const hasRotation90 = this.checkRotation90(data, width, height);
    const hasRotation180 = this.checkRotation180(data, width, height);
    
    // Estimate wallpaper group
    const { group, confidence } = this.estimateWallpaperGroup({
      hasVerticalMirror,
      hasHorizontalMirror,
      hasDiagonalMirror,
      hasRotation90,
      hasRotation180
    });
    
    return {
      hasVerticalMirror,
      hasHorizontalMirror,
      hasDiagonalMirror,
      hasRotation90,
      hasRotation180,
      estimatedGroup: group,
      confidence
    };
  }

  private checkVerticalMirror(data: string[][], width: number, height: number): boolean {
    const midX = Math.floor(width / 2);
    let matches = 0;
    let total = 0;
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < midX; x++) {
        const leftSymbol = data[y][x];
        const rightSymbol = data[y][width - 1 - x];
        if (leftSymbol === rightSymbol) matches++;
        total++;
      }
    }
    
    return total > 0 ? (matches / total) > 0.85 : false;
  }

  private checkHorizontalMirror(data: string[][], width: number, height: number): boolean {
    const midY = Math.floor(height / 2);
    let matches = 0;
    let total = 0;
    
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < midY; y++) {
        const topSymbol = data[y][x];
        const bottomSymbol = data[height - 1 - y][x];
        if (topSymbol === bottomSymbol) matches++;
        total++;
      }
    }
    
    return total > 0 ? (matches / total) > 0.85 : false;
  }

  private checkDiagonalMirror(data: string[][], width: number, height: number): boolean {
    if (width !== height) return false; // Diagonal mirror requires square pattern
    
    let matches = 0;
    let total = 0;
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (y !== x) {
          const symbol1 = data[y][x];
          const symbol2 = data[x][y];
          if (symbol1 === symbol2) matches++;
          total++;
        }
      }
    }
    
    return total > 0 ? (matches / total) > 0.85 : false;
  }

  private checkRotation90(data: string[][], width: number, height: number): boolean {
    if (width !== height) return false; // 90° rotation requires square pattern
    
    const rotated = this.rotateMatrix90(data, width);
    return this.compareMatrices(data, rotated, width, height) > 0.85;
  }

  private checkRotation180(data: string[][], width: number, height: number): boolean {
    const rotated = this.rotateMatrix180(data, width, height);
    return this.compareMatrices(data, rotated, width, height) > 0.85;
  }

  private rotateMatrix90(data: string[][], size: number): string[][] {
    const rotated: string[][] = Array(size).fill(null).map(() => Array(size).fill(''));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        rotated[x][size - 1 - y] = data[y][x];
      }
    }
    return rotated;
  }

  private rotateMatrix180(data: string[][], width: number, height: number): string[][] {
    const rotated: string[][] = Array(height).fill(null).map(() => Array(width).fill(''));
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        rotated[height - 1 - y][width - 1 - x] = data[y][x];
      }
    }
    return rotated;
  }

  private compareMatrices(matrix1: string[][], matrix2: string[][], width: number, height: number): number {
    let matches = 0;
    let total = width * height;
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (matrix1[y][x] === matrix2[y][x]) matches++;
      }
    }
    
    return matches / total;
  }

  private estimateWallpaperGroup(symmetries: {
    hasVerticalMirror: boolean;
    hasHorizontalMirror: boolean;
    hasDiagonalMirror: boolean;
    hasRotation90: boolean;
    hasRotation180: boolean;
  }): { group: WallpaperGroup; confidence: number } {
    
    const { hasVerticalMirror, hasHorizontalMirror, hasDiagonalMirror, hasRotation90, hasRotation180 } = symmetries;
    
    // Decision tree for wallpaper group classification
    if (hasRotation90) {
      if (hasVerticalMirror && hasHorizontalMirror) {
        return { group: 'p4mm', confidence: 0.9 };
      } else {
        return { group: 'p4', confidence: 0.8 };
      }
    }
    
    if (hasRotation180) {
      if (hasVerticalMirror && hasHorizontalMirror) {
        return { group: 'p2mm', confidence: 0.85 };
      } else {
        return { group: 'p2', confidence: 0.8 };
      }
    }
    
    if (hasVerticalMirror || hasHorizontalMirror) {
      return { group: 'pm', confidence: 0.75 };
    }
    
    // Default to simplest group
    return { group: 'p1', confidence: 0.6 };
  }

  // ==================== Topology Analysis ====================

  private analyzeTopology(matrix: PatternMatrix): TopologyAnalysis {
    const components = this.findConnectedComponents(matrix);
    const holes = this.countHoles(matrix);
    const eulerChar = components - holes;
    const genus = Math.max(0, (2 - eulerChar) / 2);
    
    return {
      connectedComponents: components,
      holes: holes,
      eulerCharacteristic: eulerChar,
      estimatedGenus: Math.round(genus)
    };
  }

  private findConnectedComponents(matrix: PatternMatrix): number {
    const { data, width, height } = matrix;
    const visited = Array(height).fill(null).map(() => Array(width).fill(false));
    let components = 0;
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!visited[y][x] && data[y][x] !== 'W') { // W = white/background
          this.floodFill(data, visited, x, y, width, height, data[y][x]);
          components++;
        }
      }
    }
    
    return components;
  }

  private floodFill(data: string[][], visited: boolean[][], x: number, y: number, width: number, height: number, symbol: string): void {
    const stack = [{x, y}];
    
    while (stack.length > 0) {
      const {x: cx, y: cy} = stack.pop()!;
      
      if (cx < 0 || cx >= width || cy < 0 || cy >= height || visited[cy][cx] || data[cy][cx] !== symbol) {
        continue;
      }
      
      visited[cy][cx] = true;
      
      // Add neighbors to stack
      stack.push(
        {x: cx + 1, y: cy},
        {x: cx - 1, y: cy},
        {x: cx, y: cy + 1},
        {x: cx, y: cy - 1}
      );
    }
  }

  private countHoles(matrix: PatternMatrix): number {
    // Simplified hole detection - count enclosed white regions
    const { data, width, height } = matrix;
    const visited = Array(height).fill(null).map(() => Array(width).fill(false));
    let holes = 0;
    
    // Find white regions that don't touch the border (these are holes)
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (!visited[y][x] && data[y][x] === 'W') {
          const isHole = this.isEnclosedRegion(data, visited, x, y, width, height);
          if (isHole) holes++;
        }
      }
    }
    
    return holes;
  }

  private isEnclosedRegion(data: string[][], visited: boolean[][], startX: number, startY: number, width: number, height: number): boolean {
    const stack = [{x: startX, y: startY}];
    const region: Array<{x: number, y: number}> = [];
    let touchesBorder = false;
    
    // Explore the white region
    while (stack.length > 0) {
      const {x, y} = stack.pop()!;
      
      if (x < 0 || x >= width || y < 0 || y >= height || visited[y][x] || data[y][x] !== 'W') {
        continue;
      }
      
      if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
        touchesBorder = true;
      }
      
      visited[y][x] = true;
      region.push({x, y});
      
      stack.push(
        {x: x + 1, y: y},
        {x: x - 1, y: y},
        {x: x, y: y + 1},
        {x: x, y: y - 1}
      );
    }
    
    return !touchesBorder && region.length > 2; // Must be enclosed and significant size
  }

  // ==================== Motif Analysis ====================

  private analyzeMotifs(matrix: PatternMatrix): MotifAnalysis {
    const detectedMotifs = this.detectKnownMotifs(matrix);
    const primaryMotif = this.determinePrimaryMotif(detectedMotifs);
    const confidence = detectedMotifs.length > 0 ? 
      Math.max(...detectedMotifs.map(m => m.confidence)) : 0.1;
    
    return {
      detectedMotifs,
      primaryMotif,
      confidence
    };
  }

  private detectKnownMotifs(matrix: PatternMatrix): DetectedMotif[] {
    const motifs: DetectedMotif[] = [];
    
    // Check for cross patterns
    const crosses = this.detectCrossMotifs(matrix);
    motifs.push(...crosses);
    
    // Check for diamond patterns
    const diamonds = this.detectDiamondMotifs(matrix);
    motifs.push(...diamonds);
    
    // Check for tree-like structures
    const trees = this.detectTreeMotifs(matrix);
    motifs.push(...trees);
    
    return motifs.sort((a, b) => b.confidence - a.confidence);
  }

  private detectCrossMotifs(matrix: PatternMatrix): DetectedMotif[] {
    const { data, width, height } = matrix;
    const crosses: DetectedMotif[] = [];
    
    // Look for cross patterns (+ shape)
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const center = data[y][x];
        if (center !== 'W') {
          const up = data[y - 1][x];
          const down = data[y + 1][x];
          const left = data[y][x - 1];
          const right = data[y][x + 1];
          
          if (center === up && center === down && center === left && center === right) {
            crosses.push({
              type: 'Cross',
              confidence: 0.8,
              positions: [{x, y}],
              boundingBox: { x: x - 1, y: y - 1, width: 3, height: 3 }
            });
          }
        }
      }
    }
    
    return crosses;
  }

  private detectDiamondMotifs(matrix: PatternMatrix): DetectedMotif[] {
    const { data, width, height } = matrix;
    const diamonds: DetectedMotif[] = [];
    
    // Look for diamond patterns
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const center = data[y][x];
        if (center !== 'W') {
          const top = data[y - 1][x];
          const bottom = data[y + 1][x];
          const left = data[y][x - 1];
          const right = data[y][x + 1];
          
          // Check for diamond shape
          if (center === top && center === bottom && center === left && center === right &&
              data[y - 1][x - 1] === 'W' && data[y - 1][x + 1] === 'W' &&
              data[y + 1][x - 1] === 'W' && data[y + 1][x + 1] === 'W') {
            diamonds.push({
              type: 'Diamond',
              confidence: 0.75,
              positions: [{x, y}],
              boundingBox: { x: x - 1, y: y - 1, width: 3, height: 3 }
            });
          }
        }
      }
    }
    
    return diamonds;
  }

  private detectTreeMotifs(matrix: PatternMatrix): DetectedMotif[] {
    const { data, width, height } = matrix;
    const trees: DetectedMotif[] = [];
    
    // Look for vertical tree-like structures
    for (let x = 1; x < width - 1; x++) {
      let trunkHeight = 0;
      let crownWidth = 0;
      
      // Find vertical trunk from bottom
      for (let y = height - 1; y >= 0; y--) {
        if (data[y][x] !== 'W') {
          trunkHeight++;
        } else {
          break;
        }
      }
      
      // Check for crown (wider top section)
      if (trunkHeight > 2) {
        const crownY = height - trunkHeight - 1;
        if (crownY >= 0) {
          let leftExtent = 0, rightExtent = 0;
          
          // Check left extent
          for (let dx = 1; dx < Math.min(3, x); dx++) {
            if (data[crownY][x - dx] !== 'W') leftExtent++;
            else break;
          }
          
          // Check right extent
          for (let dx = 1; dx < Math.min(3, width - x); dx++) {
            if (data[crownY][x + dx] !== 'W') rightExtent++;
            else break;
          }
          
          crownWidth = leftExtent + rightExtent + 1;
          
          if (crownWidth > trunkHeight * 0.8) {
            trees.push({
              type: 'Tree_of_Life',
              confidence: 0.7,
              positions: [{x, y: height - trunkHeight}],
              boundingBox: { 
                x: x - leftExtent, 
                y: crownY, 
                width: crownWidth, 
                height: trunkHeight + 2 
              }
            });
          }
        }
      }
    }
    
    return trees;
  }

  private determinePrimaryMotif(motifs: DetectedMotif[]): string {
    if (motifs.length === 0) return 'Geometric';
    
    // Return the motif with highest confidence
    const primary = motifs[0];
    return TRADITIONAL_MOTIFS.includes(primary.type) ? primary.type : 'Geometric';
  }

  // ==================== Color Analysis ====================

  private analyzeColors(matrix: PatternMatrix): ColorAnalysis {
    const { data } = matrix;
    const colorCount: Record<string, number> = {};
    let total = 0;
    
    // Count color occurrences
    for (const row of data) {
      for (const symbol of row) {
        colorCount[symbol] = (colorCount[symbol] || 0) + 1;
        total++;
      }
    }
    
    const uniqueColors = Object.keys(colorCount);
    const dominantColor = Object.entries(colorCount)
      .sort(([,a], [,b]) => b - a)[0][0];
    
    // Calculate color distribution percentages
    const colorDistribution: Record<string, number> = {};
    for (const [color, count] of Object.entries(colorCount)) {
      colorDistribution[color] = count / total;
    }
    
    const complexity = uniqueColors.length / 4; // Normalized to typical 4-color palette
    
    return {
      uniqueColors,
      colorDistribution,
      dominantColor,
      complexity
    };
  }

  // ==================== Data Generation ====================

  private generateCrystallographicData(symmetries: SymmetryAnalysis, matrix: PatternMatrix): CrystallographicData {
    const { width, height } = matrix;
    
    return {
      symmetryGroup: symmetries.estimatedGroup,
      unitCell: {
        a: width * 2, // Assuming 2mm per cell
        b: height * 2,
        gamma: width === height ? 90 : Math.atan2(height, width) * 180 / Math.PI
      },
      symmetryElements: {
        rotations: this.getRotationsForGroup(symmetries.estimatedGroup),
        reflections: symmetries.hasVerticalMirror || symmetries.hasHorizontalMirror,
        glideReflections: false, // Simplified - would need more complex analysis
        translations: true
      }
    };
  }

  private getRotationsForGroup(group: WallpaperGroup): number[] {
    switch (group) {
      case 'p4':
      case 'p4mm':
      case 'p4gm':
        return [90, 180, 270];
      case 'p2':
      case 'p2mm':
      case 'p2mg':
      case 'p2gg':
      case 'c2mm':
        return [180];
      case 'p3':
      case 'p3m1':
      case 'p31m':
        return [120, 240];
      case 'p6':
      case 'p6mm':
        return [60, 120, 180, 240, 300];
      default:
        return [];
    }
  }

  private generateTopologicalData(topology: TopologyAnalysis): TopologicalData {
    return {
      bettiNumbers: {
        B0: topology.connectedComponents,
        B1: topology.holes,
        B2: 0 // 2D patterns don't have 2D voids
      },
      eulerCharacteristic: topology.eulerCharacteristic,
      genus: topology.estimatedGenus
    };
  }

  private generateGraphData(features: PatternFeatures, matrix: PatternMatrix): GraphData {
    const nodes = features.motifs.detectedMotifs.length || Math.ceil(matrix.width * matrix.height / 16);
    const edges = Math.floor(nodes * 1.3); // Estimate based on typical connectivity
    
    return {
      nodes,
      edges,
      properties: {
        density: edges / (nodes * (nodes - 1) / 2),
        clustering: 0.6, // Default estimate
        centrality: features.motifs.detectedMotifs.map((motif, i) => ({
          motifId: `motif_${i}`,
          betweennessCentrality: motif.confidence * 0.8,
          degreeCentrality: motif.confidence * 0.6,
          eigenvectorCentrality: motif.confidence * 0.7
        }))
      }
    };
  }

  private generateSemanticData(motifs: MotifAnalysis, knownMotifs?: string[]): SemanticData {
    const primaryMotif = knownMotifs?.[0] || motifs.primaryMotif;
    const meanings = this.inferMeanings(primaryMotif);
    
    return {
      primaryMotif,
      meanings,
      relationships: {
        implies: this.getImpliedMeanings(primaryMotif),
        combines: this.getCombinedMotifs(primaryMotif),
        evolves: this.getEvolutionaryVariants(primaryMotif)
      }
    };
  }

  private inferMeanings(motif: string): string[] {
    const motifMeanings: Record<string, string[]> = {
      'Tree_of_Life': ['Fertility', 'Family_Continuity', 'Growth'],
      'Cross': ['Protection', 'Faith', 'Balance'],
      'Diamond': ['Prosperity', 'Earth', 'Stability'],
      'Kalyna': ['Love', 'Beauty', 'Ukrainian_Identity'],
      'Star': ['Guidance', 'Hope', 'Divine_Protection'],
      'Geometric': ['Harmony', 'Order', 'Tradition']
    };
    
    return motifMeanings[motif] || ['Traditional', 'Cultural_Heritage'];
  }

  private getImpliedMeanings(motif: string): string[] {
    const implications: Record<string, string[]> = {
      'Tree_of_Life': ['Connection_to_Ancestors', 'Spiritual_Growth'],
      'Cross': ['Religious_Faith', 'Moral_Guidance'],
      'Diamond': ['Material_Wealth', 'Security'],
      'Kalyna': ['National_Pride', 'Feminine_Beauty']
    };
    
    return implications[motif] || ['Cultural_Significance'];
  }

  private getCombinedMotifs(motif: string): string[] {
    const combinations: Record<string, string[]> = {
      'Tree_of_Life': ['Kalyna', 'Oak_leaves', 'Bird'],
      'Cross': ['Diamond', 'Star', 'Roses'],
      'Diamond': ['Cross', 'Geometric_border'],
      'Kalyna': ['Tree_of_Life', 'Wheat_ears']
    };
    
    return combinations[motif] || [];
  }

  private getEvolutionaryVariants(motif: string): string[] {
    const variants: Record<string, string[]> = {
      'Tree_of_Life': ['Stylized_tree', 'Christian_tree', 'Modern_tree'],
      'Cross': ['Orthodox_cross', 'Celtic_cross', 'Decorative_cross'],
      'Diamond': ['Multi_diamond', 'Diamond_chain', 'Star_diamond']
    };
    
    return variants[motif] || [`Modern_${motif}`, `Stylized_${motif}`];
  }

  private generateCulturalData(region?: UkrainianRegion, context?: string[]): CulturalData {
    const defaultRegion: UkrainianRegion = region || 'Poltava'; // Default assumption
    
    return {
      region: defaultRegion,
      period: { century: 20, period: 'early' }, // Default to early 20th century
      master: { known: false },
      context: {
        occasion: context?.filter(c => ['Wedding', 'Easter', 'Harvest'].includes(c)) || ['Traditional'],
        garment: ['Vyshyvanka'],
        social: ['Cultural']
      },
      authenticity: {
        verified: false,
        source: 'Digital_Analysis',
        documentation: ['Automated_Classification']
      }
    };
  }

  private generateSequenceNumber(): number {
    // In a real implementation, this would query the database for the next sequence number
    return Math.floor(Math.random() * 999) + 1;
  }
}

// ==================== Export ====================

export const patternClassifier = new PatternClassifier();
export { UkrainianEmbroideryPattern } from './ukrainian-embroidery-notation';
export type { UkrainianRegion } from './ukrainian-embroidery-notation';