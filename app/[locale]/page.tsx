"use client"

import type React from "react"
import { useState, useRef, useCallback, useEffect } from "react"
import { useTranslations } from "next-intl"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Download, FileImage, ScanLine, MapPin, Palette, Library, Settings, Info, Network, Book } from "lucide-react"
import { LanguageSelector } from "@/components/language-selector"
import { GridSettings } from "@/components/grid-settings"
import { PatternDetectionSettings } from "@/components/pattern-detection-settings"
import { ColorPaletteSelector } from "@/components/color-palette-selector"
import { MatrixPreview } from "@/components/matrix-preview"
import { PatternEditorDialog } from "@/components/pattern-editor-dialog"
import { usePatternDetection } from "@/hooks/use-pattern-detection"
import { usePatternWorker } from "@/hooks/use-pattern-worker"
import { usePerformanceMonitor, useAsyncPerformance, useRenderPerformance } from "@/hooks/use-performance"
import { ErrorBoundary, PatternProcessingErrorFallback } from "@/components/error-boundary"
import { ProcessingIndicator, MatrixPreviewSkeleton, PatternGridSkeleton } from "@/components/loading-states"
import { VirtualizedMatrix } from "@/components/virtualized-matrix"
import { OptimizedMatrixRenderer } from "@/components/optimized-matrix-renderer"
import type { ColorPalette, DetectedGroup, PatternLibraryItem, PageInfo, PatternRegion, BookInfo } from "@/types"
import { MultipageManager } from "@/components/multipage-manager"
import { PatternRegionsEditorEnhanced as PatternRegionsEditor } from "@/components/pattern-regions-editor-enhanced"
import { PatternEditorEnhanced } from "@/components/pattern-editor-enhanced"
import { PatternLibraryEnhanced } from "@/components/pattern-library-enhanced"
import { SettingsTab } from "@/components/settings-tab"
import { KnowledgeGraph } from "@/components/knowledge-graph"
import { AboutTab } from "@/components/about-tab"
import { SourcesTab } from "@/components/sources-tab"
import { getDatabase } from "@/lib/database"

const defaultPalettes: ColorPalette[] = [
  {
    name: "Basic",
    colors: [
      { name: "White", hex: "#FFFFFF", symbol: "W" },
      { name: "Black", hex: "#000000", symbol: "B" },
      { name: "Red", hex: "#FF0000", symbol: "R" },
      { name: "Blue", hex: "#0000FF", symbol: "U" },
    ],
  },
  {
    name: "Knitting",
    colors: [
      { name: "White", hex: "#FFFFFF", symbol: "W" },
      { name: "Black", hex: "#000000", symbol: "B" },
      { name: "Red", hex: "#DC2626", symbol: "R" },
      { name: "Blue", hex: "#2563EB", symbol: "U" },
      { name: "Green", hex: "#16A34A", symbol: "G" },
      { name: "Yellow", hex: "#EAB308", symbol: "Y" },
    ],
  },
]

export default function ImageToMatrixConverter() {
  const t = useTranslations('tabs')
  const [gridSize, setGridSize] = useState({ width: 100, height: 130 })
  const [selectedPalette, setSelectedPalette] = useState<ColorPalette>(defaultPalettes[0])
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingStage, setProcessingStage] = useState<"uploading" | "processing" | "detecting" | "complete">("complete")
  const [processingProgress, setProcessingProgress] = useState(0)
  const [showGridLines, setShowGridLines] = useState(false)
  const [patternThreshold, setPatternThreshold] = useState(0.8)
  const [useWorker, setUseWorker] = useState(true)
  const [activeTab, setActiveTab] = useState("pages")
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const [pages, setPages] = useState<PageInfo[]>([])
  const [currentPageId, setCurrentPageId] = useState<string>("")
  const [detectedGroups, setDetectedGroups] = useState<DetectedGroup[]>([])
  const [patternLibrary, setPatternLibrary] = useState<PatternLibraryItem[]>([])
  const [editingPattern, setEditingPattern] = useState<{ groupId: number; pattern: string[][] } | null>(null)
  const [books, setBooks] = useState<BookInfo[]>([])

  // Load image when page is selected
  const handleCurrentPageChange = useCallback((pageId: string) => {
    setCurrentPageId(pageId)
    
    if (pageId) {
      const page = pages.find(p => p.id === pageId)
      if (page && page.url && !page.image) {
        console.log('Loading image for page:', page.name, 'URL:', page.url)
        // Load the image if not already loaded
        const img = new Image()
        img.onload = () => {
          console.log('Image loaded successfully for page:', page.name)
          setPages(prevPages => 
            prevPages.map(p => 
              p.id === pageId 
                ? { ...p, image: img, dimensions: { width: img.width, height: img.height } }
                : p
            )
          )
        }
        img.onerror = (error) => {
          console.error('Failed to load image for page:', page.name, error)
        }
        img.src = page.url!
      } else if (page && page.image) {
        console.log('Image already loaded for page:', page.name)
      }
    }
  }, [pages])

  const [selectedColor, setSelectedColor] = useState("W")
  const [patternDimensions, setPatternDimensions] = useState({ width: 5, height: 10 })
  const [previewRepetitions, setPreviewRepetitions] = useState({ horizontal: 3, vertical: 2 })

  const { findClosestColor, detectGroups: detectGroupsMain, detectGroupsFromRegions: detectGroupsFromRegionsMain, extractGroupMatrix, findMinimalPattern: findMinimalPatternMain } = usePatternDetection()
  const { detectGroups: detectGroupsWorker, isWorkerAvailable, processMatrix: processMatrixWorker } = usePatternWorker()
  const { startOperation } = usePerformanceMonitor()
  const { measureAsync } = useAsyncPerformance()
  
  useRenderPerformance('ImageToMatrixConverter')

  // Load pages from database and API on mount
  useEffect(() => {
    const loadData = async () => {
      const db = getDatabase()
      
      // Load pages from database first
      const storedPages = db.getPages()
      if (storedPages.length > 0) {
        // Load images for pages that have URLs but no image objects
        const pagesWithImages = await Promise.all(
          storedPages.map(async (page) => {
            if (page.url && !page.image) {
              try {
                const img = new Image()
                await new Promise<void>((resolve, reject) => {
                  img.onload = () => resolve()
                  img.onerror = () => reject(new Error(`Failed to load image: ${page.url!}`))
                  img.src = page.url!
                })
                return { 
                  ...page, 
                  image: img, 
                  dimensions: { width: img.width, height: img.height } 
                }
              } catch (error) {
                console.warn(`Could not load image for page ${page.name}:`, error)
                return page
              }
            }
            return page
          })
        )
        
        setPages(pagesWithImages)
        if (!currentPageId && pagesWithImages.length > 0) {
          setCurrentPageId(pagesWithImages[0].id)
        }
      }
      
      // Load pattern library from database
      const storedPatterns = db.getPatterns()
      setPatternLibrary(storedPatterns.map(p => ({
        id: p.id,
        name: p.name,
        pattern: p.pattern,
        width: p.width,
        height: p.height,
        tags: p.tags,
        createdAt: p.createdAt,
        alternativeNames: p.alternativeNames || [],
        aiGenerated: p.aiGenerated || false,
        ukrainianNotation: p.ukrainianNotation
      })))

      // Load books from database
      const storedBooks = db.getBooks()
      setBooks(storedBooks)
      
      // Add archive.org books if they don't exist
      await addArchiveBooks()

      // Also try to load from API (for new images)
      try {
        const response = await fetch('/api/pages')
        if (response.ok) {
          const data = await response.json()
          if (data.pages && data.pages.length > 0) {
            // Merge API pages with stored pages (avoid duplicates)
            const existingUrls = new Set(storedPages.map(p => p.url).filter(Boolean))
            const newPages = data.pages.filter((p: PageInfo) => !existingUrls.has(p.url))
            
            if (newPages.length > 0) {
              const allPages = [...storedPages, ...newPages]
              setPages(allPages)
              db.savePages(newPages)
            }
          }
        }
      } catch (error) {
        console.error('Error loading pages from API:', error)
      }
    }

    loadData()
  }, [])

  // Save page changes to database
  const savePageToDatabase = (page: PageInfo) => {
    const db = getDatabase()
    db.savePage(page)
  }

  // Save pages to database
  const savePagesToDatabase = (pages: PageInfo[]) => {
    const db = getDatabase()
    db.savePages(pages)
  }

  const currentPage = pages.find((p) => p.id === currentPageId)
  const image = currentPage?.image || null
  const matrix = currentPage?.matrix || []
  const regions = currentPage?.regions || []

  const setImage = (img: HTMLImageElement) => {
    setPages((prev) => {
      const updated = prev.map((p) => (p.id === currentPageId ? { ...p, image: img } : p))
      // Save to database
      const updatedPage = updated.find(p => p.id === currentPageId)
      if (updatedPage) {
        savePageToDatabase(updatedPage)
      }
      return updated
    })
  }

  const handleImageUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const img = new Image()
    img.onload = () => {
      setImage(img)
      drawImageOnCanvas(img)
    }
    img.src = URL.createObjectURL(file)
  }, [])

  const handleMultipleImageUpload = useCallback(
    (files: FileList) => {
      Array.from(files).forEach((file) => {
        if (!file.type.startsWith("image/")) return

        const img = new Image()
        img.onload = () => {
          // Parse height from filename
          const heightMatch = file.name.match(/Height_(\d+)(?:-(\d+))?/i)
          const detectedHeight = heightMatch
            ? {
                min: Number.parseInt(heightMatch[1]),
                max: heightMatch[2] ? Number.parseInt(heightMatch[2]) : Number.parseInt(heightMatch[1]),
              }
            : undefined

          const newPage: PageInfo = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            name: file.name.replace(/\.[^/.]+$/, ""),
            filename: file.name,
            image: img,
            matrix: [],
            regions: [],
            detectedHeight,
          }

          setPages((prev) => {
            const updated = [...prev, newPage]
            // Select first page if none selected
            if (!currentPageId && updated.length === 1) {
              setCurrentPageId(newPage.id)
            }
            return updated
          })
        }
        img.src = URL.createObjectURL(file)
      })
    },
    [currentPageId],
  )

  const drawImageOnCanvas = (img: HTMLImageElement) => {
    const canvas = canvasRef.current
    if (!canvas) {
      console.error('Canvas ref not available')
      return
    }

    const ctx = canvas.getContext("2d")
    if (!ctx) {
      console.error('Canvas context not available')
      return
    }

    if (!(img instanceof HTMLImageElement)) {
      console.error('Invalid image type provided to drawImageOnCanvas:', typeof img)
      return
    }

    if (!img.complete || img.naturalWidth === 0) {
      console.error('Image not properly loaded:', img.src)
      return
    }

    canvas.width = 800
    canvas.height = (img.height / img.width) * 800

    try {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    } catch (error) {
      console.error('Error drawing image on canvas:', error)
      throw error
    }
  }

  const processImage = async () => {
    if (!currentPage?.image || !canvasRef.current) {
      console.error('Current page or image not available', { 
        hasCurrentPage: !!currentPage, 
        hasImage: !!currentPage?.image, 
        hasCanvas: !!canvasRef.current 
      });
      return
    }
    
    // Check if image is a valid HTMLImageElement
    if (!(currentPage.image instanceof HTMLImageElement)) {
      console.error('Image is not a valid HTMLImageElement', { 
        imageType: typeof currentPage.image,
        imageConstructor: currentPage.image ? currentPage.image.constructor?.name : 'undefined' 
      });
      return
    }

    // Wait for image to load if it's not complete yet
    if (!currentPage.image.complete) {
      console.log('Image not complete, waiting for load...');
      await new Promise<void>((resolve, reject) => {
        const img = currentPage.image as HTMLImageElement;
        const timeout = setTimeout(() => {
          reject(new Error('Image load timeout'));
        }, 5000); // 5 second timeout

        if (img.complete) {
          clearTimeout(timeout);
          resolve();
        } else {
          img.onload = () => {
            clearTimeout(timeout);
            resolve();
          };
          img.onerror = () => {
            clearTimeout(timeout);
            reject(new Error('Image failed to load'));
          };
        }
      }).catch(error => {
        console.error('Failed to wait for image load:', error);
        throw error;
      });
    }

    try {
      setIsProcessing(true)
      setProcessingStage("processing")
      setProcessingProgress(0)
      
      const operation = startOperation('processImage')
      
      const newMatrix = await measureAsync('matrix-generation', async () => {
        const canvas = canvasRef.current!
        const ctx = canvas.getContext("2d")!
        
        // Image is already validated, safe to draw
        drawImageOnCanvas(currentPage.image as HTMLImageElement)
        setProcessingProgress(25)
        
        // Try using Web Worker for matrix processing if available
        if (useWorker && isWorkerAvailable()) {
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
          return await processMatrixWorker(imageData, gridSize, selectedPalette)
        } else {
          // Fallback to main thread processing
          return await generateMatrixMainThread(ctx, canvas)
        }
      })
      
      setProcessingProgress(50)
      setProcessingStage("detecting")
      
      // Update current page matrix
      setPages((prev) => prev.map((p) => (p.id === currentPageId ? { ...p, matrix: newMatrix } : p)))
      setProcessingProgress(75)
      
      // Detect groups
      const groups = await measureAsync('pattern-detection', async () => {
        if (regions.length > 0) {
          return detectGroupsFromRegionsMain(newMatrix, regions, patternThreshold)
        } else if (useWorker && isWorkerAvailable()) {
          return await detectGroupsWorker(newMatrix, patternThreshold)
        } else {
          return detectGroupsMain(newMatrix, patternThreshold)
        }
      })
      
      setDetectedGroups(groups)
      setProcessingProgress(100)
      setProcessingStage("complete")
      operation.end()

      // Mark page as scanned in database
      const db = getDatabase()
      db.markPageAsScanned(currentPageId, newMatrix, groups)
      
    } catch (error) {
      console.error('Error processing image:', error)
      alert(`Failed to process image: ${error instanceof Error ? error.message : 'Unknown error'}`)
      setProcessingStage("complete")
    } finally {
      setIsProcessing(false)
    }
  }
  
  const generateMatrixMainThread = async (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    const cellWidth = canvas.width / gridSize.width
    const cellHeight = canvas.height / gridSize.height
    const newMatrix: string[][] = []
    
    for (let row = 0; row < gridSize.height; row++) {
      const matrixRow: string[] = []
      for (let col = 0; col < gridSize.width; col++) {
        const x = Math.floor(col * cellWidth + cellWidth / 2)
        const y = Math.floor(row * cellHeight + cellHeight / 2)
        
        const imageData = ctx.getImageData(x, y, 1, 1)
        const [r, g, b] = imageData.data
        
        const closestColor = findClosestColor([r, g, b], selectedPalette)
        matrixRow.push(closestColor.symbol)
      }
      newMatrix.push(matrixRow)
      
      // Yield control periodically to prevent blocking
      if (row % 10 === 0) {
        await new Promise(resolve => setTimeout(resolve, 0))
        setProcessingProgress(25 + (row / gridSize.height) * 25)
      }
    }
    
    return newMatrix
  }

  const updateGroupBounds = (
    groupId: number,
    bounds: { minRow: number; maxRow: number; minCol: number; maxCol: number },
  ) => {
    setDetectedGroups((groups) =>
      groups.map((group) => {
        if (group.id === groupId) {
          const updatedGroup = { ...group, customBounds: bounds }
          const groupMatrix = extractGroupMatrix(updatedGroup, matrix)
          const minimalPattern = findMinimalPatternMain(groupMatrix, patternThreshold)
          return { ...updatedGroup, minimalPattern: minimalPattern || undefined }
        }
        return group
      }),
    )
  }

  const toggleGroupEdit = (groupId: number) => {
    setDetectedGroups((groups) => groups.map((g) => (g.id === groupId ? { ...g, isEditing: !g.isEditing } : g)))
  }

  const startEditingPattern = (groupId: number, pattern: string[][]) => {
    setEditingPattern({ groupId, pattern: pattern.map((row) => [...row]) })
    setPatternDimensions({ width: pattern[0]?.length || 1, height: pattern.length })
    setSelectedColor(selectedPalette.colors[0].symbol)
  }

  const saveEditedPattern = () => {
    if (!editingPattern) return

    setDetectedGroups((groups) =>
      groups.map((group) => {
        if (group.id === editingPattern.groupId && group.minimalPattern) {
          return {
            ...group,
            minimalPattern: {
              ...group.minimalPattern,
              pattern: editingPattern.pattern,
            },
          }
        }
        return group
      }),
    )
    setEditingPattern(null)
  }

  const addToPatternLibrary = (pattern: string[][], name: string, tags: string[] = [], sourceGroupId?: number) => {
    const db = getDatabase()
    
    // Save pattern with source information
    const result = db.savePattern(
      pattern, 
      name, 
      currentPageId, 
      sourceGroupId || 0, 
      tags
    )
    
    if (!result.success && result.isDuplicate) {
      // Show duplicate pattern warning
      alert(`This pattern already exists in your library!`)
      return
    }
    
    // Update UI state
    const storedPatterns = db.getPatterns()
    setPatternLibrary(storedPatterns.map(p => ({
      id: p.id,
      name: p.name,
      pattern: p.pattern,
      width: p.width,
      height: p.height,
      tags: p.tags,
      createdAt: p.createdAt,
      alternativeNames: p.alternativeNames || [],
      aiGenerated: p.aiGenerated || false
    })))
  }

  const updatePatternName = (patternId: string, newName: string) => {
    const db = getDatabase()
    const success = db.updatePatternName(patternId, newName)
    
    if (success) {
      // Update UI state
      const storedPatterns = db.getPatterns()
      setPatternLibrary(storedPatterns.map(p => ({
        id: p.id,
        name: p.name,
        pattern: p.pattern,
        width: p.width,
        height: p.height,
        tags: p.tags,
        createdAt: p.createdAt,
        alternativeNames: p.alternativeNames || [],
        aiGenerated: p.aiGenerated || false,
        ukrainianNotation: p.ukrainianNotation
      })))
    }
    
    return success
  }

  const updatePatternMetadata = (patternId: string, metadata: Partial<PatternLibraryItem>) => {
    const db = getDatabase()
    const success = db.updatePatternMetadata(patternId, metadata)
    
    if (success) {
      // Update UI state
      const storedPatterns = db.getPatterns()
      setPatternLibrary(storedPatterns.map(p => ({
        id: p.id,
        name: p.name,
        pattern: p.pattern,
        width: p.width,
        height: p.height,
        tags: p.tags,
        createdAt: p.createdAt,
        alternativeNames: p.alternativeNames || [],
        aiGenerated: p.aiGenerated || false,
        ukrainianNotation: p.ukrainianNotation
      })))
    }
    
    return success
  }

  const removeFromPatternLibrary = (id: string) => {
    const db = getDatabase()
    db.deletePattern(id)
    
    // Update UI state
    const storedPatterns = db.getPatterns()
    setPatternLibrary(storedPatterns.map(p => ({
      id: p.id,
      name: p.name,
      pattern: p.pattern,
      width: p.width,
      height: p.height,
      tags: p.tags,
      createdAt: p.createdAt,
      alternativeNames: p.alternativeNames || [],
      aiGenerated: p.aiGenerated || false
    })))
  }

  const exportMatrix = () => {
    if (matrix.length === 0) return

    const csvContent = matrix.map((row) => row.join(",")).join("\n")
    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "pattern-matrix.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  const exportAsText = () => {
    if (matrix.length === 0) return

    const textContent = matrix.map((row) => row.join(" ")).join("\n")
    const blob = new Blob([textContent], { type: "text/plain" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "pattern-matrix.txt"
    a.click()
    URL.revokeObjectURL(url)
  }

  const updateCurrentPageRegions = (newRegions: PatternRegion[]) => {
    setPages((prev) => {
      const updated = prev.map((p) => (p.id === currentPageId ? { ...p, regions: newRegions } : p))
      // Save to database
      const updatedPage = updated.find(p => p.id === currentPageId)
      if (updatedPage) {
        savePageToDatabase(updatedPage)
      }
      return updated
    })
  }

  const scanPage = async (pageId: string) => {
    const page = pages.find((p) => p.id === pageId)
    if (!page?.image) return

    // Switch to Scanner & Detection tab
    setActiveTab("scanner")
    setCurrentPageId(pageId)
    setIsProcessing(true)

    // Process the specific page
    await processImageForPage(page)
    setIsProcessing(false)
  }

  const scanAllPages = async () => {
    setIsProcessing(true)

    for (const page of pages) {
      if (page.image) {
        setCurrentPageId(page.id)
        await processImageForPage(page)
      }
    }

    setIsProcessing(false)
  }

  const handleCreateBook = async (bookData: Omit<BookInfo, 'id' | 'createdAt' | 'lastModified'>): Promise<BookInfo> => {
    const db = getDatabase()
    const newBook = db.saveBook(bookData)
    
    // Update books state
    setBooks(prev => [...prev, newBook])
    
    return newBook
  }

  // Add archive.org books and assign pages
  const addArchiveBooks = async () => {
    const db = getDatabase()
    
    // Check if books already exist
    const existingBooks = db.getBooks()
    const hasFirstBook = existingBooks.some(b => b.url === 'https://archive.org/details/hough-2022-album-of-ukrainian-embroidery-patterns-from-1886/')
    const hasSecondBook = existingBooks.some(b => b.url === 'https://archive.org/details/KosachHough2022UkrainianFolkEmbroideryPatterns/')
    
    let firstBook: BookInfo | null = null
    let secondBook: BookInfo | null = null
    
    // Add first book if it doesn't exist
    if (!hasFirstBook) {
      firstBook = db.saveBook({
        title: 'Album of Ukrainian Embroidery Patterns From 1886',
        author: 'Helen Hough',
        publisher: 'James G. Collins & Associates, Arlington, Texas',
        publishedYear: 2022,
        description: 'A volume that includes "The History of Ukraine: An Introduction" by Diane Prenatt, featuring embroidery patterns from an 1886 original source. The book is part of the "19th & Early 20th Century Embroidery" series and is licensed under Creative Commons Attribution-NonCommercial-NoDerivs 4.0 International.',
        url: 'https://archive.org/details/hough-2022-album-of-ukrainian-embroidery-patterns-from-1886/'
      })
      console.log('Added first book:', firstBook.title)
    } else {
      firstBook = existingBooks.find(b => b.url === 'https://archive.org/details/hough-2022-album-of-ukrainian-embroidery-patterns-from-1886/') || null
    }
    
    // Add second book if it doesn't exist
    if (!hasSecondBook) {
      secondBook = db.saveBook({
        title: 'Ukrainian Folk Embroidery Patterns',
        author: 'Helen Hough',
        publishedYear: 2022,
        description: 'Charted patterns adapted from "Український народний орнамент" by Olha Petrivna Kosach (Olena Pchilka). The book is part of "19th & Early 20th Century Embroidery" series for individual, non-commercial use under a Creative Commons license.',
        url: 'https://archive.org/details/KosachHough2022UkrainianFolkEmbroideryPatterns/'
      })
      console.log('Added second book:', secondBook.title)
    } else {
      secondBook = existingBooks.find(b => b.url === 'https://archive.org/details/KosachHough2022UkrainianFolkEmbroideryPatterns/') || null
    }
    
    // Assign all current pages to the first book if they don't have a book assigned
    if (firstBook) {
      const currentPages = db.getPages()
      const unassignedPages = currentPages.filter(p => !p.bookId)
      
      if (unassignedPages.length > 0) {
        unassignedPages.forEach((page, index) => {
          const updatedPage = {
            ...page,
            bookId: firstBook!.id,
            pageNumber: index + 1
          }
          db.savePage(updatedPage)
        })
        console.log(`Assigned ${unassignedPages.length} pages to "${firstBook.title}"`)
        
        // Update pages state
        setPages(prev => prev.map(p => 
          !p.bookId ? { ...p, bookId: firstBook!.id, pageNumber: prev.indexOf(p) + 1 } : p
        ))
      }
    }
    
    // Update books state
    const allBooks = db.getBooks()
    setBooks(allBooks)
    
    return { firstBook, secondBook }
  }

  const processImageForPage = async (page: PageInfo) => {
    const canvas = canvasRef.current
    if (!canvas) return

    let imageToUse = page.image

    // If no image is loaded, try to load it
    if (!imageToUse && page.url) {
      console.log('Loading image for processing:', page.name)
      try {
        const img = new Image()
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve()
          img.onerror = () => reject(new Error(`Failed to load image: ${page.url!}`))
          img.src = page.url!
        })
        imageToUse = img
        
        // Update pages state with loaded image
        setPages(prev => prev.map(p => 
          p.id === page.id ? { ...p, image: img, dimensions: { width: img.width, height: img.height } } : p
        ))
      } catch (error) {
        console.error('Failed to load image for processing:', error)
        return
      }
    }

    if (!imageToUse) {
      console.error('No image available for page:', page.name)
      return
    }

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    // Ensure the image is valid before using it
    if (!(imageToUse instanceof HTMLImageElement)) {
      console.error('Invalid image object for page:', page.name, 'Type:', typeof imageToUse)
      return
    }

    canvas.width = 800
    canvas.height = (imageToUse.height / imageToUse.width) * 800
    ctx.drawImage(imageToUse, 0, 0, canvas.width, canvas.height)

    const cellWidth = canvas.width / gridSize.width
    const cellHeight = canvas.height / gridSize.height
    const newMatrix: string[][] = []

    for (let row = 0; row < gridSize.height; row++) {
      const matrixRow: string[] = []
      for (let col = 0; col < gridSize.width; col++) {
        const x = Math.floor(col * cellWidth + cellWidth / 2)
        const y = Math.floor(row * cellHeight + cellHeight / 2)

        const imageData = ctx.getImageData(x, y, 1, 1)
        const [r, g, b] = imageData.data

        const closestColor = findClosestColor([r, g, b], selectedPalette)
        matrixRow.push(closestColor.symbol)
      }
      newMatrix.push(matrixRow)
    }

    // Update page matrix
    setPages((prev) => prev.map((p) => (p.id === page.id ? { ...p, matrix: newMatrix } : p)))

    // Detect groups
    const groups =
      page.regions.length > 0
        ? detectGroupsFromRegionsMain(newMatrix, page.regions, patternThreshold)
        : detectGroupsMain(newMatrix, patternThreshold)

    if (page.id === currentPageId) {
      setDetectedGroups(groups)
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto p-4 max-w-7xl">
        {/* Header with Language Selector */}
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold">Vyshyvanka Processor</h1>
          <LanguageSelector />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-9">
            <TabsTrigger value="pages" className="flex items-center gap-2">
              <FileImage className="w-4 h-4" />
              <span className="hidden sm:inline">{t('pages')}</span>
            </TabsTrigger>
            <TabsTrigger value="scanner" className="flex items-center gap-2">
              <ScanLine className="w-4 h-4" />
              <span className="hidden sm:inline">{t('matrix')}</span>
            </TabsTrigger>
            <TabsTrigger value="regions" className="flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              <span className="hidden sm:inline">{t('regions')}</span>
            </TabsTrigger>
            <TabsTrigger value="patterns" className="flex items-center gap-2">
              <Palette className="w-4 h-4" />
              <span className="hidden sm:inline">{t('patterns')}</span>
            </TabsTrigger>
            <TabsTrigger value="library" className="flex items-center gap-2">
              <Library className="w-4 h-4" />
              <span className="hidden sm:inline">{t('library')}</span>
            </TabsTrigger>
            <TabsTrigger value="knowledge" className="flex items-center gap-2">
              <Network className="w-4 h-4" />
              <span className="hidden sm:inline">{t('knowledge')}</span>
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">{t('settings')}</span>
            </TabsTrigger>
            <TabsTrigger value="sources" className="flex items-center gap-2">
              <Book className="w-4 h-4" />
              <span className="hidden sm:inline">{t('sources')}</span>
            </TabsTrigger>
            <TabsTrigger value="about" className="flex items-center gap-2">
              <Info className="w-4 h-4" />
              <span className="hidden sm:inline">{t('about')}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pages" className="space-y-6">
            <MultipageManager
              pages={pages}
              currentPageId={currentPageId}
              onPagesChange={setPages}
              onCurrentPageChange={handleCurrentPageChange}
              onImageUpload={handleMultipleImageUpload}
              onScanPage={scanPage}
              onScanAllPages={scanAllPages}
              isProcessing={isProcessing}
              books={books}
              onCreateBook={handleCreateBook}
            />
          </TabsContent>

          <TabsContent value="regions" className="space-y-6">
            {currentPage ? (
              <PatternRegionsEditor
                image={currentPage.image}
                matrix={currentPage.matrix}
                regions={currentPage.regions}
                gridSize={gridSize}
                onRegionsChange={updateCurrentPageRegions}
                showGridLines={showGridLines}
                detectedGroups={detectedGroups}
                selectedPalette={selectedPalette}
              />
            ) : (
              <div className="bg-card border-border rounded-lg">
                <div className="p-8 text-center">
                  <p className="text-muted-foreground">Please select or upload a page first.</p>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="scanner" className="space-y-6">
            {currentPage ? (
              <div className="grid lg:grid-cols-2 gap-6">
                {/* Left Panel - Controls */}
                <div className="space-y-6">
                  <GridSettings
                    gridSize={gridSize}
                    setGridSize={setGridSize}
                    showGridLines={showGridLines}
                    setShowGridLines={setShowGridLines}
                  />
                  <PatternDetectionSettings
                    patternThreshold={patternThreshold}
                    setPatternThreshold={setPatternThreshold}
                  />
                  <ColorPaletteSelector
                    selectedPalette={selectedPalette}
                    setSelectedPalette={setSelectedPalette}
                    availablePalettes={defaultPalettes}
                  />

                  <div className="flex gap-2">
                    <Button onClick={processImage} disabled={!image || isProcessing} className="flex-1">
                      {isProcessing ? "Processing..." : "Scan Current Page"}
                    </Button>
                  </div>

                  {matrix.length > 0 && (
                    <div className="flex gap-2">
                      <Button onClick={exportMatrix} variant="outline" className="flex-1 bg-transparent">
                        <Download className="w-4 h-4 mr-2" />
                        Export CSV
                      </Button>
                      <Button onClick={exportAsText} variant="outline" className="flex-1 bg-transparent">
                        <Download className="w-4 h-4 mr-2" />
                        Export TXT
                      </Button>
                    </div>
                  )}
                </div>

                {/* Right Panel - Preview */}
                <div className="space-y-6">
                  <div className="bg-card border-border rounded-lg">
                    <div className="p-6">
                      <h3 className="text-lg font-semibold mb-4">Current Page: {currentPage.name}</h3>
                      <canvas
                        ref={canvasRef}
                        className="max-w-full h-auto border border-border rounded"
                        style={{ maxHeight: "400px" }}
                      />
                    </div>
                  </div>

                  <ErrorBoundary fallback={PatternProcessingErrorFallback}>
                    {isProcessing ? (
                      <ProcessingIndicator 
                        stage={processingStage} 
                        progress={processingProgress}
                        message="Converting image to pattern matrix..."
                      />
                    ) : matrix.length > 0 ? (
                      <OptimizedMatrixRenderer 
                        matrix={matrix} 
                        selectedPalette={selectedPalette} 
                        showGridLines={showGridLines} 
                      />
                    ) : (
                      <MatrixPreviewSkeleton />
                    )}
                  </ErrorBoundary>
                </div>
              </div>
            ) : (
              <div className="bg-card border-border rounded-lg">
                <div className="p-8 text-center">
                  <p className="text-muted-foreground">Please select a page from the Pages tab first.</p>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="patterns" className="space-y-6">
            <ErrorBoundary fallback={PatternProcessingErrorFallback}>
              {isProcessing ? (
                <PatternGridSkeleton />
              ) : (
                <PatternEditorEnhanced
                  detectedGroups={detectedGroups}
                  selectedPalette={selectedPalette}
                  showGridLines={showGridLines}
                  onEditPattern={startEditingPattern}
                  onAddToLibrary={addToPatternLibrary}
                  currentPageId={currentPageId}
                  matrix={matrix}
                />
              )}
            </ErrorBoundary>
          </TabsContent>

          <TabsContent value="library" className="space-y-6">
            <PatternLibraryEnhanced
              patternLibrary={patternLibrary}
              selectedPalette={selectedPalette}
              onRemovePattern={removeFromPatternLibrary}
              onUpdatePatternName={updatePatternName}
              onUpdatePatternMetadata={updatePatternMetadata}
            />
          </TabsContent>

          <TabsContent value="knowledge" className="space-y-6">
            <KnowledgeGraph
              patternLibrary={patternLibrary}
              selectedPalette={selectedPalette}
            />
          </TabsContent>

          <TabsContent value="settings" className="space-y-6">
            <SettingsTab />
          </TabsContent>

          <TabsContent value="sources" className="space-y-6">
            <SourcesTab
              books={books}
              onBooksChange={setBooks}
            />
          </TabsContent>

          <TabsContent value="about" className="space-y-6">
            <AboutTab />
          </TabsContent>
        </Tabs>

        <PatternEditorDialog
          editingPattern={editingPattern}
          selectedPalette={selectedPalette}
          selectedColor={selectedColor}
          setSelectedColor={setSelectedColor}
          patternDimensions={patternDimensions}
          setPatternDimensions={setPatternDimensions}
          previewRepetitions={previewRepetitions}
          setPreviewRepetitions={setPreviewRepetitions}
          showGridLines={showGridLines}
          onClose={() => setEditingPattern(null)}
          onSave={saveEditedPattern}
          onPatternChange={(pattern) => setEditingPattern(editingPattern ? { ...editingPattern, pattern } : null)}
          detectedGroup={editingPattern ? detectedGroups.find(g => g.id === editingPattern.groupId) : undefined}
          isInLibrary={editingPattern ? (() => {
            const group = detectedGroups.find(g => g.id === editingPattern.groupId)
            if (!group?.minimalPattern) return false
            const db = getDatabase()
            const patterns = db.getPatterns()
            // Simple hash check - could be more sophisticated
            const patternString = group.minimalPattern.pattern.map(row => row.join('|')).join('||')
            return patterns.some(p => {
              const existingPatternString = p.pattern.map(row => row.join('|')).join('||')
              return existingPatternString === patternString
            })
          })() : false}
        />
      </div>
    </div>
  )
}