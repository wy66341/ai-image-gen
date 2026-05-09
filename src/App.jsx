import { useState, useCallback, useRef } from 'react'

const Icon = ({ children, size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
    {children}
  </svg>
)

const Sparkles  = p => <Icon {...p}><path d="M12 3l1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5z"/><path d="M19 3l.5 2L21 5.5 19 6l-.5 2L18 5.5 16 5l2-1.5z"/><path d="M5 14l.5 2L7 16.5 5 17l-.5 2L4 16.5 2 16l2-1.5z"/></Icon>
const Zap        = p => <Icon {...p}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></Icon>
const ImageIcon  = p => <Icon {...p}><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></Icon>
const Download   = p => <Icon {...p}><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></Icon>
const RefreshCw  = p => <Icon {...p}><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.5 9a9 9 0 0114.8-3.1L23 10M1 14l4.7 4.1A9 9 0 0020.5 15"/></Icon>
const Clock      = p => <Icon {...p}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></Icon>
const AlertCircle = p => <Icon {...p}><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></Icon>

const styles = [
  { name: '写实', icon: '📷', prefix: 'photorealistic' },
  { name: '动漫', icon: '🎌', prefix: 'anime style' },
  { name: '油画', icon: '🎨', prefix: 'oil painting' },
  { name: '水彩', icon: '🖌️', prefix: 'watercolor painting' },
  { name: '像素', icon: '👾', prefix: 'pixel art' },
  { name: '3D', icon: '💎', prefix: '3D render' },
]

async function generateWithDashScope(prompt, styleName, signal) {
  const style = styles.find(s => s.name === styleName)
  const fullPrompt = style ? `${style.prefix}, ${prompt}` : prompt
  const seed = Math.floor(Math.random() * 1000000)

  const res = await fetch('/api/dashscope/api/v1/services/aigc/text2image/image-synthesis', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-DashScope-Async': 'enable' },
    body: JSON.stringify({
      model: 'wanx2.1-t2i-turbo',
      input: { prompt: fullPrompt },
      parameters: { size: '1024*1024', n: 1, seed },
    }),
    signal,
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`API 请求失败 (${res.status})${text ? ': ' + text.slice(0, 200) : ''}`)
  }

  const data = await res.json()

  let task = data.output
  if (task.task_status === 'PENDING') {
    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 2000))
      const pollRes = await fetch(`/api/dashscope/api/v1/tasks/${task.task_id}`, { signal })
      if (!pollRes.ok) throw new Error(`查询任务失败 (${pollRes.status})`)
      const pollData = await pollRes.json()
      task = pollData.output
      if (task.task_status === 'SUCCEEDED' || task.task_status === 'FAILED') break
    }
  }

  if (task.task_status === 'FAILED') {
    throw new Error(task.message || '生成失败')
  }

  if (!task.results?.[0]?.url) {
    throw new Error('未获取到图片')
  }

  return { imageUrl: task.results[0].url, seed, fullPrompt }
}

function App() {
  const [prompt, setPrompt] = useState('')
  const [selectedStyle, setSelectedStyle] = useState('写实')
  const [loading, setLoading] = useState(false)
  const [generated, setGenerated] = useState(null)
  const [history, setHistory] = useState([])
  const [error, setError] = useState(null)
  const startTime = useRef(0)

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim() || loading) return
    setLoading(true)
    setError(null)
    setGenerated(null)
    startTime.current = Date.now()

    const controller = new AbortController()

    try {
      const { imageUrl, seed, fullPrompt } = await generateWithDashScope(
        prompt,
        selectedStyle,
        controller.signal
      )

      const elapsed = ((Date.now() - startTime.current) / 1000).toFixed(1)

      const entry = {
        id: Date.now(),
        url: imageUrl,
        prompt: fullPrompt,
        style: selectedStyle,
        seed,
        width: 1024,
        height: 1024,
        elapsed,
      }
      setGenerated(entry)
      setHistory(prev => [entry, ...prev])
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message || '生成失败，请重试')
      }
    } finally {
      setLoading(false)
    }
  }, [prompt, selectedStyle, loading])

  const handleKeyDown = e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleGenerate()
    }
  }

  const handleHistoryClick = useCallback((item) => {
    setGenerated(item)
    setPrompt(item.prompt)
    setSelectedStyle(item.style)
  }, [])

  const handleDownload = useCallback(() => {
    if (!generated) return
    window.open(generated.url, '_blank')
  }, [generated])

  return (
    <div className="flex min-h-screen flex-col bg-slate-900">
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      <header className="relative z-10 border-b border-white/[0.06]">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-500 shadow-lg shadow-violet-500/20">
              <Sparkles size={18} className="text-white" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-white">AI Image Gen</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-white/[0.03] px-3 py-1.5 text-xs text-slate-400">
            <Zap size={12} className="text-violet-400" />
            Qwen / DashScope
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 pt-20 sm:pt-28">
        <div className="mb-10 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            用文字生成图像
          </h2>
          <p className="mt-3 text-sm text-slate-400">
            描述你想要的画面，AI 将在几秒内为你创作
          </p>
        </div>

        <div className="mb-10">
          <div className="flex rounded-2xl border border-white/[0.08] bg-white/[0.03] p-2 transition focus-within:border-violet-500/40 focus-within:shadow-[0_0_0_4px_rgba(139,92,246,0.08)]">
            <textarea
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="一只穿着宇航服的柴犬漂浮在星环环绕的星球上空…"
              rows={2}
              className="min-w-0 flex-1 resize-none bg-transparent px-4 py-2.5 text-[15px] leading-relaxed text-white placeholder-slate-500 outline-none"
            />
            <div className="ml-2 flex shrink-0 items-end">
              <button
                onClick={handleGenerate}
                disabled={!prompt.trim() || loading}
                className="group flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-medium text-white shadow-lg shadow-violet-500/25 transition-all duration-200 active:scale-[0.97] hover:from-violet-500 hover:to-indigo-500 hover:shadow-violet-500/40 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 disabled:hover:from-violet-600 disabled:hover:to-indigo-600"
              >
                {loading ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" />
                    生成中
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    生成
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs text-slate-500">风格</span>
            {styles.map(s => (
              <button
                key={s.name}
                onClick={() => setSelectedStyle(s.name)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  selectedStyle === s.name
                    ? 'bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30'
                    : 'bg-white/[0.03] text-slate-400 ring-1 ring-white/[0.06] hover:bg-white/[0.06] hover:text-slate-300'
                }`}
              >
                {s.icon} {s.name}
              </button>
            ))}
          </div>
        </div>

        {/* Result Area */}
        <div className="mb-16 flex-1">
          {loading && (
            <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02]">
              <div className="relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-4 overflow-hidden">
                <div
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.03] to-transparent"
                  style={{
                    backgroundSize: '200% 100%',
                    animation: 'shimmer 2s infinite',
                  }}
                />
                <div className="relative flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/10 px-5 py-2">
                  <RefreshCw size={16} className="animate-spin text-violet-400" />
                  <span className="text-sm text-violet-300">正在生成图像...</span>
                </div>
                <div className="relative flex items-center gap-3">
                  <div className="h-1.5 w-1.5 rounded-full bg-violet-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="h-1.5 w-1.5 rounded-full bg-violet-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="h-1.5 w-1.5 rounded-full bg-violet-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}

          {error && !loading && (
            <div className="overflow-hidden rounded-2xl border border-red-500/20 bg-red-500/[0.03]">
              <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 ring-1 ring-red-500/20">
                  <AlertCircle size={28} className="text-red-400" />
                </div>
                <p className="text-sm font-medium text-red-400">生成失败</p>
                <p className="text-xs text-slate-500">{error}</p>
                <button
                  onClick={handleGenerate}
                  className="mt-2 rounded-xl bg-white/[0.05] px-4 py-2 text-xs text-slate-300 transition hover:bg-white/[0.08]"
                >
                  点击重试
                </button>
              </div>
            </div>
          )}

          {generated && !loading && (
            <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-white/[0.02]">
              <div
                className="relative w-full shadow-[0_0_80px_rgba(139,92,246,0.12)]"
                style={{
                  background: 'radial-gradient(ellipse at center, rgba(139,92,246,0.06) 0%, transparent 70%)',
                }}
              >
                <img
                  src={generated.url}
                  alt={generated.prompt}
                  className="relative w-full"
                  onError={() => {
                    setError('图片加载失败，请重试')
                    setGenerated(null)
                  }}
                />
                <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between border-t border-white/[0.06] bg-slate-900/80 px-5 py-3 backdrop-blur">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <ImageIcon size={14} />
                    <span>{generated.width} × {generated.height}</span>
                    <span className="text-slate-700">·</span>
                    <span>Seed: {generated.seed}</span>
                    <span className="text-slate-700">·</span>
                    <span>{generated.style}</span>
                    {generated.elapsed && (
                      <>
                        <span className="text-slate-700">·</span>
                        <Clock size={12} />
                        <span>{generated.elapsed}s</span>
                      </>
                    )}
                  </div>
                  <button
                    onClick={handleDownload}
                    className="flex items-center gap-1.5 rounded-lg p-2 text-slate-500 transition hover:bg-white/[0.06] hover:text-slate-300"
                    title="下载图片"
                  >
                    <Download size={16} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {!loading && !error && !generated && (
            <div className="overflow-hidden rounded-2xl border border-dashed border-white/[0.06]">
              <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 bg-white/[0.01]">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.03] ring-1 ring-white/[0.06]">
                  <ImageIcon size={28} className="text-slate-600" />
                </div>
                <p className="text-sm font-medium text-slate-500">输入提示词开始创作</p>
                <p className="text-xs text-slate-600">你的 AI 图像将在这里呈现</p>
              </div>
            </div>
          )}
        </div>

        {/* History Gallery */}
        {history.length > 0 && (
          <div className="mb-16">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-medium uppercase tracking-wider text-slate-400">
                最近生成
              </h3>
              <button
                onClick={() => setHistory([])}
                className="text-xs text-slate-600 transition hover:text-slate-400"
              >
                清空
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {history.map(item => (
                <button
                  key={item.id}
                  onClick={() => handleHistoryClick(item)}
                  className={`group relative overflow-hidden rounded-xl border text-left transition ${
                    generated?.id === item.id
                      ? 'border-violet-500/40 ring-1 ring-violet-500/30'
                      : 'border-white/[0.06] hover:border-white/[0.12]'
                  }`}
                >
                  <div className="aspect-square w-full overflow-hidden bg-white/[0.02]">
                    <img
                      src={item.url}
                      alt={item.prompt}
                      className="h-full w-full object-cover transition group-hover:scale-105"
                      loading="lazy"
                    />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent p-2.5 pt-8">
                    <p className="truncate text-[11px] leading-tight text-white/80">
                      {item.prompt}
                    </p>
                    <span className="mt-1 inline-block rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-slate-400">
                      {item.style}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer className="relative z-10 border-t border-white/[0.06] py-6 text-center text-xs text-slate-600">
        AI Image Gen · Powered by DashScope
      </footer>
    </div>
  )
}

export default App
