/**
 * Ukrainian Embroidery Pattern Notation System
 * A hybrid mathematical-cultural classification framework
 */

// ==================== Core Types ====================

export type WallpaperGroup = 
  'p1' | 'p2' | 'pm' | 'pg' | 'cm' | 
  'p2mm' | 'p2mg' | 'p2gg' | 'c2mm' |
  'p4' | 'p4mm' | 'p4gm' |
  'p3' | 'p3m1' | 'p31m' |
  'p6' | 'p6mm';

export type UkrainianRegion = 
  'Poltava' | 'Hutsul' | 'Kyiv' | 'Chernihiv' | 'Volyn' | 
  'Podillia' | 'Bukovyna' | 'Zakarpattia' | 'Slobozhanshchyna';

export interface PatternID {
  country: 'UA';           // Ukraine
  region: string;          // POL=Poltava, HUT=Hutsul, KYV=Kyiv, etc.
  sequence: number;        // 001, 002, 003...
  symmetryGroup: string;   // p4mm, p2mm, pm, etc.
}

export interface TimePeriod {
  century: number;         // 19 for 19th century
  period: 'early' | 'mid' | 'late';
  year?: number;           // If known exactly
}

export interface MasterInfo {
  known: boolean;
  name?: string;
  school?: string;         // Regional style/school
  lineage?: string;        // Master-apprentice chain
}

// ==================== Crystallographic Data ====================

export interface CrystallographicData {
  // Wallpaper group (17 plane symmetry groups)
  symmetryGroup: WallpaperGroup;
  
  // Unit cell parameters
  unitCell: {
    a: number;           // Length of first basis vector (mm)
    b: number;           // Length of second basis vector (mm)
    gamma: number;       // Angle between basis vectors (degrees)
  };
  
  // Symmetry elements
  symmetryElements: {
    rotations: number[];      // [90, 180, 270] for 4-fold
    reflections: boolean;     // Has mirror lines
    glideReflections: boolean; // Has glide-reflection axes
    translations: boolean;    // Always true for patterns
  };
}

// ==================== Topological Data ====================

export interface TopologicalData {
  // Betti numbers - topological invariants
  bettiNumbers: {
    B0: number;  // Connected components (usually 1 for continuous patterns)
    B1: number;  // 1D holes/loops in the pattern
    B2: number;  // 2D voids (usually 0 for 2D patterns)
  };
  
  // Euler characteristic: χ = B₀ - B₁ + B₂
  eulerCharacteristic: number;
  
  // Genus (topological "doughnut holes")
  genus: number;
}

// ==================== Graph Data ====================

export interface MotifCentrality {
  motifId: string;
  betweennessCentrality: number;  // How "central" this motif is
  degreeCentrality: number;       // How connected it is
  eigenvectorCentrality: number;  // Influence measure
}

export interface GraphData {
  // Pattern as mathematical graph
  nodes: number;           // Number of motif elements
  edges: number;           // Connections between elements
  
  // Graph properties
  properties: {
    density: number;       // edges / (nodes * (nodes-1) / 2)
    clustering: number;    // Local clustering coefficient
    centrality: MotifCentrality[];
  };
}

// ==================== Semantic Data ====================

export interface SemanticData {
  // Cultural meaning and symbolism
  primaryMotif: string;    // "Tree_of_Life", "Koliadnyk", "Kalyna"
  meanings: string[];      // ["Fertility", "Protection", "Prosperity"]
  
  // Symbolic relationships
  relationships: {
    implies: string[];     // What this pattern represents
    combines: string[];    // Other patterns it's combined with
    evolves: string[];     // Historical variations
  };
}

// ==================== Cultural Data ====================

export interface CulturalData {
  region: UkrainianRegion;
  period: TimePeriod;
  master: MasterInfo;
  
  // Cultural context
  context: {
    occasion: string[];    // ["Wedding", "Easter", "Harvest"]
    garment: string[];     // ["Vyshyvanka", "Rushnyk", "Kerchief"]
    social: string[];      // ["Festive", "Ceremonial", "Daily"]
  };
  
  // Authenticity markers
  authenticity: {
    verified: boolean;
    source: string;        // Museum, collection, etc.
    documentation: string[]; // References, photos, etc.
  };
}

// ==================== Main Pattern Data ====================

export interface PatternData {
  sequence: number;
  crystallographic: CrystallographicData;
  topological: TopologicalData;
  graph: GraphData;
  semantic: SemanticData;
  cultural: CulturalData;
}

// ==================== Exchange Format ====================

export interface UkrainianEmbroideryExchangeFormat {
  metadata: {
    id: string;
    version: string;
    created: string;
    updated: string;
  };
  notation: {
    crystallographic: CrystallographicData;
    topological: TopologicalData;
    graph: GraphData;
    semantic: SemanticData;
    cultural: CulturalData;
  };
  validation: {
    symmetryValid: boolean;
    complexity: number;
  };
}

// ==================== Main Pattern Class ====================

export class UkrainianEmbroideryPattern {
  id: string;
  crystallographic: CrystallographicData;
  topological: TopologicalData;
  graph: GraphData;
  semantic: SemanticData;
  cultural: CulturalData;
  
  // Metadata
  created: Date;
  updated: Date;
  version: string;

  constructor(data: PatternData) {
    this.id = this.generateID(data);
    this.crystallographic = data.crystallographic;
    this.topological = data.topological;
    this.graph = data.graph;
    this.semantic = data.semantic;
    this.cultural = data.cultural;
    this.created = new Date();
    this.updated = new Date();
    this.version = '1.0.0';
  }

  private generateID(data: PatternData): string {
    const regionCode = this.getRegionCode(data.cultural.region);
    const sequence = data.sequence.toString().padStart(3, '0');
    return `UA-${regionCode}-${sequence}-${data.crystallographic.symmetryGroup}`;
  }

  private getRegionCode(region: UkrainianRegion): string {
    const codes: Record<UkrainianRegion, string> = {
      'Poltava': 'POL',
      'Hutsul': 'HUT',
      'Kyiv': 'KYV',
      'Chernihiv': 'CHE',
      'Volyn': 'VOL',
      'Podillia': 'POD',
      'Bukovyna': 'BUK',
      'Zakarpattia': 'ZAK',
      'Slobozhanshchyna': 'SLO'
    };
    return codes[region];
  }

  // Validation methods
  validateSymmetry(): boolean {
    const { symmetryGroup, unitCell } = this.crystallographic;
    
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

  calculateComplexity(): number {
    const graphComplexity = this.graph.edges / this.graph.nodes;
    const topologicalComplexity = this.topological.bettiNumbers.B1;
    const semanticComplexity = this.semantic.meanings.length;
    
    return (graphComplexity + topologicalComplexity + semanticComplexity) / 3;
  }

  toJSON(): string {
    return JSON.stringify(this, null, 2);
  }

  toUEEF(): UkrainianEmbroideryExchangeFormat {
    return {
      metadata: {
        id: this.id,
        version: this.version,
        created: this.created.toISOString(),
        updated: this.updated.toISOString()
      },
      notation: {
        crystallographic: this.crystallographic,
        topological: this.topological,
        graph: this.graph,
        semantic: this.semantic,
        cultural: this.cultural
      },
      validation: {
        symmetryValid: this.validateSymmetry(),
        complexity: this.calculateComplexity()
      }
    };
  }
}

// ==================== Pattern Database Class ====================

export class PatternDatabase {
  private patterns: Map<string, UkrainianEmbroideryPattern>;

  constructor() {
    this.patterns = new Map();
  }

  add(pattern: UkrainianEmbroideryPattern): void {
    this.patterns.set(pattern.id, pattern);
  }

  get(id: string): UkrainianEmbroideryPattern | undefined {
    return this.patterns.get(id);
  }

  getAll(): UkrainianEmbroideryPattern[] {
    return Array.from(this.patterns.values());
  }

  // Search by crystallographic properties
  findBySymmetryGroup(group: WallpaperGroup): UkrainianEmbroideryPattern[] {
    return Array.from(this.patterns.values())
      .filter(p => p.crystallographic.symmetryGroup === group);
  }

  // Search by cultural properties
  findByRegion(region: UkrainianRegion): UkrainianEmbroideryPattern[] {
    return Array.from(this.patterns.values())
      .filter(p => p.cultural.region === region);
  }

  // Search by semantic meaning
  findByMeaning(meaning: string): UkrainianEmbroideryPattern[] {
    return Array.from(this.patterns.values())
      .filter(p => p.semantic.meanings.includes(meaning));
  }

  // Complex similarity search
  findSimilar(pattern: UkrainianEmbroideryPattern, threshold: number = 0.8): UkrainianEmbroideryPattern[] {
    return Array.from(this.patterns.values())
      .filter(p => p.id !== pattern.id)
      .filter(p => this.calculateSimilarity(pattern, p) > threshold);
  }

  private calculateSimilarity(p1: UkrainianEmbroideryPattern, p2: UkrainianEmbroideryPattern): number {
    let score = 0;
    let weights = 0;

    // Crystallographic similarity (40% weight)
    if (p1.crystallographic.symmetryGroup === p2.crystallographic.symmetryGroup) {
      score += 0.4;
    }
    weights += 0.4;

    // Topological similarity (20% weight)
    const bettiSimilarity = 1 - Math.abs(p1.topological.bettiNumbers.B1 - p2.topological.bettiNumbers.B1) / 10;
    score += 0.2 * Math.max(0, bettiSimilarity);
    weights += 0.2;

    // Semantic similarity (25% weight)
    const commonMeanings = p1.semantic.meanings.filter(m => p2.semantic.meanings.includes(m));
    const semanticSimilarity = commonMeanings.length / Math.max(p1.semantic.meanings.length, p2.semantic.meanings.length);
    score += 0.25 * semanticSimilarity;
    weights += 0.25;

    // Cultural similarity (15% weight)
    if (p1.cultural.region === p2.cultural.region) {
      score += 0.15;
    }
    weights += 0.15;

    return score / weights;
  }
}

// ==================== Utility Functions ====================

export const WALLPAPER_GROUP_DESCRIPTIONS: Record<WallpaperGroup, string> = {
  'p1': 'No symmetry (only translation)',
  'p2': '180° rotation only',
  'pm': 'Mirror reflection only',
  'pg': 'Glide reflection only',
  'cm': 'Mirror and glide reflection',
  'p2mm': '180° rotation and perpendicular mirrors',
  'p2mg': '180° rotation, mirror, and glide reflection',
  'p2gg': '180° rotation and perpendicular glide reflections',
  'c2mm': 'Centered lattice with mirrors',
  'p4': '90° rotation (4-fold)',
  'p4mm': '90° rotation with mirrors',
  'p4gm': '90° rotation with glide-mirrors',
  'p3': '120° rotation (3-fold)',
  'p3m1': '120° rotation with mirrors',
  'p31m': '120° rotation with alternate mirrors',
  'p6': '60° rotation (6-fold)',
  'p6mm': '60° rotation with mirrors'
};

export const REGION_CODES: Record<UkrainianRegion, string> = {
  'Poltava': 'POL',
  'Hutsul': 'HUT',
  'Kyiv': 'KYV',
  'Chernihiv': 'CHE',
  'Volyn': 'VOL',
  'Podillia': 'POD',
  'Bukovyna': 'BUK',
  'Zakarpattia': 'ZAK',
  'Slobozhanshchyna': 'SLO'
};

export const TRADITIONAL_MOTIFS = [
  'Tree_of_Life', 'Kalyna', 'Oak_leaves', 'Wheat_ears', 'Roses',
  'Koliadnyk', 'Bereginya', 'Cross', 'Diamond', 'Star',
  'Bird', 'Horse', 'Sun', 'Moon', 'Water_waves'
];

export const CULTURAL_MEANINGS = [
  'Fertility', 'Protection', 'Prosperity', 'Family_Continuity',
  'Harvest', 'Love', 'Marriage', 'Health', 'Wisdom', 'Strength',
  'Connection_to_Ancestors', 'Spiritual_Growth', 'Harmony'
];