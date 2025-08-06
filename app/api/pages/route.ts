import { NextResponse } from 'next/server'
import { readdir, stat } from 'fs/promises'
import { join } from 'path'

export async function GET() {
  try {
    const imgDir = join(process.cwd(), 'public', 'img')
    const files = await readdir(imgDir)
    
    // Filter for image files and get their stats
    const imageFiles = files.filter(file => 
      file.toLowerCase().match(/\.(jpg|jpeg|png|gif|bmp|webp)$/i)
    )
    
    const pages = await Promise.all(
      imageFiles.map(async (filename) => {
        const filePath = join(imgDir, filename)
        const stats = await stat(filePath)
        
        // Parse filename to extract metadata
        const nameMatch = filename.match(/^Page_(\d+)(?:_(.+?))?\.(.+)$/)
        let pageNumber = 0
        let description = filename
        let patternType = 'Unknown'
        let height = null
        let heightMin = null
        
        if (nameMatch) {
          pageNumber = parseInt(nameMatch[1], 10)
          const titlePart = nameMatch[2] || ''
          const extension = nameMatch[3]
          
          // Extract height information
          const heightMatch = titlePart.match(/Height_(\d+)(?:-(\d+))?/)
          if (heightMatch) {
            height = parseInt(heightMatch[1], 10)
            if (heightMatch[2]) {
              heightMin = height
              height = parseInt(heightMatch[2], 10)
            }
          }
          
          // Determine pattern type
          if (titlePart.includes('Bands')) {
            patternType = 'Bands'
          } else if (titlePart.includes('Birds')) {
            patternType = 'Birds'
          } else if (titlePart.includes('Corners') || titlePart.includes('Frames')) {
            patternType = 'Corners/Frames'
          } else if (titlePart.includes('Medallions')) {
            patternType = 'Medallions'
          } else if (titlePart.includes('Alphabets')) {
            patternType = 'Alphabets'
          } else if (titlePart.includes('Proverbs')) {
            patternType = 'Proverbs'
          }
          
          description = titlePart.replace(/_/g, ' ') || `Page ${pageNumber}`
        }
        
        return {
          id: `page-${pageNumber}-${Date.now()}`,
          filename,
          name: description,
          url: `/img/${filename}`,
          pageNumber,
          description,
          size: stats.size,
          modified: stats.mtime.toISOString(),
          dimensions: null, // Would need image processing library to get actual dimensions
          catalogData: {
            patternType,
            height,
            heightMin
          },
          type: 'image',
          matrix: null,
          regions: [],
          detectedGroups: [],
          image: null // Will be loaded when needed
        }
      })
    )
    
    // Sort by page number
    pages.sort((a, b) => a.pageNumber - b.pageNumber)
    
    return NextResponse.json({ 
      pages,
      total: pages.length 
    })
  } catch (error) {
    console.error('Error loading pages:', error)
    return NextResponse.json(
      { error: 'Failed to load pages' },
      { status: 500 }
    )
  }
}