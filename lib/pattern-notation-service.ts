/**
 * Pattern Notation Service
 * Integrates Ukrainian embroidery notation with the existing pattern library
 */

import { PatternLibraryItem } from '@/types';
import { patternClassifier, PatternMatrix, UkrainianEmbroideryPattern } from './pattern-classifier';
import type { UkrainianRegion } from './ukrainian-embroidery-notation';

export interface NotationOptions {
  region?: UkrainianRegion;
  knownMotifs?: string[];
  culturalContext?: string[];
  autoClassify?: boolean;
}

export class PatternNotationService {
  
  /**
   * Add Ukrainian embroidery notation to a pattern library item
   */
  async addNotation(
    patternItem: PatternLibraryItem, 
    options: NotationOptions = {}
  ): Promise<PatternLibraryItem> {
    
    const { autoClassify = true } = options;
    
    console.log('PatternNotationService.addNotation called with:', {
      patternId: patternItem.id,
      patternName: patternItem.name,
      autoClassify,
      options
    });
    
    if (!autoClassify) {
      // If auto-classification is disabled, return as-is
      console.log('Auto-classification disabled, returning original pattern');
      return patternItem;
    }

    try {
      // Convert pattern to matrix format expected by classifier
      const matrix: PatternMatrix = {
        data: patternItem.pattern,
        width: patternItem.width,
        height: patternItem.height
      };

      console.log('Matrix created:', { width: matrix.width, height: matrix.height });

      // Classify the pattern
      const ukrainianPattern = await patternClassifier.classifyPattern(matrix, {
        region: options.region,
        knownMotifs: options.knownMotifs,
        culturalContext: options.culturalContext
      });

      console.log('Pattern classified, ID:', ukrainianPattern.id);

      // Convert to the format expected by PatternLibraryItem
      const notation = this.convertToNotationFormat(ukrainianPattern);

      console.log('Notation converted successfully');

      return {
        ...patternItem,
        ukrainianNotation: notation
      };

    } catch (error) {
      console.error('Error adding Ukrainian notation:', error);
      return patternItem; // Return original pattern if classification fails
    }
  }

  /**
   * Batch process multiple patterns to add notation
   */
  async addNotationBatch(
    patterns: PatternLibraryItem[],
    options: NotationOptions = {}
  ): Promise<PatternLibraryItem[]> {
    
    const results: PatternLibraryItem[] = [];
    
    for (const pattern of patterns) {
      const notatedPattern = await this.addNotation(pattern, options);
      results.push(notatedPattern);
      
      // Add small delay to prevent overwhelming the system
      await this.delay(10);
    }
    
    return results;
  }

  /**
   * Update existing notation with new information
   */
  updateNotation(
    patternItem: PatternLibraryItem,
    updates: Partial<PatternLibraryItem['ukrainianNotation']>
  ): PatternLibraryItem {
    
    if (!patternItem.ukrainianNotation) {
      console.warn('Pattern has no Ukrainian notation to update');
      return patternItem;
    }

    return {
      ...patternItem,
      ukrainianNotation: {
        ...patternItem.ukrainianNotation,
        ...updates
      }
    };
  }

  /**
   * Search patterns by notation properties
   */
  searchByNotation(
    patterns: PatternLibraryItem[],
    criteria: {
      symmetryGroup?: string;
      region?: string;
      primaryMotif?: string;
      meanings?: string[];
      complexity?: { min: number; max: number };
    }
  ): PatternLibraryItem[] {
    
    return patterns.filter(pattern => {
      const notation = pattern.ukrainianNotation;
      if (!notation) return false;

      // Check symmetry group
      if (criteria.symmetryGroup && notation.crystallographic.symmetryGroup !== criteria.symmetryGroup) {
        return false;
      }

      // Check region
      if (criteria.region && notation.cultural.region !== criteria.region) {
        return false;
      }

      // Check primary motif
      if (criteria.primaryMotif && notation.semantic.primaryMotif !== criteria.primaryMotif) {
        return false;
      }

      // Check meanings
      if (criteria.meanings && criteria.meanings.length > 0) {
        const hasAnyMeaning = criteria.meanings.some(meaning => 
          notation.semantic.meanings.includes(meaning)
        );
        if (!hasAnyMeaning) return false;
      }

      // Check complexity
      if (criteria.complexity) {
        const complexity = this.calculateComplexity(notation);
        if (complexity < criteria.complexity.min || complexity > criteria.complexity.max) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * Get pattern statistics for a collection
   */
  getCollectionStatistics(patterns: PatternLibraryItem[]): {
    totalPatterns: number;
    withNotation: number;
    symmetryGroups: Record<string, number>;
    regions: Record<string, number>;
    motifs: Record<string, number>;
    meanings: Record<string, number>;
    averageComplexity: number;
  } {
    
    const patternsWithNotation = patterns.filter(p => p.ukrainianNotation);
    const symmetryGroups: Record<string, number> = {};
    const regions: Record<string, number> = {};
    const motifs: Record<string, number> = {};
    const meanings: Record<string, number> = {};
    let totalComplexity = 0;

    for (const pattern of patternsWithNotation) {
      const notation = pattern.ukrainianNotation!;
      
      // Count symmetry groups
      const group = notation.crystallographic.symmetryGroup;
      symmetryGroups[group] = (symmetryGroups[group] || 0) + 1;
      
      // Count regions
      const region = notation.cultural.region;
      regions[region] = (regions[region] || 0) + 1;
      
      // Count motifs
      const motif = notation.semantic.primaryMotif;
      motifs[motif] = (motifs[motif] || 0) + 1;
      
      // Count meanings
      for (const meaning of notation.semantic.meanings) {
        meanings[meaning] = (meanings[meaning] || 0) + 1;
      }
      
      // Sum complexity
      totalComplexity += this.calculateComplexity(notation);
    }

    return {
      totalPatterns: patterns.length,
      withNotation: patternsWithNotation.length,
      symmetryGroups,
      regions,
      motifs,
      meanings,
      averageComplexity: patternsWithNotation.length > 0 ? totalComplexity / patternsWithNotation.length : 0
    };
  }

  /**
   * Export pattern with full notation to UEEF format
   */
  exportToUEEF(patternItem: PatternLibraryItem): any {
    if (!patternItem.ukrainianNotation) {
      throw new Error('Pattern must have Ukrainian notation to export to UEEF format');
    }

    const notation = patternItem.ukrainianNotation;
    
    return {
      metadata: {
        id: notation.notationId,
        version: '1.0.0',
        created: patternItem.createdAt.toISOString(),
        updated: new Date().toISOString(),
        originalId: patternItem.id,
        originalName: patternItem.name
      },
      notation: {
        crystallographic: notation.crystallographic,
        topological: notation.topological,
        graph: notation.graph,
        semantic: notation.semantic,
        cultural: notation.cultural
      },
      validation: {
        symmetryValid: this.validateSymmetry(notation),
        complexity: this.calculateComplexity(notation)
      },
      patternData: {
        matrix: patternItem.pattern,
        width: patternItem.width,
        height: patternItem.height,
        tags: patternItem.tags,
        alternativeNames: patternItem.alternativeNames || []
      }
    };
  }

  /**
   * Generate a human-readable summary of the notation
   */
  generateNotationSummary(patternItem: PatternLibraryItem): string {
    const notation = patternItem.ukrainianNotation;
    if (!notation) return 'No Ukrainian notation available';

    const parts = [
      `ID: ${notation.notationId}`,
      `Symmetry: ${notation.crystallographic.symmetryGroup}`,
      `Region: ${notation.cultural.region}`,
      `Motif: ${notation.semantic.primaryMotif}`,
      `Meanings: ${notation.semantic.meanings.join(', ')}`,
      `Complexity: ${this.calculateComplexity(notation).toFixed(2)}`
    ];

    return parts.join(' | ');
  }

  // ==================== Private Helper Methods ====================

  private convertToNotationFormat(ukrainianPattern: UkrainianEmbroideryPattern): PatternLibraryItem['ukrainianNotation'] {
    return {
      notationId: ukrainianPattern.id,
      crystallographic: ukrainianPattern.crystallographic,
      topological: ukrainianPattern.topological,
      graph: ukrainianPattern.graph,
      semantic: ukrainianPattern.semantic,
      cultural: ukrainianPattern.cultural
    };
  }

  private calculateComplexity(notation: PatternLibraryItem['ukrainianNotation']): number {
    if (!notation) return 0;
    
    const graphComplexity = notation.graph.edges / notation.graph.nodes;
    const topologicalComplexity = notation.topological.bettiNumbers.B1;
    const semanticComplexity = notation.semantic.meanings.length;
    
    return (graphComplexity + topologicalComplexity + semanticComplexity) / 3;
  }

  private validateSymmetry(notation: PatternLibraryItem['ukrainianNotation']): boolean {
    if (!notation) return false;
    
    const { symmetryGroup, unitCell } = notation.crystallographic;
    
    switch (symmetryGroup) {
      case 'p4mm':
      case 'p4gm':
      case 'p4':
        return Math.abs(unitCell.a - unitCell.b) < 0.01 && 
               Math.abs(unitCell.gamma - 90) < 1;
      case 'p6mm':
      case 'p6':
        return Math.abs(unitCell.a - unitCell.b) < 0.01 && 
               Math.abs(unitCell.gamma - 120) < 1;
      default:
        return true;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ==================== Export Singleton ====================

export const patternNotationService = new PatternNotationService();