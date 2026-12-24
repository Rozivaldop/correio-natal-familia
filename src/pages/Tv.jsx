import { useEffect, useMemo, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Maximize2, Volume2 } from 'lucide-react'
import { supabase, useAoVivo, buscarParticipantes, nomeDe } from '../supabaseClient'
import Carta from '../Carta'
import Resenha from '../Resenha'

// Senha exclusiva da TV (diferente da sua senha de admin)
const SENHA_TV = '1234'

const buscarEstadoTv = () => supabase.from('tv_estado').select('*').eq('id', 1)
const buscarCartasTv = () =>
  supabase
    .from('cartas')
    .select('id, destinatario_id, remetente, mensagem, modelo, tipo, categoria, exibida, aprovada, criado_em, participantes(nome, apelido)')
    .order('criado_em')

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

function rufarTambores(ctx, duracao = 2.0, intensidadeMax = 0.22) {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})

  const agora = ctx.currentTime
  const intervalo = 0.068 // velocidade do rufo de caixa
  const totalBatidas = Math.floor(duracao / intervalo)
  const bufferRuido = criarRuidoBranco(ctx, 0.12)

  for (let i = 0; i < totalBatidas; i++) {
    const t = agora + i * intervalo
    const progresso = i / totalBatidas
    // Crescendo gradual até a revelação
    const volBatida = (0.04 + progresso * intensidadeMax) * (i % 2 === 0 ? 1 : 0.72)

    // Pele da caixa (ruído filtrado)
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

    // Corpo grave do tambor
    const osc = ctx.createOscillator()
    const gainOsc = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(195, t)
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.05)

    gainOsc.gain.setValueAtTime(0.0001, t)
    gainOsc.gain.exponentialRampToValueAtTime(volBatida * 0.55, t + 0.004)
    gainOsc.gain.exponentialRampToValueAtTime(0.0001, t + 0.06)

    osc.connect(gainOsc).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.07)
  }
}

function impactoPodio(ctx, nivel = 3) {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  const agora = ctx.currentTime

  // Bumbo / impacto grave
  const bumbo = ctx.createOscillator()
  const gainBumbo = ctx.createGain()
  bumbo.type = 'sine'
  bumbo.frequency.setValueAtTime(nivel === 1 ? 150 : 120, agora)
  bumbo.frequency.exponentialRampToValueAtTime(42, agora + 0.35)
  gainBumbo.gain.setValueAtTime(0.0001, agora)
  gainBumbo.gain.exponentialRampToValueAtTime(nivel === 1 ? 0.42 : 0.28, agora + 0.01)
  gainBumbo.gain.exponentialRampToValueAtTime(0.0001, agora + 0.55)
  bumbo.connect(gainBumbo).connect(ctx.destination)
  bumbo.start(agora)
  bumbo.stop(agora + 0.6)

  // Prato (crash suave)
  const bufferPrato = criarRuidoBranco(ctx, nivel === 1 ? 1.8 : 0.9)
  const prato = ctx.createBufferSource()
  prato.buffer = bufferPrato
  const filtroPrato = ctx.createBiquadFilter()
  filtroPrato.type = 'highpass'
  filtroPrato.frequency.value = 3500
  const gainPrato = ctx.createGain()
  gainPrato.gain.setValueAtTime(0.0001, agora)
  gainPrato.gain.exponentialRampToValueAtTime(nivel === 1 ? 0.16 : 0.09, agora + 0.015)
  gainPrato.gain.exponentialRampToValueAtTime(0.0001, agora + (nivel === 1 ? 1.7 : 0.85))
  prato.connect(filtroPrato).connect(gainPrato).connect(ctx.destination)
  prato.start(agora)
  prato.stop(agora + (nivel === 1 ? 1.8 : 0.9))

  // Fanfarra / acorde de celebração
  const notas =
    nivel === 1
      ? [523.25, 659.25, 783.99, 1046.5] // Dó maior brilhante (1º lugar)
      : nivel === 2
        ? [440, 554.37, 659.25] // Lá maior (2º lugar)
        : [392, 493.88, 587.33] // Sol maior (3º lugar)

  notas.forEach((freq, idx) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const t = agora + idx * 0.055
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(freq, t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(nivel === 1 ? 0.12 : 0.08, t + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (nivel === 1 ? 1.4 : 0.8))
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + (nivel === 1 ? 1.45 : 0.85))
  })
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

function TelaPodio({ ehResenha, filtradas, participantes, botoesDiscretos, audioCtx }) {
  // Etapas: 0 = abertura suspense, 1 = revela 3º, 2 = suspense pro 2º, 3 = revela 2º, 4 = suspense pro 1º, 5 = revela 1º!
  const [etapa, setEtapa] = useState(0)

  const { top3, resto } = useMemo(() => {
    const contagem = {}
    for (const c of filtradas) {
      contagem[c.destinatario_id] = (contagem[c.destinatario_id] || 0) + 1
    }
    const ranking = participantes
      .map((p) => ({ ...p, total: contagem[p.id] || 0 }))
      .sort((a, b) => b.total - a.total)
    return {
      top3: ranking.slice(0, 3),
      resto: ranking.slice(3).filter((p) => p.total > 0),
    }
  }, [filtradas, participantes])

  // Reinicia a cerimônia se mudar entre Cartinhas e Resenha
  useEffect(() => {
    setEtapa(0)
  }, [ehResenha])

  // Linha do tempo automática de suspense
  useEffect(() => {
    const tempos = [
      setTimeout(() => setEtapa(1), 2200),  // Revela 3º
      setTimeout(() => setEtapa(2), 5400),  // Suspense pro 2º
      setTimeout(() => setEtapa(3), 7600),  // Revela 2º
      setTimeout(() => setEtapa(4), 11000), // Suspense máximo pro 1º
      setTimeout(() => setEtapa(5), 14800), // REVELAÇÃO DO 1º LUGAR!
    ]
    return () => tempos.forEach(clearTimeout)
  }, [ehResenha])

  // Toca o rufar de tambores e o impacto na troca de cada etapa
  useEffect(() => {
    const ctx = audioCtx?.current
    if (!ctx) return
    if (etapa === 0) rufarTambores(ctx, 2.0, 0.18)
    else if (etapa === 1) impactoPodio(ctx, 3)
    else if (etapa === 2) rufarTambores(ctx, 2.0, 0.22)
    else if (etapa === 3) impactoPodio(ctx, 2)
    else if (etapa === 4) rufarTambores(ctx, 3.6, 0.28)
    else if (etapa === 5) impactoPodio(ctx, 1)
  }, [etapa, ehResenha, audioCtx])

  const textos = ehResenha
    ? {
        titulo: 'Tribunal Oficial da Resenha',
        subtitulo: `Foram ${filtradas.length} verdades duvidosas e zoeiras jogadas na roda`,
        espera0: 'Preparando o veredito final… quem NÃO escapou esse ano?',
        espera2: 'Segura a risada… quem quase se safou no 2º lugar?',
        espera4: 'RUFEM OS TAMBORES… QUEM É O ALVO SUPREMO DA NOITE?!',
        cargos: [
          '👑 REI/RAINHA DA RESENHA',
          '🥈 QUASE ESCAPOU ILESO',
          '🥉 MENÇÃO HONROSA DA ZOEIRA',
        ],
        frases: [
          'Blindagem ZERO! Já pode pedir música e direito de resposta.',
          'Faltou pouco pro topo — no próximo Natal não escapa!',
          'Deu risada o ano todo e deixou rastros de sobra.',
        ],
        unidade: (n) => (n === 1 ? 'zoeira recebida' : 'zoeiras recebidas'),
      }
    : {
        titulo: 'Pódio do Correio de Natal',
        subtitulo: `${filtradas.length} cartinhas cheias de carinho trocadas esta noite`,
        espera0: 'Preparando os resultados… quem conquistou mais corações?',
        espera2: 'E agora… quem leva a prata no coração da família?',
        espera4: 'O MOMENTO MAIS ESPERADO… QUEM É O MAIS QUERIDO(A) DA NOITE?!',
        cargos: [
          '👑 MAIS QUERIDO(A) DA NOITE',
          '🥈 CORAÇÃO DE OURO',
          '🥉 SORRISO DA FAMÍLIA',
        ],
        frases: [
          'O coração favorito deste Natal!',
          'Espalhou alegria e carinho por toda a sala.',
          'Conquistou mensagens especiais demais!',
        ],
        unidade: (n) => (n === 1 ? 'cartinha' : 'cartinhas'),
      }

  const p1 = top3[0]
  const p2 = top3[1]
  const p3 = top3[2]

  const bannerTexto =
    etapa === 0
      ? textos.espera0
      : etapa === 2
        ? textos.espera2
        : etapa === 4
          ? textos.espera4
          : null

  return (
    <main className="relative flex h-screen flex-col items-center justify-between overflow-hidden px-4 py-6 text-center">
      <Neve />
      {etapa >= 5 && <Confetes key={`conf-ouro-${ehResenha}`} quantidade={110} intenso />}
      {etapa === 3 && <Confetes key={`conf-prata-${ehResenha}`} quantidade={40} />}
      {etapa === 1 && <Confetes key={`conf-bronze-${ehResenha}`} quantidade={30} />}

      {/* Cabeçalho */}
      <div className="relative z-10 max-w-4xl space-y-1">
        <p
          className={`text-xs font-extrabold uppercase tracking-[0.35em] ${
            ehResenha ? 'text-amber-300' : 'text-ouro/90'
          }`}
        >
          {ehResenha ? '🔥 Edição Sem Filtro • 2026' : '✨ Cerimônia de Premiação • 2026'}
        </p>
        <h1 className="font-titulo text-4xl leading-tight text-ouro md:text-6xl">
          {textos.titulo}
        </h1>
        <p className="text-sm text-neve/80 md:text-base">{textos.subtitulo}</p>
      </div>

      {/* Área Central: Suspense ou Pódio em Degraus */}
      <div className="relative z-10 flex w-full max-w-5xl flex-1 flex-col items-center justify-end gap-5 pb-2">
        {bannerTexto && (
          <div className="podio-suspense rounded-2xl border border-ouro/50 bg-black/45 px-6 py-3 backdrop-blur">
            <p className="text-lg font-extrabold tracking-wide text-ouro md:text-2xl">
              {bannerTexto}
            </p>
          </div>
        )}

        {/* Degraus: 2º (esq) | 1º (centro alto) | 3º (dir) */}
        <div className="grid w-full grid-cols-1 items-end gap-4 md:grid-cols-3 md:gap-5">
          {/* 2º LUGAR (ESQUERDA) */}
          <div className="order-2 md:order-1">
            {p2 && etapa >= 3 ? (
              <div className="podio-revelar flex flex-col items-center rounded-3xl border-2 border-slate-200/70 bg-gradient-to-b from-slate-200/25 via-slate-500/15 to-black/50 p-5 shadow-2xl backdrop-blur md:min-h-[260px] md:justify-between">
                <div className="text-center">
                  <div className="text-5xl">🥈</div>
                  <p className="mt-1 text-[11px] font-black uppercase tracking-widest text-slate-200">
                    {textos.cargos[1]}
                  </p>
                  <p className="mt-2 text-2xl font-black text-white md:text-3xl">{nomeDe(p2)}</p>
                  <p className="mt-1 text-xs text-slate-200/85">{textos.frases[1]}</p>
                </div>
                <div className="mt-4 w-full rounded-xl bg-slate-200/20 py-2 text-lg font-extrabold text-slate-100">
                  {p2.total} {textos.unidade(p2.total)}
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

          {/* 1º LUGAR (CENTRO - MAIS ALTO) */}
          <div className="order-1 md:order-2">
            {p1 && etapa >= 5 ? (
              <div className="podio-revelar podio-ouro-vivo flex flex-col items-center rounded-3xl border-4 border-ouro bg-gradient-to-b from-amber-300/35 via-yellow-600/20 to-black/60 p-6 shadow-2xl backdrop-blur md:min-h-[340px] md:justify-between">
                <div className="text-center">
                  <div className="text-6xl">🏆</div>
                  <p className="mt-1 text-xs font-black uppercase tracking-widest text-ouro">
                    {textos.cargos[0]}
                  </p>
                  <p className="mt-2 text-3xl font-black text-white md:text-4xl">{nomeDe(p1)}</p>
                  <p className="mt-2 text-sm font-medium text-amber-100">{textos.frases[0]}</p>
                </div>
                <div className="mt-5 w-full rounded-xl bg-ouro py-2.5 text-xl font-black text-noite shadow-lg">
                  {p1.total} {textos.unidade(p1.total)}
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

          {/* 3º LUGAR (DIREITA) */}
          <div className="order-3">
            {p3 && etapa >= 1 ? (
              <div className="podio-revelar flex flex-col items-center rounded-3xl border-2 border-amber-600/70 bg-gradient-to-b from-amber-700/30 via-orange-950/30 to-black/50 p-5 shadow-2xl backdrop-blur md:min-h-[225px] md:justify-between">
                <div className="text-center">
                  <div className="text-4xl">🥉</div>
                  <p className="mt-1 text-[11px] font-black uppercase tracking-widest text-amber-300">
                    {textos.cargos[2]}
                  </p>
                  <p className="mt-2 text-2xl font-black text-white">{nomeDe(p3)}</p>
                  <p className="mt-1 text-xs text-amber-100/80">{textos.frases[2]}</p>
                </div>
                <div className="mt-4 w-full rounded-xl bg-amber-600/30 py-2 text-base font-extrabold text-amber-200">
                  {p3.total} {textos.unidade(p3.total)}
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

        {/* Demais colocados (aparecem depois da revelação final) */}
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

      {/* Botão discreto para repetir ou pular suspense na TV se precisar */}
      <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 opacity-20 transition hover:opacity-100">
        {etapa < 5 ? (
          <button
            onClick={() => setEtapa((e) => Math.min(5, e + 1))}
            className="botao bg-black/50 px-3 py-1.5 text-xs text-neve backdrop-blur"
          >
            Avançar
          </button>
        ) : (
          <button
            onClick={() => setEtapa(0)}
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
  const [audioAtivado, setAudioAtivado] = useState(false)
  const ultimoTick = useRef(estado.sininho_tick)

  function ativarAudioTv() {
    if (!audioCtx.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      audioCtx.current = new AudioCtx()
    }
    if (audioCtx.current.state === 'suspended') {
      audioCtx.current.resume().catch(() => {})
    }
    setAudioAtivado(true)
    if (estado.musica_ligada && musicaAudio.current) {
      musicaAudio.current.play().catch(() => {})
    }
  }

  // Música controlada pelo tablet (volume constante, sem abaixar na carta)
  useEffect(() => {
    if (!musicaAudio.current) {
      musicaAudio.current = new Audio('/natal.mp3')
      musicaAudio.current.loop = true
    }
    musicaAudio.current.volume = Number(estado.volume ?? 0.25)

    if (estado.musica_ligada) {
      musicaAudio.current.play().catch(() => {})
    } else {
      musicaAudio.current.pause()
    }
    return () => {
      musicaAudio.current?.pause()
    }
  }, [estado.musica_ligada, estado.volume])

  // Sininho APENAS quando você clicar no botão manual no tablet
  useEffect(() => {
    if (estado.sininho_tick && estado.sininho_tick !== ultimoTick.current) {
      ultimoTick.current = estado.sininho_tick
      if (audioCtx.current) sininho(audioCtx.current)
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
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 opacity-20 transition hover:opacity-100">
      {!audioAtivado && (
        <button onClick={ativarAudioTv} className="botao bg-black/50 px-3 py-1.5 text-xs text-neve backdrop-blur">
          <Volume2 size={15} /> Liberar áudio
        </button>
      )}
      <button onClick={entrarTelaCheia} className="botao bg-black/50 p-2 text-neve backdrop-blur" title="Tela cheia">
        <Maximize2 size={16} />
      </button>
    </div>
  )

  // --- TELA: QR CODE ---
  if (estado.tela === 'qr') {
    return (
      <main className="relative flex h-screen flex-col items-center justify-center overflow-hidden p-[3vh]">
        <Neve />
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

  // --- TELA: PÓDIO / RANKING COM SUSPENSE E TAMBORES ---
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
      />
    )
  }

  // --- TELA: CARTA OU RESENHA (ENVELOPE 3D COM 3 CAMADAS SEPARADAS) ---
  if (estado.tela === 'carta' && estado.carta_id) {
    const cartaAtual = cartas.find((c) => String(c.id) === String(estado.carta_id))
    if (cartaAtual) {
      const ehResenhaAtual = cartaAtual.tipo === 'resenha'
      const chaveAnim = `${cartaAtual.id}-${estado.atualizado_em || ''}`
      const len = cartaAtual.mensagem.length
      const tamanho =
        len > 450 ? 'text-[2.4vh]' : len > 250 ? 'text-[3vh]' : len > 140 ? 'text-[3.8vh]' : 'text-[5.5vh]'

      return (
        <main className="relative flex h-screen items-center justify-center overflow-hidden px-4 py-[4vh]">
          <Neve />
          <Confetes key={`conf-${chaveAnim}`} />
          <div key={chaveAnim} className="env-cena">
            {/* CAMADA DE TRÁS (z-10): fundo do envelope + aba superior */}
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

            {/* CAMADA DO MEIO (z-20): cartinha saindo de dentro */}
            <div className="carta-revelar-tv flex w-full justify-center">
              {ehResenhaAtual ? (
                <Resenha grande para={nomeDe(cartaAtual.participantes)} categoria={cartaAtual.categoria}>
                  <p className={`max-h-[45vh] overflow-y-auto whitespace-pre-wrap break-words leading-snug ${tamanho}`}>
                    {cartaAtual.mensagem}
                  </p>
                </Resenha>
              ) : (
                <Carta
                  grande
                  modelo={cartaAtual.modelo}
                  para={nomeDe(cartaAtual.participantes)}
                  de={cartaAtual.remetente || 'Com carinho (Anônimo)'}
                >
                  <p className={`max-h-[45vh] overflow-y-auto whitespace-pre-wrap break-words leading-snug ${tamanho}`}>
                    {cartaAtual.mensagem}
                  </p>
                </Carta>
              )}
            </div>

            {/* CAMADA DA FRENTE (z-30): bolso frontal em V + selo dourado */}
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

  // --- TELA: ESPERA / INTERVALO ---
  return (
    <main className="relative flex h-screen flex-col items-center justify-center overflow-hidden p-6 text-center">
      <Neve />
      <div className="relative z-10 space-y-5">
        <p className="text-7xl">🎄</p>
        <h1 className="font-titulo text-6xl text-ouro md:text-8xl">Feliz Natal, Família!</h1>
        <p className="text-2xl text-neve/85">Já já teremos mais cartinhas e resenhas…</p>
        <p className="text-sm uppercase tracking-[0.25em] text-ouro/80">
          {cartas.length} {cartas.length === 1 ? 'mensagem recebida' : 'mensagens recebidas'}
        </p>
      </div>
      {botoesDiscretos}
    </main>
  )
}