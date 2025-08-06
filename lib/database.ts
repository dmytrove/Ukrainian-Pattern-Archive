"use client"

import type { PageInfo, DetectedGroup, PatternLibraryItem, BookInfo } from "@/types"

// Database structure
interface DatabaseSchema {
  pages: (PageInfo & { 
    imageUrl?: string // Store image URL for serialization
  })[]
  patterns: (PatternLibraryItem & { 
    sourcePageId: string
    sourceGroupId: number
    scanTimestamp: string
    patternHash: string
    isEditable: boolean
    alternativeNames?: string[]
    aiGenerated?: boolean
  })[]
  books: BookInfo[]
  metadata: {
    lastUpdated: string
    version: string
  }
}

const DB_KEY = 'vyshivanka_database'
const DB_VERSION = '1.0.0'

// Generate SHA-256 hash for pattern uniqueness
function generatePatternHash(pattern: string[][]): string {
  const patternString = pattern.map(row => row.join('')).join('')
  
  // Simple hash function for pattern uniqueness (client-side)
  let hash = 0
  for (let i = 0; i < patternString.length; i++) {
    const char = patternString.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash // Convert to 32-bit integer
  }
  
  // Convert to hex and pad with pattern dimensions for better uniqueness
  const hashHex = Math.abs(hash).toString(16).padStart(8, '0')
  const width = pattern[0]?.length || 0
  const height = pattern.length
  
  return `${hashHex}_${width}x${height}`
}

class VyshivankaDatabase {
  private data: DatabaseSchema

  constructor() {
    this.data = this.loadFromStorage()
  }

  private loadFromStorage(): DatabaseSchema {
    if (typeof window === 'undefined') {
      return this.getDefaultSchema()
    }

    try {
      const stored = localStorage.getItem(DB_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        // Convert date strings back to Date objects
        parsed.pages = parsed.pages?.map((page: any) => ({
          ...page,
          scanTimestamp: page.scanTimestamp ? new Date(page.scanTimestamp) : undefined,
          lastModified: page.lastModified ? new Date(page.lastModified) : new Date()
        })) || []
        
        parsed.patterns = parsed.patterns?.map((pattern: any) => ({
          ...pattern,
          createdAt: new Date(pattern.createdAt),
          scanTimestamp: pattern.scanTimestamp,
          patternHash: pattern.patternHash || generatePatternHash(pattern.pattern),
          isEditable: pattern.isEditable !== undefined ? pattern.isEditable : true,
          alternativeNames: pattern.alternativeNames || [],
          aiGenerated: pattern.aiGenerated || false
        })) || []

        parsed.books = parsed.books?.map((book: any) => ({
          ...book,
          createdAt: new Date(book.createdAt),
          lastModified: new Date(book.lastModified)
        })) || []

        return {
          ...this.getDefaultSchema(),
          ...parsed
        }
      }
    } catch (error) {
      console.error('Failed to load database from storage:', error)
    }

    return this.getDefaultSchema()
  }

  private getDefaultSchema(): DatabaseSchema {
    return {
      pages: [],
      patterns: [],
      books: [],
      metadata: {
        lastUpdated: new Date().toISOString(),
        version: DB_VERSION
      }
    }
  }

  private saveToStorage(): void {
    if (typeof window === 'undefined') return

    try {
      this.data.metadata.lastUpdated = new Date().toISOString()
      localStorage.setItem(DB_KEY, JSON.stringify(this.data))
    } catch (error) {
      console.error('Failed to save database to storage:', error)
    }
  }

  // Pages methods
  getPages(): PageInfo[] {
    return this.data.pages.map(page => ({
      ...page,
      scanTimestamp: page.scanTimestamp ? new Date(page.scanTimestamp) : undefined,
      lastModified: page.lastModified ? new Date(page.lastModified) : new Date(),
      // Don't try to reconstruct image here - let the component handle it
      image: undefined,
      // Ensure URL is available for image reconstruction
      url: (page as any).imageUrl || page.url
    }))
  }

  savePage(page: PageInfo): void {
    const existingIndex = this.data.pages.findIndex(p => p.id === page.id)
    const pageWithTimestamp = {
      ...page,
      // Store image URL instead of HTMLImageElement for serialization
      image: undefined,
      imageUrl: page.image?.src || page.url, // Preserve image source URL
      lastModified: new Date(),
      scanTimestamp: page.matrix && page.matrix.length > 0 ? 
        (page.scanTimestamp || new Date()) : 
        page.scanTimestamp
    }

    if (existingIndex >= 0) {
      this.data.pages[existingIndex] = pageWithTimestamp
    } else {
      this.data.pages.push(pageWithTimestamp)
    }
    
    this.saveToStorage()
  }

  savePages(pages: PageInfo[]): void {
    pages.forEach(page => {
      this.savePage(page)
    })
  }

  deletePage(pageId: string): void {
    this.data.pages = this.data.pages.filter(p => p.id !== pageId)
    // Also remove patterns from this page
    this.data.patterns = this.data.patterns.filter(p => p.sourcePageId !== pageId)
    this.saveToStorage()
  }

  getPage(pageId: string): PageInfo | undefined {
    const page = this.data.pages.find(p => p.id === pageId)
    if (!page) return undefined
    
    return {
      ...page,
      scanTimestamp: page.scanTimestamp ? new Date(page.scanTimestamp) : undefined,
      lastModified: page.lastModified ? new Date(page.lastModified) : new Date(),
      // Don't try to reconstruct image here - let the component handle it
      image: undefined
    }
  }

  markPageAsScanned(pageId: string, matrix: string[][], detectedGroups: DetectedGroup[]): void {
    const page = this.data.pages.find(p => p.id === pageId)
    if (page) {
      page.matrix = matrix
      page.scanTimestamp = new Date()
      page.lastModified = new Date()
      page.isScanned = true
      page.detectedGroupsCount = detectedGroups.length
      this.saveToStorage()
    }
  }

  // Patterns methods
  getPatterns(): (PatternLibraryItem & {
    sourcePageId: string
    sourceGroupId: number
    scanTimestamp: string
    patternHash: string
    isEditable: boolean
  })[] {
    return this.data.patterns.map(pattern => ({
      ...pattern,
      createdAt: new Date(pattern.createdAt)
    }))
  }

  savePattern(
    pattern: string[][], 
    name: string, 
    sourcePageId: string, 
    sourceGroupId: number,
    tags: string[] = []
  ): { success: boolean; isDuplicate: boolean; patternId?: string } {
    const patternHash = generatePatternHash(pattern)
    
    // Check for existing pattern with same hash
    const existingPattern = this.data.patterns.find(p => p.patternHash === patternHash)
    if (existingPattern) {
      return { 
        success: false, 
        isDuplicate: true, 
        patternId: existingPattern.id 
      }
    }

    const newPattern = {
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      name,
      pattern: pattern.map(row => [...row]),
      width: pattern[0]?.length || 0,
      height: pattern.length,
      tags,
      createdAt: new Date(),
      sourcePageId,
      sourceGroupId,
      scanTimestamp: new Date().toISOString(),
      patternHash,
      isEditable: true
    }

    this.data.patterns.push(newPattern)
    this.saveToStorage()
    
    return { 
      success: true, 
      isDuplicate: false, 
      patternId: newPattern.id 
    }
  }

  updatePatternName(patternId: string, newName: string): boolean {
    const pattern = this.data.patterns.find(p => p.id === patternId)
    if (pattern && pattern.isEditable) {
      pattern.name = newName
      this.saveToStorage()
      return true
    }
    return false
  }

  updatePatternMetadata(patternId: string, metadata: Partial<PatternLibraryItem>): boolean {
    const pattern = this.data.patterns.find(p => p.id === patternId)
    if (pattern && pattern.isEditable) {
      // Update allowed metadata fields
      if (metadata.alternativeNames !== undefined) {
        pattern.alternativeNames = metadata.alternativeNames
      }
      if (metadata.aiGenerated !== undefined) {
        pattern.aiGenerated = metadata.aiGenerated
      }
      if (metadata.tags !== undefined) {
        pattern.tags = metadata.tags
      }
      if (metadata.ukrainianNotation !== undefined) {
        pattern.ukrainianNotation = metadata.ukrainianNotation
      }
      this.saveToStorage()
      return true
    }
    return false
  }

  checkPatternUniqueness(pattern: string[][]): { isUnique: boolean; existingId?: string } {
    const patternHash = generatePatternHash(pattern)
    const existing = this.data.patterns.find(p => p.patternHash === patternHash)
    
    return {
      isUnique: !existing,
      existingId: existing?.id
    }
  }

  deletePattern(patternId: string): void {
    this.data.patterns = this.data.patterns.filter(p => p.id !== patternId)
    this.saveToStorage()
  }

  getPatternsFromPage(pageId: string): (PatternLibraryItem & {
    sourcePageId: string
    sourceGroupId: number
    scanTimestamp: string
    patternHash: string
    isEditable: boolean
  })[] {
    return this.data.patterns
      .filter(p => p.sourcePageId === pageId)
      .map(pattern => ({
        ...pattern,
        createdAt: new Date(pattern.createdAt)
      }))
  }

  getPatternSourceInfo(patternId: string): { pageId: string; groupId: number; scanTimestamp: string } | null {
    const pattern = this.data.patterns.find(p => p.id === patternId)
    if (!pattern) return null
    
    return {
      pageId: pattern.sourcePageId,
      groupId: pattern.sourceGroupId,
      scanTimestamp: pattern.scanTimestamp
    }
  }

  // Database management
  exportDatabase(): string {
    return JSON.stringify(this.data, null, 2)
  }

  importDatabase(jsonData: string): boolean {
    try {
      const imported = JSON.parse(jsonData)
      // Validate basic structure
      if (!imported.pages || !imported.patterns || !imported.metadata) {
        throw new Error('Invalid database structure')
      }
      
      this.data = {
        ...imported,
        metadata: {
          ...imported.metadata,
          lastUpdated: new Date().toISOString()
        }
      }
      
      this.saveToStorage()
      return true
    } catch (error) {
      console.error('Failed to import database:', error)
      return false
    }
  }

  clearDatabase(): void {
    this.data = this.getDefaultSchema()
    this.saveToStorage()
  }

  // Book management methods
  getBooks(): BookInfo[] {
    return this.data.books.map(book => ({
      ...book,
      createdAt: new Date(book.createdAt),
      lastModified: new Date(book.lastModified)
    }))
  }

  getBook(bookId: string): BookInfo | null {
    const book = this.data.books.find(b => b.id === bookId)
    if (!book) return null
    
    return {
      ...book,
      createdAt: new Date(book.createdAt),
      lastModified: new Date(book.lastModified)
    }
  }

  saveBook(bookData: Omit<BookInfo, 'id' | 'createdAt' | 'lastModified'>): BookInfo {
    const now = new Date()
    const newBook: BookInfo = {
      ...bookData,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      createdAt: now,
      lastModified: now
    }

    this.data.books.push(newBook)
    this.saveToStorage()
    return newBook
  }

  updateBook(bookId: string, updates: Partial<Omit<BookInfo, 'id' | 'createdAt' | 'lastModified'>>): boolean {
    const bookIndex = this.data.books.findIndex(b => b.id === bookId)
    if (bookIndex === -1) return false

    this.data.books[bookIndex] = {
      ...this.data.books[bookIndex],
      ...updates,
      lastModified: new Date()
    }

    this.saveToStorage()
    return true
  }

  deleteBook(bookId: string): void {
    // Remove book
    this.data.books = this.data.books.filter(b => b.id !== bookId)
    
    // Remove book references from pages
    this.data.pages = this.data.pages.map(page => ({
      ...page,
      bookId: page.bookId === bookId ? undefined : page.bookId
    }))
    
    this.saveToStorage()
  }

  getPagesForBook(bookId: string): (PageInfo & { imageUrl?: string })[] {
    return this.data.pages
      .filter(p => p.bookId === bookId)
      .map(page => ({
        ...page,
        scanTimestamp: page.scanTimestamp ? new Date(page.scanTimestamp) : undefined,
        lastModified: page.lastModified ? new Date(page.lastModified) : new Date()
      }))
  }

  getStats() {
    const scannedPages = this.data.pages.filter(p => p.isScanned).length
    const totalPatterns = this.data.patterns.length
    const pagesWithPatterns = new Set(this.data.patterns.map(p => p.sourcePageId)).size

    return {
      totalPages: this.data.pages.length,
      scannedPages,
      unscannedPages: this.data.pages.length - scannedPages,
      totalPatterns,
      pagesWithPatterns,
      lastUpdated: this.data.metadata.lastUpdated,
      version: this.data.metadata.version
    }
  }
}

// Singleton instance
let dbInstance: VyshivankaDatabase | null = null

export function getDatabase(): VyshivankaDatabase {
  if (!dbInstance) {
    dbInstance = new VyshivankaDatabase()
  }
  return dbInstance
}

export type { DatabaseSchema }