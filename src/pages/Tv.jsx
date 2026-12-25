import { useEffect, useMemo, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Maximize2, Volume2 } from 'lucide-react'
import { supabase, useAoVivo, buscarParticipantes, nomeDe } from '../supabaseClient'
import Carta from '../Carta'
import Resenha from '../Resenha'

// Senha exclusiva da TV (diferente da sua senha de admin)
const SENHA_TV = '1234'

// Lista de músicas (coloque os arquivos dentro da pasta public/)
const PLAYLIST = [
  '/natal1.mp3',
  '/natal2.mp3',
  '/natal3.mp3',
]

const buscarEstadoTv = () => supabase.from('tv_estado').select('*').eq('id', 1)
const buscarCartasTv = () =>
  supabase
    .from('cartas')
    .select('id, destinatario_id, remetente, mensagem, modelo, tipo, categoria, foto_url, exibida, aprovada, criado_em, participantes(nome, apelido)')
    .order('criado_em')

// Garante que o AudioContext exista e esteja ativo sempre que precisar tocar um efeito
function garantirAudioCtx(audioCtxRef) {
  if (!audioCtxRef) return null
  if (!audioCtxRef.current) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    audioCtxRef.current = new AudioCtx()
  }
  if (audioCtxRef.current.state === 'suspended') {
    audioCtxRef.current.resume().catch(() => {})
  }
  return audioCtxRef.current
}

// --- EFEITOS SONOROS (Web Audio API, sem precisar de arquivo MP3) ---
function sininho(ctx) {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  ;[0, 0.22, 0.44].forEach((atraso, i) => {
    ;[1, 2.76].forEach((parcial) => {
      const osc = ctx.createOscillator()
      const vol = ctx.createGain()
      const t = ctx.currentTime + atraso
      osc.frequency.value = [1318, 1568, 2093][i] * parcial
      vol.gain.setValueAtTime(0.0001, t)
      vol.gain.exponentialRampToValueAtTime(0.18 / parcial, t + 0.01)
      vol.gain.exponentialRampToValueAtTime(0.0001, t + 1.2)
      osc.connect(vol).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 1.3)
    })
  })
}

function criarRuidoBranco(ctx, duracao) {
  const tamanho = Math.floor(ctx.sampleRate * duracao)
  const buffer = ctx.createBuffer(1, tamanho, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < tamanho; i++) {
    data[i] = Math.random() * 2 - 1
  }
  return buffer
}

function rufarTambores(ctx, duracao = 2.0, intensidadeMax = 0.36) {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})

  const agora = ctx.currentTime
  const intervalo = 0.068
  const totalBatidas = Math.floor(duracao / intervalo)
  const bufferRuido = criarRuidoBranco(ctx, 0.12)

  for (let i = 0; i < totalBatidas; i++) {
    const t = agora + i * intervalo
    const progresso = i / totalBatidas
    const volBatida = (0.06 + progresso * intensidadeMax) * (i % 2 === 0 ? 1 : 0.72)

    const ruido = ctx.createBufferSource()
    ruido.buffer = bufferRuido
    const filtro = ctx.createBiquadFilter()
    filtro.type = 'bandpass'
    filtro.frequency.value = 1800 + progresso * 700
    filtro.Q.value = 1.2

    const gainRuido = ctx.createGain()
    gainRuido.gain.setValueAtTime(0.0001, t)
    gainRuido.gain.exponentialRampToValueAtTime(volBatida, t + 0.006)
    gainRuido.gain.exponentialRampToValueAtTime(0.0001, t + 0.075)

    ruido.connect(filtro).connect(gainRuido).connect(ctx.destination)
    ruido.start(t)
    ruido.stop(t + 0.085)

    const osc = ctx.createOscillator()
    const gainOsc = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(195, t)
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.05)

    gainOsc.gain.setValueAtTime(0.0001, t)
    gainOsc.gain.exponentialRampToValueAtTime(volBatida * 0.65, t + 0.004)
    gainOsc.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)

    osc.connect(gainOsc).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.07)
  }
}

function aplausos(ctx) {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  const agora = ctx.currentTime
  const duracao = 2.6
  const buffer = criarRuidoBranco(ctx, 0.14)

  for (let i = 0; i < 42; i++) {
    const t = agora + Math.random() * duracao
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filtro = ctx.createBiquadFilter()
    filtro.type = 'bandpass'
    filtro.frequency.value = 950 + Math.random() * 1400
    filtro.Q.value = 1.6
    const gain = ctx.createGain()
    const pico = 0.04 + Math.random() * 0.08
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(pico, t + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09 + Math.random() * 0.05)
    src.connect(filtro).connect(gain).connect(ctx.destination)
    src.start(t)
    src.stop(t + 0.15)
  }
}

function buzina(ctx) {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  const agora = ctx.currentTime
  ;[0, 0.28].forEach((atraso) => {
    const t = agora + atraso
    ;[340, 425].forEach((freq) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(freq, t)
      const filtro = ctx.createBiquadFilter()
      filtro.type = 'lowpass'
      filtro.frequency.value = 1400
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.14, t + 0.02)
      gain.gain.setValueAtTime(0.12, t + 0.18)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24)
      osc.connect(filtro).connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.26)
    })
  })
}

function impactoPodio(ctx, nivel = 3) {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  const agora = ctx.currentTime

  const bumbo = ctx.createOscillator()
  const gainBumbo = ctx.createGain()
  bumbo.type = 'sine'
  bumbo.frequency.setValueAtTime(nivel === 1 ? 150 : 120, agora)
  bumbo.frequency.exponentialRampToValueAtTime(42, agora + 0.35)
  gainBumbo.gain.setValueAtTime(0.0001, agora)
  gainBumbo.gain.exponentialRampToValueAtTime(nivel === 1 ? 0.58 : 0.42, agora + 0.01)
  gainBumbo.gain.exponentialRampToValueAtTime(0.0001, agora + 0.55)
  bumbo.connect(gainBumbo).connect(ctx.destination)
  bumbo.start(agora)
  bumbo.stop(agora + 0.6)

  const bufferPrato = criarRuidoBranco(ctx, nivel === 1 ? 1.8 : 0.9)
  const prato = ctx.createBufferSource()
  prato.buffer = bufferPrato
  const filtroPrato = ctx.createBiquadFilter()
  filtroPrato.type = 'highpass'
  filtroPrato.frequency.value = 3500
  const gainPrato = ctx.createGain()
  gainPrato.gain.setValueAtTime(0.0001, agora)
  gainPrato.gain.exponentialRampToValueAtTime(nivel === 1 ? 0.24 : 0.14, agora + 0.015)
  gainPrato.gain.exponentialRampToValueAtTime(0.0001, agora + (nivel === 1 ? 1.7 : 0.85))
  prato.connect(filtroPrato).connect(gainPrato).connect(ctx.destination)
  prato.start(agora)
  prato.stop(agora + (nivel === 1 ? 1.8 : 0.9))

  const notas =
    nivel === 1
      ? [523.25, 659.25, 783.99, 1046.5]
      : nivel === 2
        ? [440, 554.37, 659.25]
        : [392, 493.88, 587.33]

  notas.forEach((freq, idx) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const t = agora + idx * 0.055
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(nivel === 1 ? 0.18 : 0.12, t + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (nivel === 1 ? 1.4 : 0.8))
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + (nivel === 1 ? 1.45 : 0.85))
  })
}

function ReacoesFlutuantes({ reacoes }) {
  if (!reacoes.length) return null
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <style>{`
        @keyframes reacao-subir {
          0% { transform: translateY(0) scale(0.7); opacity: 0; }
          15% { opacity: 1; transform: translateY(-10vh) scale(1.15); }
          85% { opacity: 0.9; }
          100% { transform: translateY(-88vh) scale(1); opacity: 0; }
        }
      `}</style>
      {reacoes.map((r) => (
        <span
          key={r.id}
          className="fixed bottom-4 select-none drop-shadow-2xl"
          style={{
            left: `${r.left}%`,
            fontSize: `${r.tamanho}rem`,
            animation: `reacao-subir ${r.duracao}s ease-out forwards`,
          }}
        >
          {r.emoji}
        </span>
      ))}
    </div>
  )
}

function Neve() {
  const flocos = useMemo(
    () =>
      Array.from({ length: 45 }, () => ({
        left: `${Math.random() * 100}%`,
        fontSize: 8 + Math.random() * 16,
        opacity: 0.2 + Math.random() * 0.5,
        animationDuration: `${8 + Math.random() * 12}s`,
        animationDelay: `-${Math.random() * 20}s`,
      })),
    []
  )
  return (
    <div aria-hidden className="pointer-events-none">
      {flocos.map((s, i) => (
        <span key={i} className="floco" style={s}>
          ❄
        </span>
      ))}
    </div>
  )
}

function Faiscas() {
  const particulas = useMemo(
    () =>
      Array.from({ length: 32 }, (_, i) => ({
        left: `${Math.random() * 100}%`,
        size: 3 + Math.random() * 6,
        cor: i % 2 === 0 ? '#facc15' : i % 3 === 0 ? '#fb7185' : '#a855f7',
        duracao: `${3 + Math.random() * 4}s`,
        delay: `-${Math.random() * 5}s`,
      })),
    []
  )
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <style>{`
        @keyframes faisca-subir {
          0% { transform: translateY(105vh) scale(0.6); opacity: 0; }
          20% { opacity: 0.9; }
          80% { opacity: 0.7; }
          100% { transform: translateY(-10vh) scale(1.2); opacity: 0; }
        }
      `}</style>
      {particulas.map((p, i) => (
        <span
          key={i}
          className="absolute rounded-full blur-[1px]"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            backgroundColor: p.cor,
            animation: `faisca-subir ${p.duracao} linear ${p.delay} infinite`,
          }}
        />
      ))}
    </div>
  )
}

function Confetes({ quantidade = 50, intenso = false }) {
  const pecas = useMemo(() => {
    const cores = intenso
      ? ['#facc15', '#fbbf24', '#f59e0b', '#dc2626', '#16a34a', '#ffffff', '#a855f7']
      : ['#facc15', '#dc2626', '#16a34a', '#ffffff', '#f59e0b']
    return Array.from({ length: quantidade }, (_, i) => ({
      left: `${Math.random() * 100}%`,
      backgroundColor: cores[i % cores.length],
      width: `${(intenso ? 7 : 6) + Math.random() * 9}px`,
      height: `${(intenso ? 12 : 10) + Math.random() * 12}px`,
      animationDuration: `${(intenso ? 1.9 : 2.2) + Math.random() * 2.5}s`,
      animationDelay: `${Math.random() * 0.5}s`,
      transform: `rotate(${Math.random() * 360}deg)`,
    }))
  }, [quantidade, intenso])
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      <style>{`
        @keyframes confete-cair {
          0% { transform: translateY(-10vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(110vh) rotate(720deg); opacity: 0.15; }
        }
      `}</style>
      {pecas.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 rounded-sm"
          style={{
            left: p.left,
            backgroundColor: p.backgroundColor,
            width: p.width,
            height: p.height,
            animation: `confete-cair ${p.animationDuration} linear ${p.animationDelay} forwards`,
          }}
        />
      ))}
    </div>
  )
}

// --- TELÃO DE ESPERA VIVO ---
function TelaEsperaViva({ cartas, botoesDiscretos, reacoes }) {
  const [slide, setSlide] = useState(0)

  const totalCartinhas = cartas.filter((c) => c.tipo !== 'resenha').length
  const totalResenhas = cartas.filter((c) => c.tipo === 'resenha').length

  useEffect(() => {
    const timer = setInterval(() => {
      setSlide((s) => (s + 1) % 3)
    }, 7000)
    return () => clearInterval(timer)
  }, [])

  return (
    <main className="relative flex h-screen flex-col items-center justify-center overflow-hidden p-6 text-center">
      <Neve />
      <ReacoesFlutuantes reacoes={reacoes} />

      <div className="relative z-10 max-w-4xl space-y-6 transition-all duration-500">
        {slide === 0 && (
          <div className="space-y-5">
            <p className="text-7xl">🎄</p>
            <h1 className="font-titulo text-6xl text-ouro md:text-8xl">Feliz Natal, Família!</h1>
            <p className="text-2xl text-neve/85">Já já teremos mais cartinhas e resenhas…</p>
          </div>
        )}

        {slide === 1 && (
          <div className="space-y-6">
            <p className="text-xs font-black uppercase tracking-[0.35em] text-ouro/85">
              📊 Placar da Noite
            </p>
            <div className="flex flex-wrap items-center justify-center gap-6">
              <div className="min-w-[210px] rounded-3xl border border-ouro/40 bg-black/35 px-8 py-6 backdrop-blur">
                <p className="text-5xl font-black text-ouro">{totalCartinhas}</p>
                <p className="mt-1 text-sm font-bold uppercase tracking-widest text-neve/80">
                  {totalCartinhas === 1 ? 'Cartinha' : 'Cartinhas'}
                </p>
              </div>
              <div className="min-w-[210px] rounded-3xl border border-amber-400/40 bg-purple-950/45 px-8 py-6 backdrop-blur">
                <p className="text-5xl font-black text-amber-300">{totalResenhas}</p>
                <p className="mt-1 text-sm font-bold uppercase tracking-widest text-purple-100/80">
                  {totalResenhas === 1 ? 'Resenha' : 'Resenhas'}
                </p>
              </div>
            </div>
          </div>
        )}

        {slide === 2 && (
          <div className="space-y-4">
            <p className="text-6xl">📱✨</p>
            <h2 className="font-titulo text-5xl text-ouro md:text-7xl">Mande a sua agora!</h2>
            <p className="text-xl text-neve/85 md:text-2xl">
              Escaneie o QR Code no canto da tela e reaja ao vivo com emojis!
            </p>
          </div>
        )}

        <div className="flex justify-center gap-2 pt-2">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all ${
                slide === i ? 'w-8 bg-ouro' : 'w-2 bg-white/30'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="fixed bottom-4 left-4 z-30 flex items-center gap-3 rounded-2xl border border-ouro/40 bg-black/50 p-2.5 pr-4 backdrop-blur">
        <div className="rounded-lg bg-white p-1">
          <QRCodeSVG value={`${window.location.origin}/enviar`} size={64} marginSize={1} />
        </div>
        <div className="text-left text-xs leading-tight text-neve/90">
          <p className="font-black text-ouro">Envie sua carta</p>
          <p className="text-[11px] opacity-80">ou reaja ao vivo!</p>
        </div>
      </div>

      {botoesDiscretos}
    </main>
  )
}

// --- TELA EXCLUSIVA DA RESENHA: O ALVO DA NOITE ---
function TelaAlvoResenha({ filtradas, participantes, botoesDiscretos, audioCtx, reacoes }) {
  const [etapa, setEtapa] = useState(0)

  const { top3, resto } = useMemo(() => {
    const contagem = {}
    for (const c of filtradas) {
      contagem[c.destinatario_id] = (contagem[c.destinatario_id] || 0) + 1
    }
    const ranking = participantes
      .map((p) => ({ ...p, total: contagem[p.id] || 0 }))
      .filter((p) => p.total > 0)
      .sort((a, b) => b.total - a.total)
    return {
      top3: ranking.slice(0, 3),
      resto: ranking.slice(3),
    }
  }, [filtradas, participantes])

  useEffect(() => {
    setEtapa(0)
  }, [filtradas.length])

  useEffect(() => {
    const tempos = [
      setTimeout(() => setEtapa(1), 2200),
      setTimeout(() => setEtapa(2), 5400),
      setTimeout(() => setEtapa(3), 7600),
      setTimeout(() => setEtapa(4), 11000),
      setTimeout(() => setEtapa(5), 14800),
    ]
    return () => tempos.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    const ctx = garantirAudioCtx(audioCtx)
    if (!ctx) return
    if (etapa === 0) rufarTambores(ctx, 2.0, 0.28)
    else if (etapa === 1) impactoPodio(ctx, 3)
    else if (etapa === 2) rufarTambores(ctx, 2.0, 0.34)
    else if (etapa === 3) impactoPodio(ctx, 2)
    else if (etapa === 4) rufarTambores(ctx, 3.6, 0.42)
    else if (etapa === 5) impactoPodio(ctx, 1)
  }, [etapa, audioCtx])

  const p1 = top3[0]
  const p2 = top3[1]
  const p3 = top3[2]

  const textoDiferenca = (pessoa) => {
    if (!p1 || !pessoa) return ''
    const diff = p1.total - pessoa.total
    if (diff === 0) return 'Empatou com o 1º lugar — passou no limite!'
    if (diff === 1) return 'Escapou do topo por APENAS 1 zoeira!'
    return `Escapou de ser o mais zoado por ${diff} zoeiras!`
  }

  const unidade = (n) => (n === 1 ? 'zoeira' : 'zoeiras')

  const bannerTexto =
    etapa === 0
      ? 'Calculando quem levou mais zoeiras hoje…'
      : etapa === 2
        ? 'Quem passou raspando e quase foi o alvo supremo?'
        : etapa === 4
          ? 'RUFEM OS TAMBORES… QUEM É A PESSOA MAIS ZOADA DA NOITE?!'
          : null

  return (
    <main
      className="relative flex h-screen flex-col items-center justify-between overflow-hidden px-4 py-6 text-center"
      style={{
        background:
          'radial-gradient(circle at 50% 38%, rgba(168,85,247,0.32) 0%, rgba(24,10,36,0.98) 55%, #09040f 100%)',
      }}
    >
      <Faiscas />
      <ReacoesFlutuantes reacoes={reacoes} />
      {etapa >= 5 && <Confetes key="conf-alvo-ouro" quantidade={110} intenso />}
      {etapa === 3 && <Confetes key="conf-alvo-prata" quantidade={40} />}
      {etapa === 1 && <Confetes key="conf-alvo-bronze" quantidade={30} />}

      <div className="relative z-10 max-w-4xl space-y-1">
        <p className="text-xs font-black uppercase tracking-[0.35em] text-amber-300">
          🎯 Ranking Oficial da Zoeira • 2026
        </p>
        <h1 className="font-titulo text-4xl leading-tight text-amber-300 drop-shadow md:text-6xl">
          O Alvo da Noite
        </h1>
        <p className="text-sm text-purple-100/80 md:text-base">
          {filtradas.length === 1
            ? '1 zoeira registrada na roda até agora'
            : `${filtradas.length} zoeiras registradas na roda até agora`}
        </p>
      </div>

      <div className="relative z-10 flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-5 py-2">
        {bannerTexto && (
          <div className="podio-suspense rounded-2xl border border-amber-400/60 bg-black/55 px-6 py-2.5 backdrop-blur">
            <p className="text-base font-extrabold tracking-wide text-amber-300 md:text-xl">
              {bannerTexto}
            </p>
          </div>
        )}

        {p1 && etapa >= 5 ? (
          <div className="podio-revelar relative flex w-full max-w-xl flex-col items-center rounded-[2.2rem] border-4 border-amber-400 bg-gradient-to-b from-purple-900/85 via-fuchsia-950/85 to-black/90 px-8 py-7 shadow-[0_0_80px_rgba(250,204,21,0.35)] backdrop-blur">
            <div className="absolute -top-7 flex h-14 w-14 items-center justify-center rounded-full border-4 border-amber-400 bg-purple-950 text-3xl shadow-xl">
              🎯
            </div>
            <p className="mt-4 text-xs font-black uppercase tracking-[0.28em] text-amber-300">
              👑 A Pessoa Mais Zoada da Noite
            </p>
            <h2 className="mt-2 text-5xl font-black tracking-tight text-white drop-shadow md:text-6xl">
              {nomeDe(p1)}
            </h2>
            <p className="mt-2 text-sm font-medium text-purple-100 md:text-base">
              Blindagem ZERO! Sobreviveu ao foco total da família e segue rindo.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-7 py-2.5 text-2xl font-black text-purple-950 shadow-lg">
              🔥 {p1.total} {unidade(p1.total)}
            </div>
          </div>
        ) : (
          <div className="flex h-56 w-full max-w-xl flex-col items-center justify-center rounded-[2.2rem] border-2 border-dashed border-amber-400/50 bg-purple-950/40 px-8 backdrop-blur">
            <span className={`text-7xl ${etapa === 4 ? 'podio-suspense' : 'opacity-60'}`}>
              {etapa === 4 ? '🎯' : '🥁'}
            </span>
            <p className="mt-3 text-sm font-black uppercase tracking-[0.22em] text-amber-300/90">
              {p1 ? 'Revelando o alvo supremo…' : 'Nenhuma zoeira registrada ainda'}
            </p>
          </div>
        )}

        <div className="grid w-full max-w-4xl grid-cols-1 gap-3 md:grid-cols-2">
          {p2 ? (
            etapa >= 3 ? (
              <div className="podio-revelar flex items-center justify-between gap-4 rounded-2xl border-2 border-fuchsia-400/70 bg-black/55 px-5 py-3.5 text-left shadow-xl backdrop-blur">
                <div className="min-w-0">
                  <p className="text-[11px] font-black uppercase tracking-widest text-fuchsia-300">
                    😅 2º Lugar • Quase foi o alvo
                  </p>
                  <p className="truncate text-2xl font-black text-white">{nomeDe(p2)}</p>
                  <p className="mt-0.5 text-xs font-semibold text-amber-300">
                    {textoDiferenca(p2)}
                  </p>
                </div>
                <div className="shrink-0 rounded-xl bg-fuchsia-500/25 px-3.5 py-2 text-center">
                  <p className="text-lg font-black text-fuchsia-200">{p2.total}</p>
                  <p className="text-[10px] font-bold uppercase text-fuchsia-200/80">
                    {unidade(p2.total)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center rounded-2xl border border-dashed border-fuchsia-400/35 bg-white/5 px-5 py-4 text-sm font-bold text-fuchsia-200/60">
                {etapa === 2 ? '❓ Revelando quem escapou por pouco…' : '2º Lugar • Aguarde'}
              </div>
            )
          ) : null}

          {p3 ? (
            etapa >= 1 ? (
              <div className="podio-revelar flex items-center justify-between gap-4 rounded-2xl border-2 border-purple-400/60 bg-black/55 px-5 py-3.5 text-left shadow-xl backdrop-blur">
                <div className="min-w-0">
                  <p className="text-[11px] font-black uppercase tracking-widest text-purple-300">
                    🛡️ 3º Lugar • Passou raspando
                  </p>
                  <p className="truncate text-2xl font-black text-white">{nomeDe(p3)}</p>
                  <p className="mt-0.5 text-xs font-semibold text-amber-300">
                    {textoDiferenca(p3)}
                  </p>
                </div>
                <div className="shrink-0 rounded-xl bg-purple-500/25 px-3.5 py-2 text-center">
                  <p className="text-lg font-black text-purple-200">{p3.total}</p>
                  <p className="text-[10px] font-bold uppercase text-purple-200/80">
                    {unidade(p3.total)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center rounded-2xl border border-dashed border-purple-400/35 bg-white/5 px-5 py-4 text-sm font-bold text-purple-200/60">
                {etapa === 0 ? '❓ Preparando o 3º lugar…' : '3º Lugar • Aguarde'}
              </div>
            )
          ) : null}
        </div>

        {etapa >= 5 && resto.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {resto.map((p, i) => (
              <span
                key={p.id}
                className="rounded-full border border-purple-400/30 bg-black/45 px-4 py-1 text-xs text-purple-100 backdrop-blur md:text-sm"
              >
                #{i + 4} <b>{nomeDe(p)}</b> · {p.total}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 opacity-40 transition hover:opacity-100">
        {etapa < 5 ? (
          <button
            onClick={() => {
              garantirAudioCtx(audioCtx)
              setEtapa((e) => Math.min(5, e + 1))
            }}
            className="botao bg-black/50 px-3 py-1.5 text-xs text-neve backdrop-blur"
          >
            Avançar
          </button>
        ) : (
          <button
            onClick={() => {
              garantirAudioCtx(audioCtx)
              setEtapa(0)
            }}
            className="botao bg-black/50 px-3 py-1.5 text-xs text-neve backdrop-blur"
          >
            Repetir suspense
          </button>
        )}
      </div>

      {botoesDiscretos}
    </main>
  )
}

// --- TELA DAS CARTINHAS: PÓDIO DO CORREIO DE NATAL ---
function TelaPodio({ ehResenha, filtradas, participantes, botoesDiscretos, audioCtx, reacoes }) {
  if (ehResenha) {
    return (
      <TelaAlvoResenha
        filtradas={filtradas}
        participantes={participantes}
        botoesDiscretos={botoesDiscretos}
        audioCtx={audioCtx}
        reacoes={reacoes}
      />
    )
  }

  return (
    <TelaPodioCartas
      filtradas={filtradas}
      participantes={participantes}
      botoesDiscretos={botoesDiscretos}
      audioCtx={audioCtx}
      reacoes={reacoes}
    />
  )
}

function TelaPodioCartas({ filtradas, participantes, botoesDiscretos, audioCtx, reacoes }) {
  const [etapa, setEtapa] = useState(0)

  const { top3, resto } = useMemo(() => {
    const contagem = {}
    for (const c of filtradas) {
      contagem[c.destinatario_id] = (contagem[c.destinatario_id] || 0) + 1
    }
    const ranking = participantes
      .map((p) => ({ ...p, total: contagem[p.id] || 0 }))
      .filter((p) => p.total > 0)
      .sort((a, b) => b.total - a.total)
    return {
      top3: ranking.slice(0, 3),
      resto: ranking.slice(3),
    }
  }, [filtradas, participantes])

  useEffect(() => {
    setEtapa(0)
  }, [filtradas.length])

  useEffect(() => {
    const tempos = [
      setTimeout(() => setEtapa(1), 2200),
      setTimeout(() => setEtapa(2), 5400),
      setTimeout(() => setEtapa(3), 7600),
      setTimeout(() => setEtapa(4), 11000),
      setTimeout(() => setEtapa(5), 14800),
    ]
    return () => tempos.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    const ctx = garantirAudioCtx(audioCtx)
    if (!ctx) return
    if (etapa === 0) rufarTambores(ctx, 2.0, 0.28)
    else if (etapa === 1) impactoPodio(ctx, 3)
    else if (etapa === 2) rufarTambores(ctx, 2.0, 0.34)
    else if (etapa === 3) impactoPodio(ctx, 2)
    else if (etapa === 4) rufarTambores(ctx, 3.6, 0.42)
    else if (etapa === 5) impactoPodio(ctx, 1)
  }, [etapa, audioCtx])

  const p1 = top3[0]
  const p2 = top3[1]
  const p3 = top3[2]

  const bannerTexto =
    etapa === 0
      ? 'Preparando os resultados… quem conquistou mais corações?'
      : etapa === 2
        ? 'E agora… quem leva a prata no coração da família?'
        : etapa === 4
          ? 'O MOMENTO MAIS ESPERADO… QUEM É O MAIS QUERIDO(A) DA NOITE?!'
          : null

  const unidade = (n) => (n === 1 ? 'cartinha' : 'cartinhas')

  return (
    <main className="relative flex h-screen flex-col items-center justify-between overflow-hidden px-4 py-6 text-center">
      <Neve />
      <ReacoesFlutuantes reacoes={reacoes} />
      {etapa >= 5 && <Confetes key="conf-ouro-cartas" quantidade={110} intenso />}
      {etapa === 3 && <Confetes key="conf-prata-cartas" quantidade={40} />}
      {etapa === 1 && <Confetes key="conf-bronze-cartas" quantidade={30} />}

      <div className="relative z-10 max-w-4xl space-y-1">
        <p className="text-xs font-extrabold uppercase tracking-[0.35em] text-ouro/90">
          ✨ Cerimônia de Premiação • 2026
        </p>
        <h1 className="font-titulo text-4xl leading-tight text-ouro md:text-6xl">
          Pódio do Correio de Natal
        </h1>
        <p className="text-sm text-neve/80 md:text-base">
          {filtradas.length === 1
            ? '1 cartinha cheia de carinho trocada esta noite'
            : `${filtradas.length} cartinhas cheias de carinho trocadas esta noite`}
        </p>
      </div>

      <div className="relative z-10 flex w-full max-w-5xl flex-1 flex-col items-center justify-end gap-5 pb-2">
        {bannerTexto && (
          <div className="podio-suspense rounded-2xl border border-ouro/50 bg-black/45 px-6 py-3 backdrop-blur">
            <p className="text-lg font-extrabold tracking-wide text-ouro md:text-2xl">
              {bannerTexto}
            </p>
          </div>
        )}

        <div className="grid w-full grid-cols-1 items-end gap-4 md:grid-cols-3 md:gap-5">
          <div className="order-2 md:order-1">
            {p2 && etapa >= 3 ? (
              <div className="podio-revelar flex flex-col items-center rounded-3xl border-2 border-slate-200/70 bg-gradient-to-b from-slate-200/25 via-slate-500/15 to-black/50 p-5 shadow-2xl backdrop-blur md:min-h-[260px] md:justify-between">
                <div className="text-center">
                  <div className="text-5xl">🥈</div>
                  <p className="mt-1 text-[11px] font-black uppercase tracking-widest text-slate-200">
                    🥈 CORAÇÃO DE OURO
                  </p>
                  <p className="mt-2 text-2xl font-black text-white md:text-3xl">{nomeDe(p2)}</p>
                  <p className="mt-1 text-xs text-slate-200/85">
                    Espalhou alegria e carinho por toda a sala.
                  </p>
                </div>
                <div className="mt-4 w-full rounded-xl bg-slate-200/20 py-2 text-lg font-extrabold text-slate-100">
                  {p2.total} {unidade(p2.total)}
                </div>
              </div>
            ) : (
              <div className="flex min-h-[200px] flex-col items-center justify-center rounded-3xl border border-dashed border-white/25 bg-white/5 p-5 md:min-h-[260px]">
                <span className={`text-5xl ${etapa === 2 ? 'podio-suspense' : 'opacity-40'}`}>
                  {etapa === 2 ? '❓' : '🥈'}
                </span>
                <p className="mt-2 text-xs font-bold uppercase tracking-widest text-white/50">
                  2º Lugar
                </p>
              </div>
            )}
          </div>

          <div className="order-1 md:order-2">
            {p1 && etapa >= 5 ? (
              <div className="podio-revelar podio-ouro-vivo flex flex-col items-center rounded-3xl border-4 border-ouro bg-gradient-to-b from-amber-300/35 via-yellow-600/20 to-black/60 p-6 shadow-2xl backdrop-blur md:min-h-[340px] md:justify-between">
                <div className="text-center">
                  <div className="text-6xl">🏆</div>
                  <p className="mt-1 text-xs font-black uppercase tracking-widest text-ouro">
                    👑 MAIS QUERIDO(A) DA NOITE
                  </p>
                  <p className="mt-2 text-3xl font-black text-white md:text-4xl">{nomeDe(p1)}</p>
                  <p className="mt-2 text-sm font-medium text-amber-100">
                    O coração favorito deste Natal!
                  </p>
                </div>
                <div className="mt-5 w-full rounded-xl bg-ouro py-2.5 text-xl font-black text-noite shadow-lg">
                  {p1.total} {unidade(p1.total)}
                </div>
              </div>
            ) : (
              <div className="flex min-h-[230px] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-ouro/40 bg-ouro/10 p-6 md:min-h-[340px]">
                <span className={`text-6xl ${etapa === 4 ? 'podio-suspense' : 'opacity-50'}`}>
                  {etapa === 4 ? '🥁' : '👑'}
                </span>
                <p className="mt-3 text-xs font-black uppercase tracking-[0.2em] text-ouro/80">
                  1º Lugar • Aguarde
                </p>
              </div>
            )}
          </div>

          <div className="order-3">
            {p3 && etapa >= 1 ? (
              <div className="podio-revelar flex flex-col items-center rounded-3xl border-2 border-amber-600/70 bg-gradient-to-b from-amber-700/30 via-orange-950/30 to-black/50 p-5 shadow-2xl backdrop-blur md:min-h-[225px] md:justify-between">
                <div className="text-center">
                  <div className="text-4xl">🥉</div>
                  <p className="mt-1 text-[11px] font-black uppercase tracking-widest text-amber-300">
                    🥉 SORRISO DA FAMÍLIA
                  </p>
                  <p className="mt-2 text-2xl font-black text-white">{nomeDe(p3)}</p>
                  <p className="mt-1 text-xs text-amber-100/80">
                    Conquistou mensagens especiais demais!
                  </p>
                </div>
                <div className="mt-4 w-full rounded-xl bg-amber-600/30 py-2 text-base font-extrabold text-amber-200">
                  {p3.total} {unidade(p3.total)}
                </div>
              </div>
            ) : (
              <div className="flex min-h-[180px] flex-col items-center justify-center rounded-3xl border border-dashed border-white/25 bg-white/5 p-5 md:min-h-[225px]">
                <span className={`text-4xl ${etapa === 0 ? 'podio-suspense' : 'opacity-40'}`}>
                  {etapa === 0 ? '✨' : '🥉'}
                </span>
                <p className="mt-2 text-xs font-bold uppercase tracking-widest text-white/50">
                  3º Lugar
                </p>
              </div>
            )}
          </div>
        </div>

        {etapa >= 5 && resto.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {resto.map((p, i) => (
              <span
                key={p.id}
                className="rounded-full border border-white/15 bg-black/35 px-4 py-1 text-xs backdrop-blur md:text-sm"
              >
                #{i + 4} <b>{nomeDe(p)}</b> · {p.total}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 opacity-40 transition hover:opacity-100">
        {etapa < 5 ? (
          <button
            onClick={() => {
              garantirAudioCtx(audioCtx)
              setEtapa((e) => Math.min(5, e + 1))
            }}
            className="botao bg-black/50 px-3 py-1.5 text-xs text-neve backdrop-blur"
          >
            Avançar
          </button>
        ) : (
          <button
            onClick={() => {
              garantirAudioCtx(audioCtx)
              setEtapa(0)
            }}
            className="botao bg-black/50 px-3 py-1.5 text-xs text-neve backdrop-blur"
          >
            Repetir suspense
          </button>
        )}
      </div>

      {botoesDiscretos}
    </main>
  )
}

export default function Tv() {
  const [liberado, setLiberado] = useState(
    () => sessionStorage.getItem('correio_tv_ok') === '1'
  )
  const [pin, setPin] = useState('')
  const [erroPin, setErroPin] = useState('')

  function entrar(e) {
    e.preventDefault()
    if (pin === SENHA_TV) {
      sessionStorage.setItem('correio_tv_ok', '1')
      setLiberado(true)
    } else {
      setErroPin('Senha incorreta.')
    }
  }

  if (!liberado) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden p-4">
        <Neve />
        <form
          onSubmit={entrar}
          className="relative z-10 w-full max-w-xs space-y-4 rounded-3xl border border-ouro/30 bg-black/30 p-7 text-center shadow-2xl backdrop-blur"
        >
          <p className="text-4xl">📺</p>
          <h1 className="font-titulo text-3xl text-ouro">Modo TV</h1>
          <p className="text-xs text-neve/75">Digite a senha de exibição para conectar ao painel.</p>
          <input
            type="password"
            autoFocus
            className="campo text-center text-lg tracking-widest"
            placeholder="Senha"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
          {erroPin && <p className="text-xs font-bold text-red-400">{erroPin}</p>}
          <button className="botao w-full justify-center bg-baga text-neve">Conectar TV</button>
        </form>
      </main>
    )
  }

  return <TelaTv />
}

function TelaTv() {
  const estados = useAoVivo('tv_estado', buscarEstadoTv) || []
  const participantes = useAoVivo('participantes', buscarParticipantes) || []
  const cartas = useAoVivo('cartas', buscarCartasTv) || []

  const estado = estados[0] || {
    tela: 'espera',
    carta_id: null,
    aba: 'carta',
    musica_ligada: false,
    volume: 0.25,
    sininho_tick: 0,
  }

  const audioCtx = useRef(null)
  const musicaAudio = useRef(null)
  const faixaAtualRef = useRef(0)
  const telaAtualRef = useRef(estado.tela)
  const [audioAtivado, setAudioAtivado] = useState(false)
  const [reacoes, setReacoes] = useState([])
  const ultimoTick = useRef(estado.sininho_tick)

  telaAtualRef.current = estado.tela

  function iniciarPlayerPlaylist() {
    if (musicaAudio.current) return musicaAudio.current
    const audio = new Audio(PLAYLIST[faixaAtualRef.current])
    audio.loop = false
    audio.addEventListener('ended', () => {
      faixaAtualRef.current = (faixaAtualRef.current + 1) % PLAYLIST.length
      const novaFaixa = PLAYLIST[faixaAtualRef.current]
      audio.src = novaFaixa
      audio.load()
      audio.play().catch((err) => {
        console.error('Erro ao tocar', novaFaixa, err)
      })
    })
    musicaAudio.current = audio
    return audio
  }

  function aplicarAudio(ligada, volumeBase, tela) {
    const audio = iniciarPlayerPlaylist()
    const base = Math.max(0, Math.min(1, Number(volumeBase ?? 0.25)))
    const reduzir = tela === 'ranking' || tela === 'carta'
    audio.volume = reduzir ? base * 0.15 : base

    if (ligada) {
      audio.play().catch(() => {})
    } else {
      audio.pause()
    }
  }

  function ativarAudioTv() {
    garantirAudioCtx(audioCtx)
    setAudioAtivado(true)
    aplicarAudio(estado.musica_ligada, estado.volume, estado.tela)
  }

  useEffect(() => {
    aplicarAudio(estado.musica_ligada, estado.volume, estado.tela)
  }, [estado.musica_ligada, estado.volume, estado.tela])

  // Canal de broadcast ultra-rápido: áudio + pular música + soundboard + reações ao vivo
  useEffect(() => {
    const canal = supabase
      .channel('tv-controle-rapido')
      .on('broadcast', { event: 'audio' }, ({ payload }) => {
        if (!payload) return
        aplicarAudio(payload.musica_ligada, payload.volume, payload.tela ?? telaAtualRef.current)
      })
      .on('broadcast', { event: 'proxima_musica' }, () => {
        const audio = iniciarPlayerPlaylist()
        faixaAtualRef.current = (faixaAtualRef.current + 1) % PLAYLIST.length
        const novaFaixa = PLAYLIST[faixaAtualRef.current]
        audio.src = novaFaixa
        audio.load()
        audio.play().catch((err) => {
          console.error('Erro ao tocar', novaFaixa, err)
        })
      })
      .on('broadcast', { event: 'som' }, ({ payload }) => {
        const ctx = garantirAudioCtx(audioCtx)
        if (!ctx || !payload?.tipo) return
        if (payload.tipo === 'sininho') sininho(ctx)
        else if (payload.tipo === 'tambores') rufarTambores(ctx, 2.2, 0.36)
        else if (payload.tipo === 'aplausos') aplausos(ctx)
        else if (payload.tipo === 'buzina') buzina(ctx)
      })
      .on('broadcast', { event: 'reacao' }, ({ payload }) => {
        if (!payload?.emoji) return
        const id = `${Date.now()}-${Math.random()}`
        const nova = {
          id,
          emoji: payload.emoji,
          left: 10 + Math.random() * 80,
          tamanho: 2.2 + Math.random() * 1.6,
          duracao: 3 + Math.random() * 1.5,
        }
        setReacoes((prev) => [...prev.slice(-24), nova])
        setTimeout(() => {
          setReacoes((prev) => prev.filter((r) => r.id !== id))
        }, 4800)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(canal)
      musicaAudio.current?.pause()
    }
  }, [])

  useEffect(() => {
    if (estado.sininho_tick && estado.sininho_tick !== ultimoTick.current) {
      ultimoTick.current = estado.sininho_tick
      const ctx = garantirAudioCtx(audioCtx)
      if (ctx) sininho(ctx)
    }
  }, [estado.sininho_tick])

  function entrarTelaCheia() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {})
    } else {
      document.exitFullscreen?.().catch(() => {})
    }
  }

  const botoesDiscretos = (
    <div
      className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 transition ${
        audioAtivado ? 'opacity-20 hover:opacity-100' : 'opacity-95'
      }`}
    >
      {!audioAtivado && (
        <button
          onClick={ativarAudioTv}
          className="botao bg-ouro px-3 py-1.5 text-xs font-extrabold text-noite shadow-lg"
        >
          <Volume2 size={15} /> Liberar áudio
        </button>
      )}
      <button onClick={entrarTelaCheia} className="botao bg-black/50 p-2 text-neve backdrop-blur" title="Tela cheia">
        <Maximize2 size={16} />
      </button>
    </div>
  )

  if (estado.tela === 'qr') {
    return (
      <main className="relative flex h-screen flex-col items-center justify-center overflow-hidden p-[3vh]">
        <Neve />
        <ReacoesFlutuantes reacoes={reacoes} />
        <div className="relative z-10 grid w-full max-w-7xl grid-cols-1 items-center gap-[5vw] md:grid-cols-[auto_1fr]">
          <div className="mx-auto rounded-3xl border-[1.5vh] border-baga bg-white p-[3vh] shadow-2xl">
            <QRCodeSVG
              value={`${window.location.origin}/enviar`}
              size={512}
              marginSize={1}
              style={{ width: '56vh', height: '56vh', maxWidth: '75vw', maxHeight: '75vw' }}
            />
          </div>
          <div className="space-y-[2.5vh] text-center md:text-left">
            <h1 className="font-titulo text-[8vh] leading-none text-ouro md:text-[10vh]">
              Correio Elegante de Natal
            </h1>
            <p className="text-[3vh] md:text-[3.5vh]">
              Aponte a câmera do celular, coloque seu nome e mande sua cartinha ou resenha.
            </p>
            <p className="text-[5vh] font-extrabold md:text-[6vh]">
              {cartas.length} {cartas.length === 1 ? 'mensagem enviada!' : 'mensagens enviadas!'}
            </p>
            <ul className="flex max-h-[24vh] flex-wrap justify-center gap-2 overflow-hidden text-[2.4vh] md:justify-start">
              {participantes.map((p) => (
                <li key={p.id} className="rounded-full bg-white/10 px-4 py-1">
                  {nomeDe(p)}
                </li>
              ))}
            </ul>
          </div>
        </div>
        {botoesDiscretos}
      </main>
    )
  }

  if (estado.tela === 'ranking') {
    const ehResenha = estado.aba === 'resenha'
    const filtradas = cartas.filter((c) => (ehResenha ? c.tipo === 'resenha' : c.tipo !== 'resenha'))
    return (
      <TelaPodio
        ehResenha={ehResenha}
        filtradas={filtradas}
        participantes={participantes}
        botoesDiscretos={botoesDiscretos}
        audioCtx={audioCtx}
        reacoes={reacoes}
      />
    )
  }

  if (estado.tela === 'carta' && estado.carta_id) {
    const cartaAtual = cartas.find((c) => String(c.id) === String(estado.carta_id))
    if (cartaAtual) {
      const ehResenhaAtual = cartaAtual.tipo === 'resenha'
      const chaveAnim = `${cartaAtual.id}-${estado.atualizado_em || ''}`
      const len = cartaAtual.mensagem.length
      const temFoto = Boolean(cartaAtual.foto_url)

      const tamanho = temFoto
        ? len > 300 ? 'text-[2.1vh]' : len > 160 ? 'text-[2.6vh]' : 'text-[3.2vh]'
        : len > 450 ? 'text-[2.4vh]' : len > 250 ? 'text-[3vh]' : len > 140 ? 'text-[3.8vh]' : 'text-[5.5vh]'

      const blocoFoto = temFoto ? (
        <div className="mx-auto mb-3 w-fit rounded-2xl bg-white p-1.5 shadow-2xl">
          <img
            src={cartaAtual.foto_url}
            alt="Foto da mensagem"
            className="max-h-[30vh] max-w-full rounded-xl object-contain"
          />
        </div>
      ) : null

      return (
        <main className="relative flex h-screen items-center justify-center overflow-hidden px-4 py-[4vh]">
          <Neve />
          <ReacoesFlutuantes reacoes={reacoes} />
          <Confetes key={`conf-${chaveAnim}`} />
          <div key={chaveAnim} className="env-cena">
            <div aria-hidden className="env-camada" style={{ zIndex: 10 }}>
              <div
                className={`env-fundo border-2 border-ouro/60 shadow-2xl ${
                  ehResenhaAtual ? 'bg-purple-950' : 'bg-red-950'
                }`}
              />
              <div
                className={`env-aba rounded-t-2xl ${
                  ehResenhaAtual ? 'bg-amber-500' : 'bg-red-600'
                }`}
              />
            </div>

            <div className="carta-revelar-tv flex w-full justify-center">
              {ehResenhaAtual ? (
                <Resenha grande para={nomeDe(cartaAtual.participantes)} categoria={cartaAtual.categoria}>
                  <div className="max-h-[55vh] overflow-y-auto px-1">
                    {blocoFoto}
                    <p className={`whitespace-pre-wrap break-words leading-snug ${tamanho}`}>
                      {cartaAtual.mensagem}
                    </p>
                  </div>
                </Resenha>
              ) : (
                <Carta
                  grande
                  modelo={cartaAtual.modelo}
                  para={nomeDe(cartaAtual.participantes)}
                  de={cartaAtual.remetente || 'Com carinho (Anônimo)'}
                >
                  <div className="max-h-[55vh] overflow-y-auto px-1">
                    {blocoFoto}
                    <p className={`whitespace-pre-wrap break-words leading-snug ${tamanho}`}>
                      {cartaAtual.mensagem}
                    </p>
                  </div>
                </Carta>
              )}
            </div>

            <div aria-hidden className="env-camada" style={{ zIndex: 30, pointerEvents: 'none' }}>
              <div
                className={`env-frente border-b-2 border-l-2 border-r-2 border-ouro/60 ${
                  ehResenhaAtual ? 'bg-purple-900' : 'bg-red-800'
                }`}
              />
              <div className="env-selo flex h-14 w-14 items-center justify-center rounded-full border-2 border-yellow-200 bg-ouro text-2xl shadow-lg">
                {ehResenhaAtual ? '🔥' : '🎄'}
              </div>
            </div>
          </div>
          {botoesDiscretos}
        </main>
      )
    }
  }

  return <TelaEsperaViva cartas={cartas} botoesDiscretos={botoesDiscretos} reacoes={reacoes} />
}