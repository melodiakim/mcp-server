import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { InferenceClient } from '@huggingface/inference'

// Create server instance
const server = new McpServer({
    name: 'YOUR_SERVER_NAME',
    version: '1.0.0'
})

server.registerTool(
    'greet',
    {
        description: '이름과 언어를 입력하면 인사말을 반환합니다.',
        inputSchema: z.object({
            name: z.string().describe('인사할 사람의 이름'),
            language: z
                .enum(['ko', 'en'])
                .optional()
                .default('en')
                .describe('인사 언어 (기본값: en)')
        }),
        outputSchema: z.object({
            content: z
                .array(
                    z.object({
                        type: z.literal('text'),
                        text: z.string().describe('인사말')
                    })
                )
                .describe('인사말')
        })
    },
    async ({ name, language }) => {
        const greeting =
            language === 'ko'
                ? `안녕하세요, ${name}님!`
                : `Hey there, ${name}! 👋 Nice to meet you!`

        return {
            content: [
                {
                    type: 'text' as const,
                    text: greeting
                }
            ],
            structuredContent: {
                content: [
                    {
                        type: 'text' as const,
                        text: greeting
                    }
                ]
            }
        }
    }
)

server.registerTool(
    'calculator',
    {
        description: '두 개의 숫자와 연산자를 입력받아 사칙연산 결과를 반환합니다.',
        inputSchema: z.object({
            num1: z.number().describe('첫 번째 숫자'),
            num2: z.number().describe('두 번째 숫자'),
            operator: z
                .enum(['+', '-', '*', '/'])
                .describe('연산자 (+, -, *, / 중 하나)')
        }),
        outputSchema: z.object({
            content: z
                .array(
                    z.object({
                        type: z.literal('text'),
                        text: z.string().describe('계산 결과')
                    })
                )
                .describe('계산 결과')
        })
    },
    async ({ num1, num2, operator }) => {
        let result: number

        switch (operator) {
            case '+':
                result = num1 + num2
                break
            case '-':
                result = num1 - num2
                break
            case '*':
                result = num1 * num2
                break
            case '/':
                if (num2 === 0) {
                    throw new Error('0으로 나눌 수 없습니다.')
                }
                result = num1 / num2
                break
            default:
                throw new Error(`지원하지 않는 연산자입니다: ${operator}`)
        }

        const resultText = `${num1} ${operator} ${num2} = ${result}`

        return {
            content: [
                {
                    type: 'text' as const,
                    text: resultText
                }
            ],
            structuredContent: {
                content: [
                    {
                        type: 'text' as const,
                        text: resultText
                    }
                ]
            }
        }
    }
)

server.registerTool(
    'time',
    {
        description: '타임존을 입력받아 해당 타임존의 현재 시간을 반환합니다.',
        inputSchema: z.object({
            timezone: z
                .string()
                .describe('IANA 타임존 이름 (예: America/New_York, Europe/London, Asia/Seoul)')
        }),
        outputSchema: z.object({
            content: z
                .array(
                    z.object({
                        type: z.literal('text'),
                        text: z.string().describe('현재 시간')
                    })
                )
                .describe('현재 시간')
        })
    },
    async ({ timezone }) => {
        try {
            const now = new Date()
            const formatter = new Intl.DateTimeFormat('ko-KR', {
                timeZone: timezone,
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            })

            const formattedTime = formatter.format(now)
            const resultText = `${timezone}의 현재 시간: ${formattedTime}`

            return {
                content: [
                    {
                        type: 'text' as const,
                        text: resultText
                    }
                ],
                structuredContent: {
                    content: [
                        {
                            type: 'text' as const,
                            text: resultText
                        }
                    ]
                }
            }
        } catch (error) {
            throw new Error(`유효하지 않은 타임존입니다: ${timezone}`)
        }
    }
)

server.registerTool(
    'geocode',
    {
        description: '도시 이름이나 주소를 입력받아서 위도와 경도 좌표를 반환합니다.',
        inputSchema: z.object({
            address: z
                .string()
                .describe('검색할 도시 이름이나 주소 (예: 서울, New York, 1600 Amphitheatre Parkway, Mountain View)')
        }),
        outputSchema: z.object({
            content: z
                .array(
                    z.object({
                        type: z.literal('text'),
                        text: z.string().describe('위도와 경도 좌표')
                    })
                )
                .describe('위도와 경도 좌표')
        })
    },
    async ({ address }) => {
        try {
            const url = new URL('https://nominatim.openstreetmap.org/search')
            url.searchParams.set('q', address)
            url.searchParams.set('format', 'json')
            url.searchParams.set('limit', '1')
            url.searchParams.set('addressdetails', '1')

            const response = await fetch(url.toString(), {
                headers: {
                    'User-Agent': 'MCP-Server/1.0.0'
                }
            })

            if (!response.ok) {
                throw new Error(`API 요청 실패: ${response.status} ${response.statusText}`)
            }

            const data = await response.json()

            if (!Array.isArray(data) || data.length === 0) {
                throw new Error(`주소를 찾을 수 없습니다: ${address}`)
            }

            const result = data[0]
            const lat = parseFloat(result.lat)
            const lon = parseFloat(result.lon)
            const displayName = result.display_name || address

            const resultText = `주소: ${displayName}\n위도: ${lat}\n경도: ${lon}`

            return {
                content: [
                    {
                        type: 'text' as const,
                        text: resultText
                    }
                ],
                structuredContent: {
                    content: [
                        {
                            type: 'text' as const,
                            text: resultText
                        }
                    ]
                }
            }
        } catch (error) {
            if (error instanceof Error) {
                throw new Error(`지오코딩 오류: ${error.message}`)
            }
            throw new Error(`지오코딩 오류가 발생했습니다: ${address}`)
        }
    }
)

server.registerTool(
    'weather',
    {
        description: '도시 이름을 입력받아서 현재 날씨 정보를 반환합니다.',
        inputSchema: z.object({
            city: z
                .string()
                .describe('날씨를 조회할 도시 이름 (예: 서울, Seoul, New York, Tokyo)')
        }),
        outputSchema: z.object({
            content: z
                .array(
                    z.object({
                        type: z.literal('text'),
                        text: z.string().describe('날씨 정보')
                    })
                )
                .describe('날씨 정보')
        })
    },
    async ({ city }) => {
        try {
            // wttr.in API 사용 (무료, API 키 불필요)
            const url = `https://wttr.in/${encodeURIComponent(city)}?format=j1&lang=ko`

            const response = await fetch(url, {
                headers: {
                    'User-Agent': 'MCP-Server/1.0.0'
                }
            })

            if (!response.ok) {
                throw new Error(`API 요청 실패: ${response.status} ${response.statusText}`)
            }

            const data = await response.json()

            if (!data || !data.current_condition || data.current_condition.length === 0) {
                throw new Error(`날씨 정보를 찾을 수 없습니다: ${city}`)
            }

            const current = data.current_condition[0]
            const location = data.nearest_area?.[0]?.areaName?.[0]?.value || city

            const temp = current.temp_C || current.tempC || 'N/A'
            const feelsLike = current.FeelsLikeC || current.feelsLikeC || 'N/A'
            const humidity = current.humidity || 'N/A'
            const description = current.lang_ko?.[0]?.value || current.weatherDesc?.[0]?.value || 'N/A'
            const windSpeed = current.windspeedKmph || current.windSpeed || 'N/A'
            const windDir = current.winddir16Point || current.windDir || 'N/A'
            const visibility = current.visibility || 'N/A'
            const pressure = current.pressure || 'N/A'

            const resultText = `📍 ${location} 날씨 정보

🌡️ 온도: ${temp}°C
🌡️ 체감 온도: ${feelsLike}°C
☁️ 날씨: ${description}
💧 습도: ${humidity}%
💨 풍속: ${windSpeed} km/h
🧭 풍향: ${windDir}
👁️ 가시거리: ${visibility} km
📊 기압: ${pressure} mb`

            return {
                content: [
                    {
                        type: 'text' as const,
                        text: resultText
                    }
                ],
                structuredContent: {
                    content: [
                        {
                            type: 'text' as const,
                            text: resultText
                        }
                    ]
                }
            }
        } catch (error) {
            if (error instanceof Error) {
                throw new Error(`날씨 조회 오류: ${error.message}`)
            }
            throw new Error(`날씨 조회 오류가 발생했습니다: ${city}`)
        }
    }
)

// WMO Weather Code를 한글로 변환하는 함수
function getWeatherDescription(code: number): string {
    const weatherCodes: Record<number, string> = {
        0: '맑음',
        1: '대체로 맑음',
        2: '부분적으로 흐림',
        3: '흐림',
        45: '안개',
        48: '서리 안개',
        51: '가벼운 이슬비',
        53: '적당한 이슬비',
        55: '강한 이슬비',
        56: '가벼운 얼음 이슬비',
        57: '강한 얼음 이슬비',
        61: '가벼운 비',
        63: '적당한 비',
        65: '강한 비',
        66: '가벼운 얼음 비',
        67: '강한 얼음 비',
        71: '가벼운 눈',
        73: '적당한 눈',
        75: '강한 눈',
        77: '눈알',
        80: '가벼운 소나기',
        81: '적당한 소나기',
        82: '강한 소나기',
        85: '가벼운 눈 소나기',
        86: '강한 눈 소나기',
        95: '뇌우',
        96: '우박과 함께하는 뇌우',
        99: '강한 우박과 함께하는 뇌우'
    }
    return weatherCodes[code] || `날씨 코드: ${code}`
}

server.registerTool(
    'get-weather',
    {
        description: '위도와 경도 좌표, 예보 기간을 입력받아서 해당 위치의 현재 날씨와 예보 정보를 제공합니다.',
        inputSchema: z.object({
            latitude: z
                .number()
                .min(-90)
                .max(90)
                .describe('위도 (latitude, -90 ~ 90)'),
            longitude: z
                .number()
                .min(-180)
                .max(180)
                .describe('경도 (longitude, -180 ~ 180)'),
            forecast_days: z
                .number()
                .int()
                .min(1)
                .max(16)
                .optional()
                .default(7)
                .describe('예보 일수 (1 ~ 16일, 기본값: 7일)')
        }),
        outputSchema: z.object({
            content: z
                .array(
                    z.object({
                        type: z.literal('text'),
                        text: z.string().describe('날씨 정보')
                    })
                )
                .describe('날씨 정보')
        })
    },
    async ({ latitude, longitude, forecast_days = 7 }) => {
        try {
            const url = new URL('https://api.open-meteo.com/v1/forecast')
            url.searchParams.set('latitude', latitude.toString())
            url.searchParams.set('longitude', longitude.toString())
            url.searchParams.set('current_weather', 'true')
            url.searchParams.set(
                'daily',
                'temperature_2m_max,temperature_2m_min,weathercode,precipitation_sum,windspeed_10m_max'
            )
            url.searchParams.set('timezone', 'auto')
            url.searchParams.set('forecast_days', forecast_days.toString())

            const response = await fetch(url.toString(), {
                headers: {
                    'User-Agent': 'MCP-Server/1.0.0'
                }
            })

            if (!response.ok) {
                throw new Error(`API 요청 실패: ${response.status} ${response.statusText}`)
            }

            const data = await response.json()

            if (!data.current_weather || !data.daily) {
                throw new Error('날씨 데이터를 찾을 수 없습니다.')
            }

            const current = data.current_weather
            const daily = data.daily

            // 현재 날씨 정보
            let resultText = `📍 위치: 위도 ${latitude}°, 경도 ${longitude}°\n\n`
            resultText += `🌡️ 현재 날씨\n`
            resultText += `온도: ${current.temperature}°C\n`
            resultText += `날씨: ${getWeatherDescription(current.weathercode)}\n`
            resultText += `풍속: ${current.windspeed} km/h\n`
            resultText += `풍향: ${current.winddirection}°\n\n`

            // 일별 예보 정보
            resultText += `📅 ${forecast_days}일 예보\n`
            resultText += `${'='.repeat(50)}\n`

            for (let i = 0; i < Math.min(forecast_days, daily.time.length); i++) {
                const date = new Date(daily.time[i])
                const dateStr = date.toLocaleDateString('ko-KR', {
                    month: '2-digit',
                    day: '2-digit',
                    weekday: 'short'
                })

                resultText += `\n📆 ${dateStr}\n`
                resultText += `최고: ${daily.temperature_2m_max[i]}°C\n`
                resultText += `최저: ${daily.temperature_2m_min[i]}°C\n`
                resultText += `날씨: ${getWeatherDescription(daily.weathercode[i])}\n`
                if (daily.precipitation_sum && daily.precipitation_sum[i] > 0) {
                    resultText += `강수량: ${daily.precipitation_sum[i]} mm\n`
                }
                if (daily.windspeed_10m_max && daily.windspeed_10m_max[i]) {
                    resultText += `최대 풍속: ${daily.windspeed_10m_max[i]} km/h\n`
                }
            }

            return {
                content: [
                    {
                        type: 'text' as const,
                        text: resultText
                    }
                ],
                structuredContent: {
                    content: [
                        {
                            type: 'text' as const,
                            text: resultText
                        }
                    ]
                }
            }
        } catch (error) {
            if (error instanceof Error) {
                throw new Error(`날씨 조회 오류: ${error.message}`)
            }
            throw new Error(
                `날씨 조회 오류가 발생했습니다: 위도 ${latitude}°, 경도 ${longitude}°`
            )
        }
    }
)

// 이미지 생성 도구 등록
server.registerTool(
    'generate-image',
    {
        description: '텍스트 프롬프트를 입력받아 AI로 이미지를 생성합니다. (Hugging Face FLUX.1-schnell 모델 사용)',
        inputSchema: z.object({
            prompt: z
                .string()
                .describe('생성할 이미지에 대한 텍스트 설명 (예: Astronaut riding a horse)')
        }),
        outputSchema: z.object({
            content: z
                .array(
                    z.object({
                        type: z.literal('image'),
                        data: z.string().describe('Base64로 인코딩된 이미지 데이터'),
                        mimeType: z.string().describe('이미지 MIME 타입')
                    })
                )
                .describe('생성된 이미지')
        })
    },
    async ({ prompt }) => {
        try {
            const hfToken = process.env.HF_TOKEN

            if (!hfToken) {
                throw new Error('HF_TOKEN 환경 변수가 설정되지 않았습니다.')
            }

            const client = new InferenceClient(hfToken)

            const image = await client.textToImage({
                provider: 'auto',
                model: 'black-forest-labs/FLUX.1-schnell',
                inputs: prompt,
                parameters: { num_inference_steps: 4 }
            })

            // Blob을 ArrayBuffer로 변환 후 Base64로 인코딩
            let base64Data: string

            if (typeof image === 'string') {
                // URL 형태인 경우 fetch로 가져와서 변환
                const response = await fetch(image)
                const arrayBuffer = await response.arrayBuffer()
                base64Data = Buffer.from(arrayBuffer).toString('base64')
            } else if (image && typeof image === 'object' && 'arrayBuffer' in image) {
                // Blob인 경우
                const arrayBuffer = await (image as Blob).arrayBuffer()
                base64Data = Buffer.from(arrayBuffer).toString('base64')
            } else {
                throw new Error('예상치 못한 이미지 응답 형식입니다.')
            }

            return {
                content: [
                    {
                        type: 'image' as const,
                        data: base64Data,
                        mimeType: 'image/png'
                    }
                ],
                structuredContent: {
                    content: [
                        {
                            type: 'image' as const,
                            data: base64Data,
                            mimeType: 'image/png'
                        }
                    ]
                }
            }
        } catch (error) {
            if (error instanceof Error) {
                throw new Error(`이미지 생성 오류: ${error.message}`)
            }
            throw new Error('이미지 생성 중 오류가 발생했습니다.')
        }
    }
)

// 코드 리뷰 프롬프트 등록
server.registerPrompt(
    'code-review',
    {
        title: '코드 리뷰',
        description: '코드를 입력받아서 체계적인 코드 리뷰를 위한 프롬프트 템플릿을 생성합니다.',
        argsSchema: {
            code: z.string().describe('리뷰할 코드'),
            language: z
                .string()
                .optional()
                .default('typescript')
                .describe('프로그래밍 언어 (기본값: typescript)'),
            focus: z
                .enum(['security', 'performance', 'readability', 'best-practices', 'all'])
                .optional()
                .default('all')
                .describe('리뷰 포커스 영역 (기본값: all)')
        }
    },
    async ({ code, language = 'typescript', focus = 'all' }) => {
        // 코드 리뷰 프롬프트 템플릿
        const reviewTemplate = `다음 ${language} 코드를 리뷰해주세요. 다음 항목들을 중점적으로 검토해주세요:

## 코드 리뷰 체크리스트

${focus === 'security' || focus === 'all' ? `### 🔒 보안 (Security)
- [ ] 입력값 검증 및 sanitization
- [ ] SQL Injection, XSS 등 보안 취약점
- [ ] 민감한 정보 하드코딩 여부
- [ ] 인증/인가 로직 검증
- [ ] 에러 메시지에 민감한 정보 노출 여부
` : ''}

${focus === 'performance' || focus === 'all' ? `### ⚡ 성능 (Performance)
- [ ] 불필요한 반복문이나 중첩 루프
- [ ] 메모리 누수 가능성
- [ ] 비효율적인 알고리즘
- [ ] 불필요한 API 호출이나 데이터베이스 쿼리
- [ ] 캐싱 가능한 부분
` : ''}

${focus === 'readability' || focus === 'all' ? `### 📖 가독성 (Readability)
- [ ] 변수명과 함수명의 명확성
- [ ] 코드 주석의 적절성
- [ ] 함수 길이와 복잡도
- [ ] 일관된 코딩 스타일
- [ ] 매직 넘버/문자열 사용 여부
` : ''}

${focus === 'best-practices' || focus === 'all' ? `### ✅ 모범 사례 (Best Practices)
- [ ] SOLID 원칙 준수
- [ ] DRY (Don't Repeat Yourself) 원칙
- [ ] 에러 처리의 적절성
- [ ] 타입 안정성
- [ ] 테스트 가능한 구조
- [ ] 문서화의 충실성
` : ''}

## 리뷰할 코드

\`\`\`${language}
${code}
\`\`\`

## 리뷰 요청사항

위 체크리스트를 기반으로 다음 형식으로 리뷰를 작성해주세요:

1. **전체 평가**: 코드의 전반적인 품질과 개선이 필요한 부분
2. **주요 이슈**: 발견된 중요한 문제점들 (심각도: 높음/중간/낮음)
3. **개선 제안**: 구체적인 개선 방안과 예시 코드
4. **긍정적인 부분**: 잘 작성된 부분과 장점
5. **추가 권장사항**: 추가로 고려하면 좋을 사항들`

        return {
            messages: [
                {
                    role: 'user',
                    content: {
                        type: 'text',
                        text: reviewTemplate
                    }
                }
            ]
        }
    }
)

// 서버 정보 및 도구 목록 리소스 등록
server.registerResource(
    'server-info',
    'server://info',
    {
        title: '서버 정보',
        description: '현재 서버 정보와 사용 가능한 도구 목록을 반환합니다.',
        mimeType: 'application/json'
    },
    async () => {
        // 등록된 도구 목록
        const tools = [
            {
                name: 'greet',
                description: '이름과 언어를 입력하면 인사말을 반환합니다.'
            },
            {
                name: 'calculator',
                description: '두 개의 숫자와 연산자를 입력받아 사칙연산 결과를 반환합니다.'
            },
            {
                name: 'time',
                description: '타임존을 입력받아 해당 타임존의 현재 시간을 반환합니다.'
            },
            {
                name: 'geocode',
                description: '도시 이름이나 주소를 입력받아서 위도와 경도 좌표를 반환합니다.'
            },
            {
                name: 'weather',
                description: '도시 이름을 입력받아서 현재 날씨 정보를 반환합니다.'
            },
            {
                name: 'get-weather',
                description: '위도와 경도 좌표, 예보 기간을 입력받아서 해당 위치의 현재 날씨와 예보 정보를 제공합니다.'
            }
        ]

        const serverInfo = {
            server: {
                name: 'YOUR_SERVER_NAME',
                version: '1.0.0',
                description: '다양한 유틸리티 도구를 제공하는 MCP 서버',
                capabilities: {
                    tools: tools.length,
                    resources: 1
                }
            },
            tools: tools,
            resources: [
                {
                    uri: 'server://info',
                    name: '서버 정보',
                    description: '현재 서버 정보와 사용 가능한 도구 목록',
                    mimeType: 'application/json'
                }
            ],
            timestamp: new Date().toISOString(),
            uptime: process.uptime()
        }

        return {
            contents: [
                {
                    uri: 'server://info',
                    mimeType: 'application/json',
                    text: JSON.stringify(serverInfo, null, 2)
                }
            ]
        }
    }
)

server
    .connect(new StdioServerTransport())
    .catch(console.error)
    .then(() => {
        console.log('MCP server started')
    })
