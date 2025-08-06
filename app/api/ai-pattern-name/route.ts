import { NextRequest, NextResponse } from 'next/server'
import OpenAI from 'openai'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const imageFile = formData.get('image') as File
    const currentName = formData.get('currentName') as string
    const dimensions = formData.get('dimensions') as string

    if (!imageFile) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 })
    }

    // Convert File to base64
    const bytes = await imageFile.arrayBuffer()
    const buffer = Buffer.from(bytes)
    const base64Image = buffer.toString('base64')

    // Get OpenAI API key from environment or request
    const customApiKey = formData.get('apiKey') as string
    const apiKey = customApiKey || process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'OpenAI API key not configured. Please set OPENAI_API_KEY environment variable or provide key in settings.' }, { status: 500 })
    }

    // Get pattern data from form
    const patternData = formData.get('patternData') as string
    const colorLegend = formData.get('colorLegend') as string

    // Get custom prompt from request or use default
    const defaultPrompt = `You are an expert in Ukrainian folk art and traditional embroidery (vyshyvanka). Analyze this embroidery pattern image and the provided pattern data to suggest meaningful Ukrainian names.

IMPORTANT: Respond ONLY with valid JSON, no additional text.

ATTACHED IMAGE: Pattern sheet showing the embroidery design with basic pattern, tiled repetition, and color legend.

PATTERN DATA (symbols represent colors):
${patternData}

COLOR LEGEND:
${colorLegend}

Context:
- Traditional Ukrainian embroidery pattern from historical sources
- Pattern dimensions: ${dimensions}
- Analyze both the visual image and the symbolic pattern data above

Consider:
- Traditional pattern names (Берегиня, Дерево життя, Ружа, Зірка, Хрест, Калина, Соняшник, Віночок, Барвінок, Мальва)
- Regional styles (Hutsul, Podillya, Poltava, Bukovyna, Volyn, Polissya, Chernihiv, Kyiv)
- Visual motifs you can see in the image and pattern data (geometric, floral, crosses, diamonds, stars, birds, trees, waves)
- Symbolic meanings in Ukrainian culture (protection, fertility, prosperity, family, nature)
- DO NOT use generic terms like "Візерунок" or "Узор" as primary suggestions

Provide specific, culturally meaningful names based on the visual elements you see in the image and pattern structure.

Respond with EXACTLY this JSON format:
{
  "primary": "Подільська зірка",
  "alternatives": [
    "Гуцульська ружа",
    "Карпатський хрест",
    "Берегиня-охоронниця",
    "Дерево роду"
  ]
}`

    const customPrompt = formData.get('customPrompt') as string
    const prompt = customPrompt || defaultPrompt

    // Initialize OpenAI client
    const openai = new OpenAI({
      apiKey: apiKey
    })

    // Call OpenAI API
    const response = await openai.responses.create({
      model: 'gpt-4.1',
      input: [
        {
          role: 'system',
          content: [
            {
              type: 'input_text',
              text: prompt
            }
          ]
        },
        {
          role: 'user',
          content: [
            {
              type: 'input_image',
              image_url: `data:image/png;base64,${base64Image}`
            }
          ]
        }
      ],
      text: {
        format: {
          type: 'text'
        }
      },
      reasoning: {},
      tools: [],
      temperature: 1,
      max_output_tokens: 2048,
      top_p: 1,
      store: true
    })

    const content = response.output_text

    if (!content) {
      return NextResponse.json({ error: 'No response from AI' }, { status: 500 })
    }

    // Parse the JSON response
    try {
      const aiResponse = JSON.parse(content)
      return NextResponse.json({
        primary: aiResponse.primary || "Візерунок",
        alternatives: aiResponse.alternatives || []
      })
    } catch (parseError) {
      console.error('Failed to parse AI response:', content)
      // Fallback response
      return NextResponse.json({ 
        primary: "Візерунок",
        alternatives: ["Український візерунок", "Народний мотив"]
      })
    }

  } catch (error) {
    console.error('AI naming error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}